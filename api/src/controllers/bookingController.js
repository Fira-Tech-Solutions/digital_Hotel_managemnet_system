const crypto = require('crypto');
const { z } = require('zod');
const prisma = require('../utils/prisma');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const { logAudit } = require('../utils/audit');
const { emitBookingUpdated, emitRoomStatusChanged } = require('../sockets');
const { calculateBookingPricing } = require('../services/bookingPricingService');
const {
  encryptPii,
  decryptPii,
  maskPii,
  redactBookingForStaff,
} = require('../utils/piiCrypto');
const {
  publicQuoteSchema,
  publicBookingSchema,
  checkInBookingSchema,
  checkOutBookingSchema,
  rateOverrideSchema,
} = require('../middleware/bookingValidation');

const adminCreateBookingSchema = z.object({
  guestId: z.string().uuid(),
  roomId: z.string().uuid().optional().nullable(),
  roomTypeId: z.string().uuid(),
  locationId: z.string().uuid().optional().nullable(),
  checkInDate: z.string().min(1),
  checkOutDate: z.string().min(1),
  adults: z.number().int().min(1).default(1),
  children: z.number().int().min(0).default(0),
  guestType: z.enum(['DOMESTIC', 'FOREIGN_RESIDENT', 'INTERNATIONAL_TOURIST']).optional().default('DOMESTIC'),
  isCorporate: z.boolean().optional().default(false),
  companyName: z.string().optional().nullable(),
  companyTin: z.string().optional().nullable(),
  vatRegistrationNumber: z.string().optional().nullable(),
  withholdingTaxApplicable: z.boolean().optional().default(false),
  authorizationLetterUrl: z.string().optional().nullable(),
  totalPrice: z.number().optional(),
  specialRequests: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

const updateBookingSchema = z.object({
  roomId: z.string().uuid().optional().nullable(),
  roomTypeId: z.string().uuid().optional(),
  locationId: z.string().uuid().optional().nullable(),
  checkInDate: z.string().optional(),
  checkOutDate: z.string().optional(),
  adults: z.number().int().min(1).optional(),
  children: z.number().int().min(0).optional(),
  totalPrice: z.number().optional(),
  fsNumber: z.string().optional().nullable(),
  paymentGatewayRef: z.string().optional().nullable(),
  specialRequests: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

const BOOKING_TRANSITIONS = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CHECKED_IN: ['CHECKED_OUT'],
  CHECKED_OUT: [],
  CANCELLED: [],
  NO_SHOW: [],
};

const timestampField = {
  CHECKED_IN: 'actualCheckIn',
  CHECKED_OUT: 'actualCheckOut',
  CANCELLED: 'cancelledAt',
};

const bookingStandardInclude = {
  guest: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      fullName: true,
      email: true,
      phone: true,
      nationality: true,
      guestType: true,
      idType: true,
      idNumberMasked: true,
    },
  },
  roomType: {
    select: { id: true, name: true, basePrice: true, usdBasePrice: true },
  },
  room: {
    select: { id: true, number: true, floor: true, status: true },
  },
  occupyingGuests: {
    orderBy: [{ isPrimaryOccupant: 'desc' }, { createdAt: 'asc' }],
  },
};

function computeNights(checkInDate, checkOutDate) {
  const checkIn = new Date(checkInDate);
  const checkOut = new Date(checkOutDate);
  if (Number.isNaN(checkIn.getTime()) || Number.isNaN(checkOut.getTime())) {
    throw new ApiError(400, 'Invalid check-in or check-out date');
  }
  const nights = Math.round((checkOut.getTime() - checkIn.getTime()) / 86400000);
  if (nights < 1) {
    throw new ApiError(400, 'Check-out date must be at least 1 night after check-in date');
  }
  return { checkIn, checkOut, nights };
}

function serializeBookingResponse(booking) {
  const safe = redactBookingForStaff(booking);
  return {
    ...safe,
    nightlyRate: Number(safe.nightlyRate || 0),
    baseRoomRate: Number(safe.baseRoomRate || 0),
    serviceCharge: Number(safe.serviceCharge || 0),
    vatAmount: Number(safe.vatAmount || 0),
    withholdingTaxAmount: Number(safe.withholdingTaxAmount || 0),
    totalPayable: Number(safe.totalPayable || safe.totalPrice || 0),
    netPayableAmount: Number(safe.netPayableAmount || safe.totalPayable || safe.totalPrice || 0),
    totalPrice: Number(safe.totalPrice || 0),
    fxRateApplied: safe.fxRateApplied != null ? Number(safe.fxRateApplied) : null,
  };
}

// POST /api/public/bookings/quote -> authoritative NBE FX & Ministry of Revenues tax quote
exports.quotePublicBooking = catchAsync(async (req, res) => {
  const body = req.validatedBody || publicQuoteSchema.parse(req.body);
  const { checkIn, checkOut, nights } = computeNights(body.checkInDate, body.checkOutDate);

  const hotel = await prisma.hotel.findFirst();
  if (!hotel) throw new ApiError(404, 'Hotel not configured yet');

  const roomType = await prisma.roomType.findFirst({
    where: { id: body.roomTypeId, hotelId: hotel.id, isActive: true },
    include: { rooms: { where: { isActive: true } } },
  });
  if (!roomType) throw new ApiError(404, 'Selected room type is not available');

  const busyBookings = await prisma.booking.findMany({
    where: {
      hotelId: hotel.id,
      roomTypeId: roomType.id,
      roomId: { not: null },
      status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] },
      AND: [{ checkInDate: { lt: checkOut } }, { checkOutDate: { gt: checkIn } }],
    },
    select: { roomId: true },
  });
  const busyRoomIds = new Set(busyBookings.map((b) => b.roomId));
  const availableRoomsCount = roomType.rooms.filter(
    (r) => r.status !== 'OUT_OF_ORDER' && r.status !== 'MAINTENANCE' && !busyRoomIds.has(r.id)
  ).length;

  const pricing = calculateBookingPricing({
    roomType,
    nights,
    guestType: body.guestType,
    hotel,
    isCorporate: body.isCorporate,
    withholdingTaxApplicable: body.withholdingTaxApplicable,
  });

  res.json({
    success: true,
    data: {
      roomTypeId: roomType.id,
      roomTypeName: roomType.name,
      availableRoomsCount,
      ...pricing,
    },
  });
});

