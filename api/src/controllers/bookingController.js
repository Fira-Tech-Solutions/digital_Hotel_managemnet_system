const crypto = require('crypto');
const { z } = require('zod');
const prisma = require('../utils/prisma');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const { logAudit } = require('../utils/audit');
const { emitBookingUpdated, emitRoomStatusChanged } = require('../sockets');
const { calculateBookingPricing } = require('../services/bookingPricingService');
const { expireStalePendingBookings } = require('../services/bookingExpirationJob');
const { generateBookingTicketPdf } = require('../services/bookingTicketPdfService');
const {
  buildBookingMagicLinks,
  dispatchPostPaymentDelivery,
  sendBookingLookupOtp,
} = require('../services/bookingNotificationService');
const chapaService = require('../services/chapa.service');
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
  PENDING_PAYMENT: ['CONFIRMED', 'CANCELLED', 'EXPIRED'],
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CHECKED_IN: ['CHECKED_OUT'],
  CHECKED_OUT: [],
  CANCELLED: [],
  NO_SHOW: [],
  EXPIRED: ['CONFIRMED', 'CANCELLED'],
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
      faydaSubTokenMasked: true,
      kycVerified: true,
      kycProvider: true,
      verifiedAt: true,
    },
  },
  roomType: {
    select: { id: true, name: true, basePrice: true, usdBasePrice: true },
  },
  room: {
    select: { id: true, number: true, floor: true, status: true },
  },
  bookingRooms: {
    include: {
      room: { select: { id: true, number: true, floor: true, status: true } },
    },
    orderBy: { room: { number: 'asc' } },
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

function serializeBookingResponse(booking, { includeAccessToken = false } = {}) {
  const safe = redactBookingForStaff(booking);
  if (safe && typeof safe === 'object') {
    delete safe.lookupOtpHash;
    delete safe.lookupOtpExpiresAt;
    if (!includeAccessToken) {
      delete safe.accessToken;
    }
  }
  const assignedRooms =
    Array.isArray(safe.bookingRooms) && safe.bookingRooms.length > 0
      ? safe.bookingRooms.map((br) => br.room).filter(Boolean)
      : safe.room
        ? [safe.room]
        : [];
  const roomCount = Math.max(1, Number(safe.roomCount || assignedRooms.length || 1));

  return {
    ...safe,
    roomCount,
    assignedRooms,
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

function normalizePhoneE164(phone) {
  return String(phone || '').replace(/[\s()-]/g, '').trim();
}

function generateAccessToken() {
  return crypto.randomBytes(32).toString('base64url');
}

function verifyAccessTokenMatch(storedToken, providedToken) {
  if (!storedToken || !providedToken) return false;
  const a = Buffer.from(String(storedToken), 'utf8');
  const b = Buffer.from(String(providedToken), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function generateUniqueBookingReference() {
  const year = new Date().getUTCFullYear();
  for (let i = 0; i < 6; i += 1) {
    const code = `HTL-${year}-${crypto.randomInt(10000, 99999)}`;
    const exists = await prisma.booking.findUnique({
      where: { confirmationCode: code },
      select: { id: true },
    });
    if (!exists) return code;
  }
  return `HTL-${year}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function activeAvailabilityWhere({ hotelId, roomTypeId, checkIn, checkOut, excludeBookingId }) {
  const now = new Date();
  return {
    hotelId,
    ...(roomTypeId ? { roomTypeId } : {}),
    ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
    OR: [
      { status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] } },
      { status: 'PENDING_PAYMENT', expiresAt: { gt: now } },
    ],
    AND: [{ checkInDate: { lt: checkOut } }, { checkOutDate: { gt: checkIn } }],
  };
}

async function getBusyRoomIds(db, { hotelId, roomTypeId, checkIn, checkOut, excludeBookingId }) {
  const busyBookings = await db.booking.findMany({
    where: activeAvailabilityWhere({ hotelId, roomTypeId, checkIn, checkOut, excludeBookingId }),
    select: {
      roomId: true,
      bookingRooms: { select: { roomId: true } },
    },
  });
  const busyRoomIds = new Set();
  for (const b of busyBookings) {
    if (b.roomId) busyRoomIds.add(b.roomId);
    if (Array.isArray(b.bookingRooms)) {
      for (const br of b.bookingRooms) {
        if (br.roomId) busyRoomIds.add(br.roomId);
      }
    }
  }
  return busyRoomIds;
}

async function upsertPublicGuestProfile(hotelId, body) {
  const normalizedEmail = body.email.trim().toLowerCase();
  const normalizedPhone = normalizePhoneE164(body.phone);
  const legalFullName = body.fullName || `${body.firstName} ${body.lastName}`.trim();
  const dob = new Date(body.dateOfBirth);

  let guest = await prisma.guest.findFirst({
    where: {
      hotelId,
      OR: [
        ...(normalizedPhone ? [{ phone: normalizedPhone }] : []),
        { email: normalizedEmail },
      ],
    },
  });

  const manualIdData =
    body.idNumber && body.idNumber.trim()
      ? {
          idType: body.idType || 'FAYDA_NATIONAL_ID',
          idNumberEncrypted: encryptPii(body.idNumber.trim()),
          idNumberMasked: maskPii(body.idNumber.trim(), 4),
        }
      : {};

  if (guest) {
    guest = await prisma.guest.update({
      where: { id: guest.id },
      data: {
        firstName: body.firstName,
        lastName: body.lastName,
        fullName: legalFullName,
        email: normalizedEmail,
        phone: normalizedPhone,
        nationality: body.nationality,
        dateOfBirth: dob,
        guestType: body.guestType,
        ...manualIdData,
      },
    });
  } else {
    guest = await prisma.guest.create({
      data: {
        hotelId,
        firstName: body.firstName,
        lastName: body.lastName,
        fullName: legalFullName,
        email: normalizedEmail,
        phone: normalizedPhone,
        nationality: body.nationality,
        dateOfBirth: dob,
        guestType: body.guestType,
        ...manualIdData,
      },
    });
  }

  return guest;
}

// POST /api/public/bookings/quote -> authoritative NBE FX & Ministry of Revenues tax quote
exports.quotePublicBooking = catchAsync(async (req, res) => {
  await expireStalePendingBookings();
  const body = req.validatedBody || publicQuoteSchema.parse(req.body);
  const { checkIn, checkOut, nights } = computeNights(body.checkInDate, body.checkOutDate);

  const hotel = await prisma.hotel.findFirst();
  if (!hotel) throw new ApiError(404, 'Hotel not configured yet');

  const roomType = await prisma.roomType.findFirst({
    where: { id: body.roomTypeId, hotelId: hotel.id, isActive: true },
    include: {
      rooms: {
        where: { isActive: true },
        orderBy: [{ floor: 'asc' }, { number: 'asc' }],
      },
    },
  });
  if (!roomType) throw new ApiError(404, 'Selected room type is not available');

  const busyRoomIds = await getBusyRoomIds(prisma, {
    hotelId: hotel.id,
    roomTypeId: roomType.id,
    checkIn,
    checkOut,
  });
  const availableRooms = roomType.rooms
    .filter((r) => r.status !== 'OUT_OF_ORDER' && r.status !== 'MAINTENANCE' && !busyRoomIds.has(r.id))
    .map((r) => ({ id: r.id, number: r.number, floor: r.floor ?? null }));
  const availableRoomsCount = availableRooms.length;
  const effectiveRoomCount =
    Array.isArray(body.roomIds) && body.roomIds.length > 0
      ? body.roomIds.length
      : Math.max(1, Number(body.roomCount || 1));

  const pricing = calculateBookingPricing({
    roomType,
    nights,
    roomCount: effectiveRoomCount,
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
      availableRooms,
      ...pricing,
    },
  });
});

async function createReservationCore(req, { pendingPaymentHold = false } = {}) {
  await expireStalePendingBookings();
  const body = req.validatedBody || publicBookingSchema.parse(req.body);
  const { checkIn, checkOut, nights } = computeNights(body.checkInDate, body.checkOutDate);

  const hotel = await prisma.hotel.findFirst();
  if (!hotel) throw new ApiError(404, 'Hotel not configured yet');

  const roomType = await prisma.roomType.findFirst({
    where: { id: body.roomTypeId, hotelId: hotel.id, isActive: true },
    include: {
      rooms: {
        where: { isActive: true },
        orderBy: [{ floor: 'asc' }, { number: 'asc' }],
      },
    },
  });
  if (!roomType) throw new ApiError(404, 'Selected room type is not available');

  const requestedRoomIds = Array.isArray(body.roomIds) ? body.roomIds.filter(Boolean) : [];
  const requestedRoomCount =
    requestedRoomIds.length > 0
      ? requestedRoomIds.length
      : Math.max(1, Number(body.roomCount || 1));

  const pricing = calculateBookingPricing({
    roomType,
    nights,
    roomCount: requestedRoomCount,
    guestType: body.guestType,
    hotel,
    isCorporate: body.isCorporate,
    withholdingTaxApplicable: body.withholdingTaxApplicable,
  });

  const guest = await upsertPublicGuestProfile(hotel.id, body);
  const now = new Date();
  const confirmationCode = await generateUniqueBookingReference();
  const accessToken = generateAccessToken();
  const expiresAt = pendingPaymentHold ? new Date(now.getTime() + 20 * 60 * 1000) : null;

  const booking = await prisma.$transaction(async (db) => {
    let assignedRooms = [];
    if (roomType.rooms.length > 0) {
      const busyRoomIds = await getBusyRoomIds(db, {
        hotelId: hotel.id,
        roomTypeId: roomType.id,
        checkIn,
        checkOut,
      });

      const availableRooms = roomType.rooms.filter(
        (r) => r.status !== 'OUT_OF_ORDER' && r.status !== 'MAINTENANCE' && !busyRoomIds.has(r.id)
      );

      if (requestedRoomIds.length > 0) {
        const roomMap = new Map(roomType.rooms.map((r) => [r.id, r]));
        const availableSet = new Set(availableRooms.map((r) => r.id));
        const unavailableNumbers = [];
        for (const rid of requestedRoomIds) {
          const rm = roomMap.get(rid);
          if (!rm) {
            throw new ApiError(400, `Selected room does not belong to ${roomType.name}.`);
          }
          if (!availableSet.has(rid)) {
            unavailableNumbers.push(rm.number);
          } else {
            assignedRooms.push(rm);
          }
        }
        if (unavailableNumbers.length > 0) {
          throw new ApiError(
            409,
            `Room${unavailableNumbers.length > 1 ? 's' : ''} ${unavailableNumbers.join(', ')} ${
              unavailableNumbers.length > 1 ? 'are' : 'is'
            } no longer available for those dates. Please pick another room number.`
          );
        }
      } else {
        if (availableRooms.length < requestedRoomCount) {
          throw new ApiError(
            409,
            availableRooms.length === 0
              ? `All ${roomType.name} units are booked or held for those dates. Please select another room or date range.`
              : `Only ${availableRooms.length} ${roomType.name} room(s) available for those dates, but ${requestedRoomCount} requested.`
          );
        }
        assignedRooms = availableRooms.slice(0, requestedRoomCount);
      }
    }

    return db.booking.create({
      data: {
        hotelId: hotel.id,
        guestId: guest.id,
        roomId: assignedRooms[0]?.id || null,
        roomCount: assignedRooms.length || requestedRoomCount,
        roomTypeId: roomType.id,
        status: pendingPaymentHold ? 'PENDING_PAYMENT' : 'PENDING',
        expiresAt,
        accessToken,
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
        notes: pendingPaymentHold
          ? 'No-signup checkout initiated (20-minute room hold)'
          : 'Submitted via online Ethiopian-compliant reservation portal',
        ...(assignedRooms.length > 0
          ? {
              bookingRooms: {
                create: assignedRooms.map((r) => ({ roomId: r.id })),
              },
            }
          : {}),
      },
      include: bookingStandardInclude,
    });
  });

  let finalBooking = booking;

  // If primary booker completed VeriFayda 2.0 OIDC verification on Checkout, attach verified claims cleanly
  if (body.faydaSessionId) {
    const faydaSession = await prisma.oidcVerificationSession.findUnique({
      where: { id: body.faydaSessionId },
    });
    if (faydaSession && faydaSession.status === 'VERIFIED' && faydaSession.verifiedPayloadEncrypted) {
      const profile = JSON.parse(decryptPii(faydaSession.verifiedPayloadEncrypted));
      const verifiedAt = profile.verifiedAt ? new Date(profile.verifiedAt) : now;
      const farFutureExpiry = new Date(now.getTime() + 5 * 365 * 86400000);
      await prisma.guest.update({
        where: { id: guest.id },
        data: {
          kycVerified: true,
          kycProvider: 'VERIFAYDA',
          verifiedAt,
          verifiedFullName: profile.fullName || legalFullName,
          verifiedDob: profile.dateOfBirth ? new Date(profile.dateOfBirth) : dob,
          verifiedGender: profile.gender || null,
          verifiedPhoneMasked: profile.phoneNumber ? maskPii(profile.phoneNumber, 4) : null,
          verifiedAddress: profile.address || null,
          faydaSubTokenMasked: profile.faydaSubTokenMasked || profile.faydaNumberMasked || null,
          idType: 'FAYDA_NATIONAL_ID',
          idNumberMasked: profile.faydaNumberMasked || profile.faydaSubTokenMasked || null,
        },
      });
      await prisma.occupyingGuest.create({
        data: {
          hotelId: hotel.id,
          bookingId: booking.id,
          isPrimaryOccupant: true,
          fullName: profile.fullName || legalFullName,
          nationality: profile.nationality || body.nationality,
          guestType: body.guestType,
          phoneNumber: profile.phoneNumber || guest.phone || null,
          email: profile.email || guest.email || null,
          idType: 'FAYDA_NATIONAL_ID',
          idNumberEncrypted: encryptPii(profile.faydaNumberMasked || profile.faydaSubTokenMasked || 'VERIFAYDA'),
          idNumberMasked: profile.faydaNumberMasked || profile.faydaSubTokenMasked || '••••',
          idExpiryDate: farFutureExpiry,
          permanentAddress: profile.address || null,
          verifiedFullName: profile.fullName || legalFullName,
          verifiedDob: profile.dateOfBirth ? new Date(profile.dateOfBirth) : dob,
          verifiedGender: profile.gender || null,
          verifiedPhoneMasked: profile.phoneNumber ? maskPii(profile.phoneNumber, 4) : null,
          verifiedAddress: profile.address || null,
          faydaSubTokenMasked: profile.faydaSubTokenMasked || profile.faydaNumberMasked || null,
          kycVerified: true,
          kycProvider: 'VERIFAYDA',
          verifiedAt,
        },
      });
      await prisma.oidcVerificationSession.update({
        where: { id: faydaSession.id },
        data: { status: 'CONSUMED', bookingId: booking.id },
      });
      finalBooking = await prisma.booking.findUnique({
        where: { id: booking.id },
        include: bookingStandardInclude,
      });
    }
  }

  logAudit({
    hotelId: hotel.id,
    staffId: null,
    action: pendingPaymentHold ? 'booking.public_initiated' : 'booking.public_created',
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
      expiresAt: expiresAt ? expiresAt.toISOString() : null,
      faydaVerified: Boolean(body.faydaSessionId),
    },
    req,
  });

  emitBookingUpdated(serializeBookingResponse(finalBooking));

  return { booking: finalBooking, pricing, accessToken, guest, hotel };
}

// POST /api/public/bookings -> Ethiopian regulatory compliant public booking
exports.createPublicBooking = catchAsync(async (req, res) => {
  const { booking, pricing, accessToken } = await createReservationCore(req, {
    pendingPaymentHold: false,
  });
  const safeBooking = serializeBookingResponse(booking, { includeAccessToken: true });

  res.status(201).json({
    success: true,
    data: {
      ...safeBooking,
      bookingReference: booking.confirmationCode,
      accessToken,
      magicLinks: buildBookingMagicLinks(booking),
      pricingBreakdown: pricing,
    },
  });
});

// POST /api/public/bookings/initiate & POST /api/bookings/initiate ->
// Upserts Guest, creates 20-min PENDING_PAYMENT booking hold, and starts Chapa online checkout
exports.initiatePublicBooking = catchAsync(async (req, res) => {
  const { booking, pricing, accessToken } = await createReservationCore(req, {
    pendingPaymentHold: true,
  });

  const method = booking.paymentGatewayMethod || 'CHAPA';
  const onlineMethods = ['CHAPA', 'TELEBIRR', 'CBE_BIRR', 'CHAPA_USD', 'INTERNATIONAL_CARD'];
  let paymentInit = null;
  let paymentInitError = null;

  if (onlineMethods.includes(method)) {
    try {
      paymentInit = await chapaService.initializePayment({
        orderId: booking.id,
        orderType: 'HOTEL_BOOKING',
        customerEmail: booking.guest?.email,
        customerName: booking.guest?.fullName,
        returnOrigin: req.headers.origin || undefined,
      });
    } catch (err) {
      paymentInitError = err.message || 'Payment gateway unavailable';
    }
  }

  const safeBooking = serializeBookingResponse(booking, { includeAccessToken: true });
  const magicLinks = buildBookingMagicLinks(booking);

  res.status(201).json({
    success: true,
    data: {
      ...safeBooking,
      bookingReference: booking.confirmationCode,
      accessToken,
      expiresAt: booking.expiresAt,
      checkoutUrl: paymentInit?.checkoutUrl || null,
      txRef: paymentInit?.txRef || null,
      paymentMode: paymentInit ? 'ONLINE_GATEWAY' : 'DEFERRED_TRANSFER',
      paymentInitError,
      magicLinks,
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
      bookingRooms: { select: { roomId: true } },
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

  const { updatedBooking, updatedRooms } = await prisma.$transaction(async (db) => {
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

    const roomIdsToOccupy = new Set();
    if (targetRoomId) roomIdsToOccupy.add(targetRoomId);
    if (Array.isArray(booking.bookingRooms)) {
      for (const br of booking.bookingRooms) {
        if (br.roomId) roomIdsToOccupy.add(br.roomId);
      }
    }

    const updatedRooms = [];
    for (const rid of roomIdsToOccupy) {
      const rm = await db.room.update({
        where: { id: rid },
        data: { status: 'OCCUPIED' },
        include: { roomType: { select: { id: true, name: true } } },
      });
      updatedRooms.push(rm);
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

    return { updatedBooking: updated, updatedRooms };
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
  for (const rm of updatedRooms) {
    emitRoomStatusChanged(rm);
  }

  res.json({ success: true, data: safeBooking });
});

// POST /api/admin/bookings/:id/checkout -> Settlement, Ethiopian Fiscal Receipt (FS #), Room DIRTY
exports.checkOutBooking = catchAsync(async (req, res) => {
  const { id } = req.params;
  const body = req.validatedBody || checkOutBookingSchema.parse(req.body);

  const booking = await prisma.booking.findFirst({
    where: { id, hotelId: req.staff.hotelId },
    include: { guest: true, room: true, bookingRooms: { select: { roomId: true } } },
  });
  if (!booking) throw new ApiError(404, 'Booking not found');

  if (booking.status !== 'CHECKED_IN') {
    throw new ApiError(400, `Booking must be CHECKED_IN before checkout (currently ${booking.status})`);
  }

  const now = new Date();
  const { updatedBooking, updatedRooms } = await prisma.$transaction(async (db) => {
    const roomIdsToDirty = new Set();
    if (booking.roomId) roomIdsToDirty.add(booking.roomId);
    if (Array.isArray(booking.bookingRooms)) {
      for (const br of booking.bookingRooms) {
        if (br.roomId) roomIdsToDirty.add(br.roomId);
      }
    }

    const dirtyRooms = [];
    for (const rid of roomIdsToDirty) {
      const rm = await db.room.update({
        where: { id: rid },
        data: { status: 'DIRTY' },
        include: { roomType: { select: { id: true, name: true } } },
      });
      dirtyRooms.push(rm);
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

    return { updatedBooking: updated, updatedRooms: dirtyRooms };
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
  for (const rm of updatedRooms) {
    emitRoomStatusChanged(rm);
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
    roomCount: booking.roomCount || 1,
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
      bookingRooms: { select: { roomId: true } },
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

  if (nextStatus === 'CHECKED_OUT') {
    const roomIdsToDirty = new Set();
    if (booking.roomId) roomIdsToDirty.add(booking.roomId);
    if (Array.isArray(booking.bookingRooms)) {
      for (const br of booking.bookingRooms) {
        if (br.roomId) roomIdsToDirty.add(br.roomId);
      }
    }
    for (const rid of roomIdsToDirty) {
      const dirtyRoom = await prisma.room.update({
        where: { id: rid },
        data: { status: 'DIRTY' },
        include: { roomType: { select: { id: true, name: true } } },
      });
      emitRoomStatusChanged(dirtyRoom);
    }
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

// =========================================================================
// NO-SIGNUP PUBLIC RESERVATION PORTAL, PDF TICKET & OTP LOOKUP
// =========================================================================

async function loadVerifiedPublicBooking(refParam, tokenParam) {
  await expireStalePendingBookings();
  const ref = String(refParam || '').trim().toUpperCase();
  const providedToken = String(tokenParam || '').trim();
  if (!ref || !providedToken) {
    throw new ApiError(403, 'A valid booking reference and magic access token are required');
  }

  const booking = await prisma.booking.findUnique({
    where: { confirmationCode: ref },
    include: {
      ...bookingStandardInclude,
      hotel: {
        select: {
          id: true,
          name: true,
          address: true,
          contactPhone: true,
          contactEmail: true,
          tinNumber: true,
          vatRegistrationNumber: true,
          logoUrl: true,
        },
      },
      payments: { orderBy: { createdAt: 'desc' }, take: 3 },
    },
  });

  if (!booking) {
    throw new ApiError(404, 'Booking reference not found');
  }

  if (!verifyAccessTokenMatch(booking.accessToken, providedToken)) {
    throw new ApiError(403, 'Invalid or unauthorized booking access token');
  }

  return booking;
}

// GET /api/bookings/public/:ref?token=... (& optional tx_ref=...)
exports.getPublicBookingByToken = catchAsync(async (req, res) => {
  const token = req.query.token || req.headers['x-booking-token'];
  let booking = await loadVerifiedPublicBooking(req.params.ref, token);

  const txRefParam = req.query.tx_ref ? String(req.query.tx_ref).trim() : null;
  if (booking.status === 'PENDING_PAYMENT' && txRefParam) {
    try {
      const txRecord = await prisma.paymentTransaction.findFirst({
        where: { txRef: txRefParam, orderId: booking.id, orderType: 'HOTEL_BOOKING' },
      });
      if (txRecord && txRecord.status !== 'PAID') {
        await chapaService.verifyAndFinalizePayment(txRefParam);
        booking = await loadVerifiedPublicBooking(req.params.ref, token);
      }
    } catch {
      // Non-fatal while payment webhook / gateway verification completes
    }
  }

  if (booking.status === 'CONFIRMED' && !booking.receiptDispatchedAt) {
    dispatchPostPaymentDelivery(booking.id).catch(() => {});
  }

  const latestTransaction = await prisma.paymentTransaction.findFirst({
    where: { orderId: booking.id, orderType: 'HOTEL_BOOKING' },
    orderBy: { createdAt: 'desc' },
    select: {
      txRef: true,
      amount: true,
      currency: true,
      status: true,
      chapaReference: true,
      paymentMethod: true,
      verifiedAt: true,
      createdAt: true,
    },
  });

  const safe = serializeBookingResponse(booking, { includeAccessToken: true });
  res.json({
    success: true,
    data: {
      ...safe,
      bookingReference: booking.confirmationCode,
      hotel: booking.hotel,
      magicLinks: buildBookingMagicLinks(booking),
      latestTransaction: latestTransaction
        ? { ...latestTransaction, amount: Number(latestTransaction.amount) }
        : null,
    },
  });
});

// GET /api/bookings/public/:ref/pdf?token=...
exports.downloadPublicBookingPdf = catchAsync(async (req, res) => {
  const token = req.query.token || req.headers['x-booking-token'];
  const booking = await loadVerifiedPublicBooking(req.params.ref, token);
  const { confirmationUrl } = buildBookingMagicLinks(booking);
  const pdfBuffer = await generateBookingTicketPdf({
    booking,
    verificationUrl: confirmationUrl,
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="ticket-${booking.confirmationCode}.pdf"`
  );
  res.setHeader('Cache-Control', 'no-store');
  res.send(pdfBuffer);
});

// PATCH /api/bookings/public/:ref?token=... -> guest pre-check-in note/special request update
exports.updatePublicBookingPreferences = catchAsync(async (req, res) => {
  const token = req.query.token || req.headers['x-booking-token'] || req.body?.token;
  const booking = await loadVerifiedPublicBooking(req.params.ref, token);

  const schema = z.object({
    specialRequests: z.string().trim().max(500).optional().nullable(),
  });
  const parsed = schema.parse(req.body);

  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      ...(parsed.specialRequests !== undefined ? { specialRequests: parsed.specialRequests } : {}),
    },
    include: bookingStandardInclude,
  });

  emitBookingUpdated(serializeBookingResponse(updated));

  res.json({
    success: true,
    data: serializeBookingResponse(updated, { includeAccessToken: true }),
  });
});