// POST /api/public/bookings -> Ethiopian regulatory compliant public booking
exports.createPublicBooking = catchAsync(async (req, res) => {
  const body = req.validatedBody || publicBookingSchema.parse(req.body);
  const { checkIn, checkOut, nights } = computeNights(body.checkInDate, body.checkOutDate);

  const hotel = await prisma.hotel.findFirst();
  if (!hotel) throw new ApiError(404, 'Hotel not configured yet');

  const roomType = await prisma.roomType.findFirst({
    where: { id: body.roomTypeId, hotelId: hotel.id, isActive: true },
    include: { rooms: { where: { isActive: true }, orderBy: { number: 'asc' } } },
  });
  if (!roomType) throw new ApiError(404, 'Selected room type is not available');

  // Check date-range room availability
  let assignedRoomId = null;
  if (roomType.rooms.length > 0) {
    const busyBookings = await prisma.booking.findMany({
      where: {
        hotelId: hotel.id,
        roomTypeId: roomType.id,
        roomId: { not: null },
        status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] },
        AND: [{ checkInDate: { lt: checkOut } }, { checkOutDate: { gt: checkIn } }],
      },
      select: { roomId: true },
    });
    const busyRoomIds = new Set(busyBookings.map((b) => b.roomId));
    const availableRoom = roomType.rooms.find(
      (r) => r.status !== 'OUT_OF_ORDER' && r.status !== 'MAINTENANCE' && !busyRoomIds.has(r.id)
    );
    if (!availableRoom) {
      throw new ApiError(
        409,
        `All ${roomType.name} units are booked for those dates. Please select another room or date range.`
      );
    }
    assignedRoomId = availableRoom.id;
  }

  const pricing = calculateBookingPricing({
    roomType,
    nights,
    guestType: body.guestType,
    hotel,
    isCorporate: body.isCorporate,
    withholdingTaxApplicable: body.withholdingTaxApplicable,
  });

  const normalizedEmail = body.email.toLowerCase();
  const legalFullName = body.fullName || `${body.firstName} ${body.lastName}`.trim();
  const dob = new Date(body.dateOfBirth);

  let guest = await prisma.guest.findFirst({
    where: { hotelId: hotel.id, email: normalizedEmail },
  });

  if (guest) {
    guest = await prisma.guest.update({
      where: { id: guest.id },
      data: {
        firstName: body.firstName,
        lastName: body.lastName,
        fullName: legalFullName,
        phone: body.phone,
        nationality: body.nationality,
        dateOfBirth: dob,
        guestType: body.guestType,
      },
    });
  } else {
    guest = await prisma.guest.create({
      data: {
        hotelId: hotel.id,
        firstName: body.firstName,
        lastName: body.lastName,
        fullName: legalFullName,
        email: normalizedEmail,
        phone: body.phone,
        nationality: body.nationality,
        dateOfBirth: dob,
        guestType: body.guestType,
      },
    });
  }

  const now = new Date();
  const confirmationCode = `ADM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  const booking = await prisma.booking.create({
    data: {
      hotelId: hotel.id,
      guestId: guest.id,
      roomId: assignedRoomId,
      roomTypeId: roomType.id,
      status: 'PENDING',
      checkInDate: checkIn,
      checkOutDate: checkOut,
      adults: body.adults,
      children: body.children,
      nights,
      guestType: body.guestType,
      currency: pricing.currency,
      fxRateApplied: pricing.fxRateApplied,
      nightlyRate: pricing.nightlyRate,
      baseRoomRate: pricing.baseRoomRate,
      serviceCharge: pricing.serviceCharge,
      vatAmount: pricing.vatAmount,
      withholdingTaxAmount: pricing.withholdingTaxAmount,
      totalPayable: pricing.totalPayable,
      netPayableAmount: pricing.netPayableAmount,
      totalPrice: pricing.totalPayable,
      isCorporate: Boolean(body.isCorporate),
      companyName: body.isCorporate ? body.companyName : null,
      companyTin: body.isCorporate ? body.companyTin : null,
      vatRegistrationNumber: body.isCorporate ? body.vatRegistrationNumber || null : null,
      withholdingTaxApplicable: pricing.withholdingTaxApplicable,
      authorizationLetterUrl: body.isCorporate ? body.authorizationLetterUrl || null : null,
      paymentGatewayMethod: body.paymentGatewayMethod || pricing.supportedGateways[0],
      privacyPolicyAcceptedAt: now,
      termsAcceptedAt: now,
      cancellationPolicySnapshot: pricing.cancellationPolicySnapshot,
      specialRequests: body.specialRequests || null,
      confirmationCode,
      notes: 'Submitted via online Ethiopian-compliant reservation portal',
    },
    include: bookingStandardInclude,
  });

  logAudit({
    hotelId: hotel.id,
    staffId: null,
    action: 'booking.public_created',
    resource: 'Booking',
    resourceId: booking.id,
    newValues: {
      confirmationCode,
      guestType: body.guestType,
      currency: pricing.currency,
      totalPayable: pricing.totalPayable,
      isCorporate: Boolean(body.isCorporate),
      privacyPolicyAcceptedAt: now.toISOString(),
      termsAcceptedAt: now.toISOString(),
    },
    req,
  });

  const safeBooking = serializeBookingResponse(booking);
  emitBookingUpdated(safeBooking);

  res.status(201).json({
    success: true,
    data: {
      ...safeBooking,
      pricingBreakdown: pricing,
    },
  });
});

// GET /api/admin/bookings?status=&checkInFrom=&checkInTo=&page=1
exports.listBookings = catchAsync(async (req, res) => {
  const { status, checkInFrom, checkInTo } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const take = 30;
  const skip = (page - 1) * take;

  const where = { hotelId: req.staff.hotelId };
  if (status) {
    where.status = { in: String(status).split(',') };
  }
  if (checkInFrom || checkInTo) {
    where.checkInDate = {};
    if (checkInFrom) where.checkInDate.gte = new Date(checkInFrom);
    if (checkInTo) where.checkInDate.lte = new Date(checkInTo);
  }

  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take,
      include: bookingStandardInclude,
    }),
    prisma.booking.count({ where }),
  ]);

  res.json({
    success: true,
    data: bookings.map(serializeBookingResponse),
    pagination: { page, perPage: take, total, totalPages: Math.ceil(total / take) },
  });
});

// GET /api/admin/bookings/:id -> returns masked occupyingGuest IDs/visas
exports.getBooking = catchAsync(async (req, res) => {
  const booking = await prisma.booking.findFirst({
    where: { id: req.params.id, hotelId: req.staff.hotelId },
    include: {
      ...bookingStandardInclude,
      location: true,
      orders: { orderBy: { createdAt: 'desc' } },
      serviceRequests: { orderBy: { createdAt: 'desc' } },
      payments: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!booking) throw new ApiError(404, 'Booking not found');
  res.json({ success: true, data: serializeBookingResponse(booking) });
});

// POST /api/admin/bookings -> front-desk / manager created reservation with Ethiopian fiscal math
exports.createBooking = catchAsync(async (req, res) => {
  const body = adminCreateBookingSchema.parse(req.body);
  const { checkIn, checkOut, nights } = computeNights(body.checkInDate, body.checkOutDate);

  const [hotel, guest, roomType] = await Promise.all([
    prisma.hotel.findUnique({ where: { id: req.staff.hotelId } }),
    prisma.guest.findFirst({ where: { id: body.guestId, hotelId: req.staff.hotelId } }),
    prisma.roomType.findFirst({ where: { id: body.roomTypeId, hotelId: req.staff.hotelId } }),
  ]);
  if (!hotel) throw new ApiError(404, 'Hotel not found');
  if (!guest) throw new ApiError(404, 'Guest not found');
  if (!roomType) throw new ApiError(404, 'Room type not found');

  if (body.roomId) {
    const room = await prisma.room.findFirst({
      where: { id: body.roomId, hotelId: req.staff.hotelId },
    });
    if (!room) throw new ApiError(404, 'Room not found');

    const overlapping = await prisma.booking.findFirst({
      where: {
        roomId: body.roomId,
        status: { in: ['CONFIRMED', 'CHECKED_IN'] },
        AND: [{ checkInDate: { lt: checkOut } }, { checkOutDate: { gt: checkIn } }],
      },
    });
    if (overlapping) {
      throw new ApiError(409, 'Room is not available for the selected dates');
    }
  }

  const pricing = calculateBookingPricing({
    roomType,
    nights,
    guestType: body.guestType || guest.guestType || 'DOMESTIC',
    hotel,
    isCorporate: body.isCorporate,
    withholdingTaxApplicable: body.withholdingTaxApplicable,
  });

  const totalPayable =
    typeof body.totalPrice === 'number' && body.totalPrice > 0
      ? body.totalPrice
      : pricing.totalPayable;

  const confirmationCode = `ADM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  const booking = await prisma.booking.create({
    data: {
      hotelId: req.staff.hotelId,
      guestId: body.guestId,
      roomId: body.roomId || null,
      roomTypeId: body.roomTypeId,
      locationId: body.locationId || null,
      checkInDate: checkIn,
      checkOutDate: checkOut,
      adults: body.adults,
      children: body.children,
      nights,
      guestType: pricing.guestType,
      currency: pricing.currency,
      fxRateApplied: pricing.fxRateApplied,
      nightlyRate: pricing.nightlyRate,
      baseRoomRate: pricing.baseRoomRate,
      serviceCharge: pricing.serviceCharge,
      vatAmount: pricing.vatAmount,
      withholdingTaxAmount: pricing.withholdingTaxAmount,
      totalPayable,
      netPayableAmount: pricing.netPayableAmount,
      totalPrice: totalPayable,
      isCorporate: Boolean(body.isCorporate),
      companyName: body.companyName || null,
      companyTin: body.companyTin || null,
      vatRegistrationNumber: body.vatRegistrationNumber || null,
      withholdingTaxApplicable: pricing.withholdingTaxApplicable,
      authorizationLetterUrl: body.authorizationLetterUrl || null,
      cancellationPolicySnapshot: pricing.cancellationPolicySnapshot,
      specialRequests: body.specialRequests || null,
      notes: body.notes || null,
      confirmationCode,
    },
    include: bookingStandardInclude,
  });

  logAudit({
    hotelId: req.staff.hotelId,
    staffId: req.staff.id,
    action: 'booking.admin_created',
    resource: 'Booking',
    resourceId: booking.id,
    newValues: {
      confirmationCode,
      guestType: pricing.guestType,
      currency: pricing.currency,
      totalPayable,
    },
    req,
  });

  const safeBooking = serializeBookingResponse(booking);
  emitBookingUpdated(safeBooking);
  res.status(201).json({ success: true, data: safeBooking });
});

// POST /api/admin/bookings/:id/check-in -> Ethiopian Hotel Registration Card (KYC) & Electronic Signature
exports.checkInBooking = catchAsync(async (req, res) => {
  const { id } = req.params;
  const body = req.validatedBody || checkInBookingSchema.parse(req.body);

  const booking = await prisma.booking.findFirst({
    where: { id, hotelId: req.staff.hotelId },
    include: {
      guest: true,
      room: true,
      roomType: { include: { rooms: { where: { isActive: true }, orderBy: { number: 'asc' } } } },
    },
  });
  if (!booking) throw new ApiError(404, 'Booking not found');

  if (!['PENDING', 'CONFIRMED'].includes(booking.status)) {
    throw new ApiError(400, `Cannot check in booking from status ${booking.status}`);
  }

  let targetRoomId = body.roomId || booking.roomId;
  if (!targetRoomId && booking.roomType?.rooms?.length > 0) {
    const candidate = booking.roomType.rooms.find(
      (r) => r.status === 'READY' || r.status === 'INSPECTED'
    );
    if (!candidate) {
      throw new ApiError(409, `No clean/ready room available in ${booking.roomType.name}`);
    }
    targetRoomId = candidate.id;
  }

  if (targetRoomId) {
    const targetRoom = await prisma.room.findFirst({
      where: { id: targetRoomId, hotelId: req.staff.hotelId },
    });
    if (!targetRoom) throw new ApiError(404, 'Assigned room not found');
    if (['OUT_OF_ORDER', 'MAINTENANCE', 'OCCUPIED'].includes(targetRoom.status)) {
      throw new ApiError(409, `Room ${targetRoom.number} is currently ${targetRoom.status}`);
    }
  }

  const checkInTimestamp = body.checkInTimestamp ? new Date(body.checkInTimestamp) : new Date();
  const buildOccupantCreateData = (occ, isPrimary) => ({
    hotelId: req.staff.hotelId,
    bookingId: booking.id,
    isPrimaryOccupant: isPrimary,
    fullName: occ.fullName,
    nationality: occ.nationality,
    guestType: occ.guestType,
    phoneNumber: occ.phoneNumber || null,
    email: occ.email || null,
    idType: occ.idType,
    idNumberEncrypted: encryptPii(occ.idNumber),
    idNumberMasked: maskPii(occ.idNumber),
    idIssueDate: occ.idIssueDate ? new Date(occ.idIssueDate) : null,
    idExpiryDate: new Date(occ.idExpiryDate),
    visaType: occ.visaType || null,
    visaNumberEncrypted: occ.visaNumber ? encryptPii(occ.visaNumber) : null,
    visaNumberMasked: occ.visaNumber ? maskPii(occ.visaNumber) : null,
    entryDate: occ.entryDate ? new Date(occ.entryDate) : null,
    permanentAddress: occ.permanentAddress,
    comingFrom: occ.comingFrom,
    goingTo: occ.goingTo,
    purposeOfVisit: occ.purposeOfVisit,
    accompanyingGuests: (occ.accompanyingGuests || []).map((c) => ({
      fullName: c.fullName,
      nationality: c.nationality,
      relationship: c.relationship || 'Companion',
      age: c.age ?? null,
      idType: c.idType || null,
      idNumberMasked: c.idNumber ? maskPii(c.idNumber) : null,
    })),
    digitalSignature: body.digitalSignature,
    checkInTimestamp,
    checkedInByStaffId: req.staff.id,
  });

  const { updatedBooking, updatedRoom } = await prisma.$transaction(async (db) => {
    await db.occupyingGuest.deleteMany({ where: { bookingId: booking.id } });

    await db.occupyingGuest.create({
      data: buildOccupantCreateData(body.primaryOccupant, true),
    });

    for (const extra of body.additionalOccupants || []) {
      await db.occupyingGuest.create({
        data: buildOccupantCreateData(extra, false),
      });
    }

    // Store masked reference on primary Guest profile without plaintext ID
    await db.guest.update({
      where: { id: booking.guestId },
      data: {
        idType: body.primaryOccupant.idType,
        idNumberEncrypted: encryptPii(body.primaryOccupant.idNumber),
        idNumberMasked: maskPii(body.primaryOccupant.idNumber),
        idExpiryDate: new Date(body.primaryOccupant.idExpiryDate),
        nationality: body.primaryOccupant.nationality,
        address: body.primaryOccupant.permanentAddress,
      },
    });

    let roomAfter = null;
    if (targetRoomId) {
      roomAfter = await db.room.update({
        where: { id: targetRoomId },
        data: { status: 'OCCUPIED' },
        include: { roomType: { select: { id: true, name: true } } },
      });
    }

    const updated = await db.booking.update({
      where: { id: booking.id },
      data: {
        roomId: targetRoomId || booking.roomId,
        status: 'CHECKED_IN',
        actualCheckIn: checkInTimestamp,
        checkInTimestamp,
        digitalSignature: body.digitalSignature,
        checkedInByStaffId: req.staff.id,
        notes: body.notes ?? booking.notes,
      },
      include: bookingStandardInclude,
    });

    return { updatedBooking: updated, updatedRoom: roomAfter };
  });

  logAudit({
    hotelId: req.staff.hotelId,
    staffId: req.staff.id,
    action: 'booking.checked_in',
    resource: 'Booking',
    resourceId: booking.id,
    oldValues: { status: booking.status, roomId: booking.roomId },
    newValues: {
      status: 'CHECKED_IN',
      roomId: updatedBooking.roomId,
      primaryOccupantName: body.primaryOccupant.fullName,
      idType: body.primaryOccupant.idType,
      idNumberMasked: maskPii(body.primaryOccupant.idNumber),
      purposeOfVisit: body.primaryOccupant.purposeOfVisit,
      checkInTimestamp: checkInTimestamp.toISOString(),
    },
    req,
  });

  const safeBooking = serializeBookingResponse(updatedBooking);
  emitBookingUpdated(safeBooking);
  if (updatedRoom) {
    emitRoomStatusChanged(updatedRoom);
  }

  res.json({ success: true, data: safeBooking });
});