// POST /api/bookings/public/:ref/pre-checkin?token=... -> manual or pre-filled Ethiopian KYC pre-registration
exports.submitPublicPreCheckIn = catchAsync(async (req, res) => {
  const token = req.query.token || req.headers['x-booking-token'] || req.body?.token;
  const booking = await loadVerifiedPublicBooking(req.params.ref, token);

  const preCheckInSchema = z.object({
    fullName: z.string().trim().min(2, 'Full legal name matching official ID is required'),
    idType: z
      .enum(['FAYDA_NATIONAL_ID', 'FAYDA_ID', 'KEBELE_ID', 'PASSPORT', 'RESIDENCE_PERMIT'])
      .transform((v) => (v === 'FAYDA_ID' ? 'FAYDA_NATIONAL_ID' : v)),
    idNumber: z.string().trim().min(3, 'ID number is required'),
    idExpiryDate: z.string().optional().nullable(),
    phoneNumber: z.string().trim().min(7, 'Phone number is required'),
    email: z.string().trim().email('Valid email is required').optional().nullable(),
    nationality: z.string().trim().optional(),
    permanentAddress: z.string().trim().optional().nullable(),
  });

  const parsed = preCheckInSchema.parse(req.body);
  const now = new Date();
  const expiryDate = parsed.idExpiryDate
    ? new Date(parsed.idExpiryDate)
    : new Date(now.getTime() + 5 * 365 * 86400000);
  const idEnc = encryptPii(parsed.idNumber);
  const idMask = maskPii(parsed.idNumber, 4);
  const cleanPhone = normalizePhoneE164(parsed.phoneNumber);

  if (booking.guestId) {
    await prisma.guest.update({
      where: { id: booking.guestId },
      data: {
        fullName: parsed.fullName,
        phone: cleanPhone || booking.guest?.phone,
        email: parsed.email ? parsed.email.toLowerCase() : booking.guest?.email,
        idType: parsed.idType,
        idNumberEncrypted: idEnc,
        idNumberMasked: idMask,
        idExpiryDate: expiryDate,
        address: parsed.permanentAddress || booking.guest?.address,
      },
    });
  }

  const existingPrimary =
    booking.occupyingGuests.find((o) => o.isPrimaryOccupant) || booking.occupyingGuests[0];

  if (existingPrimary) {
    await prisma.occupyingGuest.update({
      where: { id: existingPrimary.id },
      data: {
        fullName: parsed.fullName,
        nationality: parsed.nationality || booking.guest?.nationality || 'Ethiopian',
        phoneNumber: cleanPhone,
        email: parsed.email ? parsed.email.toLowerCase() : booking.guest?.email,
        idType: parsed.idType,
        idNumberEncrypted: idEnc,
        idNumberMasked: idMask,
        idExpiryDate: expiryDate,
        permanentAddress: parsed.permanentAddress || existingPrimary.permanentAddress,
      },
    });
  } else {
    await prisma.occupyingGuest.create({
      data: {
        hotelId: booking.hotelId,
        bookingId: booking.id,
        isPrimaryOccupant: true,
        fullName: parsed.fullName,
        nationality: parsed.nationality || booking.guest?.nationality || 'Ethiopian',
        guestType: booking.guestType || 'DOMESTIC',
        phoneNumber: cleanPhone,
        email: parsed.email ? parsed.email.toLowerCase() : booking.guest?.email,
        idType: parsed.idType,
        idNumberEncrypted: idEnc,
        idNumberMasked: idMask,
        idExpiryDate: expiryDate,
        permanentAddress: parsed.permanentAddress || null,
      },
    });
  }

  const refreshed = await loadVerifiedPublicBooking(req.params.ref, token);
  emitBookingUpdated(serializeBookingResponse(refreshed));

  res.json({
    success: true,
    data: serializeBookingResponse(refreshed, { includeAccessToken: true }),
  });
});