// POST /api/admin/bookings/:id/checkout -> Settlement, Ethiopian Fiscal Receipt (FS #), Room DIRTY
exports.checkOutBooking = catchAsync(async (req, res) => {
  const { id } = req.params;
  const body = req.validatedBody || checkOutBookingSchema.parse(req.body);

  const booking = await prisma.booking.findFirst({
    where: { id, hotelId: req.staff.hotelId },
    include: { guest: true, room: true },
  });
  if (!booking) throw new ApiError(404, 'Booking not found');

  if (booking.status !== 'CHECKED_IN') {
    throw new ApiError(400, `Booking must be CHECKED_IN before checkout (currently ${booking.status})`);
  }

  const now = new Date();
  const { updatedBooking, updatedRoom } = await prisma.$transaction(async (db) => {
    let roomAfter = null;
    if (booking.roomId) {
      roomAfter = await db.room.update({
        where: { id: booking.roomId },
        data: { status: 'DIRTY' },
        include: { roomType: { select: { id: true, name: true } } },
      });
    }

    if (body.markPaid && booking.paymentStatus !== 'COMPLETED') {
      await db.payment.create({
        data: {
          hotelId: booking.hotelId,
          guestId: booking.guestId,
          bookingId: booking.id,
          amount: Number(booking.netPayableAmount || booking.totalPayable || booking.totalPrice),
          method: body.paymentGatewayMethod === 'CASH' ? 'CASH' : 'CARD',
          status: 'COMPLETED',
          reference: body.paymentGatewayRef || body.fsNumber,
          notes: `Checkout settlement • Fiscal FS #${body.fsNumber}`,
        },
      });
    }

    const updated = await db.booking.update({
      where: { id: booking.id },
      data: {
        status: 'CHECKED_OUT',
        actualCheckOut: now,
        fsNumber: body.fsNumber,
        paymentGatewayMethod: body.paymentGatewayMethod || booking.paymentGatewayMethod,
        paymentGatewayRef: body.paymentGatewayRef || booking.paymentGatewayRef,
        paymentStatus: body.markPaid ? 'COMPLETED' : booking.paymentStatus,
        paidAt: body.markPaid ? booking.paidAt || now : booking.paidAt,
        notes: body.notes ?? booking.notes,
      },
      include: bookingStandardInclude,
    });

    return { updatedBooking: updated, updatedRoom: roomAfter };
  });

  logAudit({
    hotelId: req.staff.hotelId,
    staffId: req.staff.id,
    action: 'booking.checked_out',
    resource: 'Booking',
    resourceId: booking.id,
    oldValues: { status: booking.status, paymentStatus: booking.paymentStatus },
    newValues: {
      status: 'CHECKED_OUT',
      fsNumber: body.fsNumber,
      paymentGatewayRef: body.paymentGatewayRef || null,
      actualCheckOut: now.toISOString(),
    },
    req,
  });

  const safeBooking = serializeBookingResponse(updatedBooking);
  emitBookingUpdated(safeBooking);
  if (updatedRoom) {
    emitRoomStatusChanged(updatedRoom);
  }

  res.json({ success: true, data: safeBooking });
});