function matchGuestContact(guest, contactRaw) {
  const cleaned = String(contactRaw || '').trim();
  if (!cleaned || !guest) return false;
  if (cleaned.includes('@')) {
    return (guest.email || '').toLowerCase() === cleaned.toLowerCase();
  }
  const normalizedInput = normalizePhoneE164(cleaned);
  const normalizedStored = normalizePhoneE164(guest.phone);
  return Boolean(normalizedInput && normalizedStored && normalizedInput === normalizedStored);
}

// POST /api/bookings/public/lookup/request-otp
exports.requestPublicLookupOtp = catchAsync(async (req, res) => {
  const schema = z.object({
    bookingReference: z.string().trim().min(4, 'Booking reference is required'),
    contact: z.string().trim().min(4, 'Phone number or email is required'),
  });
  const { bookingReference, contact } = schema.parse(req.body);
  const ref = bookingReference.toUpperCase();

  const booking = await prisma.booking.findUnique({
    where: { confirmationCode: ref },
    include: { guest: true, hotel: true },
  });

  if (!booking || !matchGuestContact(booking.guest, contact)) {
    throw new ApiError(404, 'No reservation matched that booking reference and phone/email.');
  }

  const otpCode = String(crypto.randomInt(100000, 999999));
  const otpHash = crypto.createHash('sha256').update(`${booking.id}:${otpCode}`).digest('hex');
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await prisma.booking.update({
    where: { id: booking.id },
    data: {
      lookupOtpHash: otpHash,
      lookupOtpExpiresAt: expiresAt,
    },
  });

  await sendBookingLookupOtp({ booking, otpCode, channelTarget: contact });

  const isDevFallback =
    process.env.NODE_ENV !== 'production' &&
    !process.env.AFROMESSAGE_API_KEY &&
    !process.env.SMTP_HOST;

  res.json({
    success: true,
    message: 'A 6-digit verification code has been sent to your registered phone and email.',
    data: {
      bookingReference: booking.confirmationCode,
      expiresAt,
      ...(isDevFallback ? { devOtpPreview: otpCode } : {}),
    },
  });
});