// PATCH /api/admin/bookings/:id/rate-override -> Audited manager rate override with Ethiopian fiscal recalculation
exports.overrideBookingRate = catchAsync(async (req, res) => {
  const { id } = req.params;
  const body = req.validatedBody || rateOverrideSchema.parse(req.body);

  const [hotel, booking] = await Promise.all([
    prisma.hotel.findUnique({ where: { id: req.staff.hotelId } }),
    prisma.booking.findFirst({
      where: { id, hotelId: req.staff.hotelId },
      include: { roomType: true },
    }),
  ]);
  if (!booking) throw new ApiError(404, 'Booking not found');

  const nights =
    booking.nights ||
    Math.max(1, Math.round((booking.checkOutDate.getTime() - booking.checkInDate.getTime()) / 86400000));

  const pricing = calculateBookingPricing({
    roomType: booking.roomType,
    nights,
    guestType: booking.guestType,
    hotel: hotel || {},
    isCorporate: booking.isCorporate,
    withholdingTaxApplicable: booking.withholdingTaxApplicable,
    overrideNightlyRate: body.nightlyRate,
  });

  const oldSnapshot = {
    nightlyRate: Number(booking.nightlyRate),
    baseRoomRate: Number(booking.baseRoomRate),
    serviceCharge: Number(booking.serviceCharge),
    vatAmount: Number(booking.vatAmount),
    totalPayable: Number(booking.totalPayable),
    netPayableAmount: Number(booking.netPayableAmount),
  };

  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      nightlyRate: pricing.nightlyRate,
      baseRoomRate: pricing.baseRoomRate,
      serviceCharge: pricing.serviceCharge,
      vatAmount: pricing.vatAmount,
      withholdingTaxAmount: pricing.withholdingTaxAmount,
      totalPayable: pricing.totalPayable,
      netPayableAmount: pricing.netPayableAmount,
      totalPrice: pricing.totalPayable,
    },
    include: bookingStandardInclude,
  });

  logAudit({
    hotelId: req.staff.hotelId,
    staffId: req.staff.id,
    action: 'booking.rate_overridden',
    resource: 'Booking',
    resourceId: booking.id,
    oldValues: oldSnapshot,
    newValues: {
      reason: body.reason,
      nightlyRate: pricing.nightlyRate,
      baseRoomRate: pricing.baseRoomRate,
      serviceCharge: pricing.serviceCharge,
      vatAmount: pricing.vatAmount,
      totalPayable: pricing.totalPayable,
      netPayableAmount: pricing.netPayableAmount,
    },
    req,
  });

  const safeBooking = serializeBookingResponse(updated);
  emitBookingUpdated(safeBooking);
  res.json({ success: true, data: safeBooking });
});