// POST /api/bookings/public/lookup/verify-otp
exports.verifyPublicLookupOtp = catchAsync(async (req, res) => {
  const schema = z.object({
    bookingReference: z.string().trim().min(4),
    contact: z.string().trim().min(4),
    otp: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
  });
  const { bookingReference, contact, otp } = schema.parse(req.body);
  const ref = bookingReference.toUpperCase();

  const booking = await prisma.booking.findUnique({
    where: { confirmationCode: ref },
    include: { guest: true },
  });

  if (!booking || !matchGuestContact(booking.guest, contact)) {
    throw new ApiError(404, 'No matching reservation found.');
  }

  if (!booking.lookupOtpHash || !booking.lookupOtpExpiresAt || booking.lookupOtpExpiresAt < new Date()) {
    throw new ApiError(400, 'Verification code has expired. Please request a new code.');
  }

  const candidateHash = crypto.createHash('sha256').update(`${booking.id}:${otp}`).digest('hex');
  if (!verifyAccessTokenMatch(booking.lookupOtpHash, candidateHash)) {
    throw new ApiError(401, 'Invalid verification code. Please check and try again.');
  }

  const accessToken = booking.accessToken || generateAccessToken();
  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      accessToken,
      lookupOtpHash: null,
      lookupOtpExpiresAt: null,
    },
  });

  res.json({
    success: true,
    data: {
      bookingReference: updated.confirmationCode,
      accessToken: updated.accessToken,
      magicLinks: buildBookingMagicLinks(updated),
    },
  });
});

exports._internal = {
  computeNights,
  getBusyRoomIds,
  createReservationCore,
  serializeBookingResponse,
  buildBookingMagicLinks,
  matchGuestContact,
  normalizePhoneE164,
};