// PATCH /api/admin/bookings/:id/status
exports.updateBookingStatus = catchAsync(async (req, res) => {
  const { id } = req.params;
  const { status: nextStatus, reason } = z
    .object({
      status: z.enum(['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'NO_SHOW']),
      reason: z.string().optional(),
    })
    .parse(req.body);

  const booking = await prisma.booking.findFirst({
    where: { id, hotelId: req.staff.hotelId },
    include: {
      guest: true,
      occupyingGuests: { select: { id: true } },
    },
  });
  if (!booking) throw new ApiError(404, 'Booking not found');

  const allowed = BOOKING_TRANSITIONS[booking.status] || [];
  if (!allowed.includes(nextStatus)) {
    throw new ApiError(400, `Cannot move booking from ${booking.status} to ${nextStatus}`);
  }

  if (nextStatus === 'CHECKED_IN' && (!booking.occupyingGuests || booking.occupyingGuests.length === 0)) {
    throw new ApiError(
      400,
      'Ethiopian Tourism KYC Registration Card (POST /check-in) must be completed before marking booking CHECKED_IN'
    );
  }

  const updateData = { status: nextStatus };
  if (timestampField[nextStatus]) {
    updateData[timestampField[nextStatus]] = new Date();
  }

  const updated = await prisma.booking.update({
    where: { id },
    data: updateData,
    include: bookingStandardInclude,
  });

  if (nextStatus === 'CHECKED_OUT' && booking.roomId) {
    const dirtyRoom = await prisma.room.update({
      where: { id: booking.roomId },
      data: { status: 'DIRTY' },
      include: { roomType: { select: { id: true, name: true } } },
    });
    emitRoomStatusChanged(dirtyRoom);
  }

  logAudit({
    hotelId: req.staff.hotelId,
    staffId: req.staff.id,
    action: nextStatus === 'CANCELLED' ? 'booking.cancelled' : `booking.${booking.status.toLowerCase()}_to_${nextStatus.toLowerCase()}`,
    resource: 'Booking',
    resourceId: id,
    oldValues: { status: booking.status },
    newValues: {
      guest: `${booking.guest?.firstName || ''} ${booking.guest?.lastName || ''}`.trim(),
      from: booking.status,
      to: nextStatus,
      reason: reason || null,
    },
    req,
  });

  const safeBooking = serializeBookingResponse(updated);
  emitBookingUpdated(safeBooking);
  res.json({ success: true, data: safeBooking });
});

// PATCH /api/admin/bookings/:id
exports.updateBooking = catchAsync(async (req, res) => {
  const { id } = req.params;
  const body = updateBookingSchema.parse(req.body);

  const booking = await prisma.booking.findFirst({
    where: { id, hotelId: req.staff.hotelId },
  });
  if (!booking) throw new ApiError(404, 'Booking not found');

  if (body.roomId && body.roomId !== booking.roomId) {
    const checkIn = body.checkInDate ? new Date(body.checkInDate) : booking.checkInDate;
    const checkOut = body.checkOutDate ? new Date(body.checkOutDate) : booking.checkOutDate;

    const overlapping = await prisma.booking.findFirst({
      where: {
        roomId: body.roomId,
        status: { in: ['CONFIRMED', 'CHECKED_IN'] },
        id: { not: id },
        AND: [{ checkInDate: { lt: checkOut } }, { checkOutDate: { gt: checkIn } }],
      },
    });
    if (overlapping) {
      throw new ApiError(409, 'Room is not available for the selected dates');
    }
  }

  const data = { ...body };
  if (data.checkInDate) data.checkInDate = new Date(data.checkInDate);
  if (data.checkOutDate) data.checkOutDate = new Date(data.checkOutDate);

  const updated = await prisma.booking.update({
    where: { id },
    data,
    include: bookingStandardInclude,
  });

  logAudit({
    hotelId: req.staff.hotelId,
    staffId: req.staff.id,
    action: 'booking.edited',
    resource: 'Booking',
    resourceId: id,
    oldValues: {
      roomId: booking.roomId,
      checkInDate: booking.checkInDate,
      checkOutDate: booking.checkOutDate,
      fsNumber: booking.fsNumber,
    },
    newValues: body,
    req,
  });

  const safeBooking = serializeBookingResponse(updated);
  emitBookingUpdated(safeBooking);
  res.json({ success: true, data: safeBooking });
});

// GET /api/admin/bookings/:id/compliance-export -> Auditor-only decrypted registration card export
exports.exportComplianceRegister = catchAsync(async (req, res) => {
  const booking = await prisma.booking.findFirst({
    where: { id: req.params.id, hotelId: req.staff.hotelId },
    include: {
      guest: true,
      roomType: true,
      room: true,
      occupyingGuests: { orderBy: [{ isPrimaryOccupant: 'desc' }, { createdAt: 'asc' }] },
    },
  });
  if (!booking) throw new ApiError(404, 'Booking not found');

  const decryptedOccupants = booking.occupyingGuests.map((occ) => ({
    id: occ.id,
    isPrimaryOccupant: occ.isPrimaryOccupant,
    fullName: occ.fullName,
    nationality: occ.nationality,
    guestType: occ.guestType,
    phoneNumber: occ.phoneNumber,
    email: occ.email,
    idType: occ.idType,
    idNumber: decryptPii(occ.idNumberEncrypted),
    idIssueDate: occ.idIssueDate,
    idExpiryDate: occ.idExpiryDate,
    visaType: occ.visaType,
    visaNumber: occ.visaNumberEncrypted ? decryptPii(occ.visaNumberEncrypted) : null,
    entryDate: occ.entryDate,
    permanentAddress: occ.permanentAddress,
    comingFrom: occ.comingFrom,
    goingTo: occ.goingTo,
    purposeOfVisit: occ.purposeOfVisit,
    accompanyingGuests: occ.accompanyingGuests,
    checkInTimestamp: occ.checkInTimestamp,
    digitalSignature: occ.digitalSignature,
  }));

  logAudit({
    hotelId: req.staff.hotelId,
    staffId: req.staff.id,
    action: 'booking.compliance_pii_exported',
    resource: 'Booking',
    resourceId: booking.id,
    newValues: { occupantCount: decryptedOccupants.length },
    req,
  });

  res.json({
    success: true,
    data: {
      bookingId: booking.id,
      confirmationCode: booking.confirmationCode,
      roomNumber: booking.room?.number || null,
      roomType: booking.roomType?.name || null,
      checkInDate: booking.checkInDate,
      checkOutDate: booking.checkOutDate,
      actualCheckIn: booking.actualCheckIn,
      fsNumber: booking.fsNumber,
      occupyingGuests: decryptedOccupants,
    },
  });
});
