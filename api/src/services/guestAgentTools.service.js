const { z } = require('zod');
const { Type } = require('@google/genai');
const prisma = require('../utils/prisma');
const ApiError = require('../utils/ApiError');
const { calculateBookingPricing } = require('./bookingPricingService');
const { expireStalePendingBookings } = require('./bookingExpirationJob');
const chapaService = require('./chapa.service');
const { sendBookingLookupOtp } = require('./bookingNotificationService');
const { emitNewOrder } = require('../sockets');
const { computeOrderTotals, roundCurrency } = require('../utils/pricing');
const { publicBookingSchema } = require('../middleware/bookingValidation');
const bookingController = require('../controllers/bookingController');
const { createOrderCore } = require('../controllers/orderController');
const { createPublicInquiryCore } = require('../controllers/serviceRequestController');
const { resolveTableOrLocationTokenCore } = require('../controllers/tableController');

const {
  computeNights,
  getBusyRoomIds,
  createReservationCore,
  serializeBookingResponse,
  buildBookingMagicLinks,
  matchGuestContact,
  normalizePhoneE164,
} = bookingController._internal;

const DEFAULT_ADULT_PLACEHOLDER_DOB = '1990-01-01';

function computeAgeYears(dateOfBirth, referenceDate = new Date()) {
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return -1;
  let age = referenceDate.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = referenceDate.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age;
}

function normalizePhoneInput(raw) {
  const cleaned = String(raw || '').replace(/[\s()-]/g, '').trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('09') && cleaned.length === 10) {
    return `+251${cleaned.slice(1)}`;
  }
  if (cleaned.startsWith('07') && cleaned.length === 10) {
    return `+251${cleaned.slice(1)}`;
  }
  if (!cleaned.startsWith('+') && cleaned.startsWith('251')) {
    return `+${cleaned}`;
  }
  return cleaned;
}

// =========================================================================
// 1. getHotelProfileAndPolicies()
// =========================================================================
async function getHotelProfileAndPolicies(_args, ctx) {
  const hotel = await prisma.hotel.findFirst({
    where: ctx?.hotelId ? { id: ctx.hotelId } : undefined,
    select: {
      id: true,
      name: true,
      description: true,
      address: true,
      contactPhone: true,
      contactEmail: true,
      operatingHours: true,
      languages: true,
      isVatRegistered: true,
      defaultServiceChargeRate: true,
      defaultVatRate: true,
      fxUsdRate: true,
      defaultCancellationPolicy: true,
    },
  });
  if (!hotel) throw new ApiError(404, 'Hotel profile not configured');

  const [roomTypes, facilityGroups] = await Promise.all([
    prisma.roomType.findMany({
      where: { hotelId: hotel.id, isActive: true },
      select: {
        name: true,
        basePrice: true,
        usdBasePrice: true,
        maxCapacity: true,
        bedType: true,
        sizeSqm: true,
        amenities: true,
      },
      orderBy: { sortOrder: 'asc' },
    }),
    prisma.location.groupBy({
      by: ['type'],
      where: { hotelId: hotel.id, isActive: true, status: 'active' },
      _count: { _all: true },
    }),
  ]);

  const data = {
    name: hotel.name,
    description: hotel.description,
    address: hotel.address,
    contactPhone: hotel.contactPhone,
    contactEmail: hotel.contactEmail,
    operatingHours: hotel.operatingHours || '24-Hour Front Desk | Check-in 14:00 | Check-out 11:00 | Min Age 18+',
    languages: hotel.languages || ['English', 'Amharic'],
    policies: {
      checkInTime: '14:00',
      checkOutTime: '11:00',
      minimumBookingAge: 18,
      cancellationPolicy: hotel.defaultCancellationPolicy,
    },
    taxAndCurrencyRules: {
      domesticAndResidentCurrency: 'ETB',
      internationalTouristCurrency: 'USD',
      nbeDirective: 'NBE Directive No. FXD/01/2024',
      serviceChargeRateRooms: Number(hotel.defaultServiceChargeRate ?? 0.1),
      vatRate: hotel.isVatRegistered ? Number(hotel.defaultVatRate ?? 0.15) : 0,
      fxUsdRate: Number(hotel.fxUsdRate ?? 125),
    },
    facilities: facilityGroups.map((g) => ({
      type: g.type,
      count: g._count._all,
    })),
    roomCategories: roomTypes.map((rt) => ({
      name: rt.name,
      basePriceEtb: Number(rt.basePrice),
      basePriceUsd: rt.usdBasePrice != null ? Number(rt.usdBasePrice) : null,
      maxCapacity: rt.maxCapacity,
      bedType: rt.bedType,
      sizeSqm: rt.sizeSqm,
      amenities: rt.amenities || [],
    })),
  };

  return {
    toolData: data,
    richCards: [],
    uiActions: [],
  };
}

// =========================================================================
// 2. checkRoomAvailability({ checkInDate, checkOutDate, adults, children, guestType, roomCount })
// =========================================================================
const checkRoomAvailabilitySchema = z.object({
  checkInDate: z.string().min(8),
  checkOutDate: z.string().min(8),
  adults: z.coerce.number().int().min(1).max(12).default(2),
  children: z.coerce.number().int().min(0).max(12).default(0),
  guestType: z.enum(['DOMESTIC', 'FOREIGN_RESIDENT', 'INTERNATIONAL_TOURIST']).default('DOMESTIC'),
  roomCount: z.coerce.number().int().min(1).max(20).default(1),
});

async function checkRoomAvailability(rawArgs, ctx) {
  const args = checkRoomAvailabilitySchema.parse(rawArgs);
  await expireStalePendingBookings();

  const hotel = await prisma.hotel.findFirst({ where: ctx?.hotelId ? { id: ctx.hotelId } : undefined });
  if (!hotel) throw new ApiError(404, 'Hotel not configured');

  const checkInIso = String(args.checkInDate).includes('T')
    ? args.checkInDate
    : `${args.checkInDate}T14:00:00.000Z`;
  const checkOutIso = String(args.checkOutDate).includes('T')
    ? args.checkOutDate
    : `${args.checkOutDate}T11:00:00.000Z`;

  const { checkIn, checkOut, nights } = computeNights(checkInIso, checkOutIso);

  const roomTypes = await prisma.roomType.findMany({
    where: { hotelId: hotel.id, isActive: true },
    include: {
      rooms: {
        where: { isActive: true },
        orderBy: [{ floor: 'asc' }, { number: 'asc' }],
      },
    },
    orderBy: { sortOrder: 'asc' },
  });

  const results = [];
  for (const rt of roomTypes) {
    const busyRoomIds = await getBusyRoomIds(prisma, {
      hotelId: hotel.id,
      roomTypeId: rt.id,
      checkIn,
      checkOut,
    });

    const availableRooms = rt.rooms
      .filter((r) => r.status !== 'OUT_OF_ORDER' && r.status !== 'MAINTENANCE' && !busyRoomIds.has(r.id))
      .map((r) => ({ id: r.id, number: r.number, floor: r.floor ?? null }));

    const pricing = calculateBookingPricing({
      roomType: rt,
      nights,
      roomCount: args.roomCount,
      guestType: args.guestType,
      hotel,
    });

    results.push({
      roomTypeId: rt.id,
      name: rt.name,
      description: rt.description,
      maxCapacity: rt.maxCapacity,
      bedType: rt.bedType,
      sizeSqm: rt.sizeSqm,
      amenities: rt.amenities || [],
      image: Array.isArray(rt.images) && rt.images.length > 0 ? rt.images[0] : null,
      availableRoomsCount: availableRooms.length,
      availableRooms: availableRooms.slice(0, 15),
      enoughForRequestedCount: availableRooms.length >= args.roomCount,
      nights,
      roomCount: args.roomCount,
      currency: pricing.currency,
      nightlyRate: pricing.nightlyRate,
      baseRoomRate: pricing.baseRoomRate,
      serviceCharge: pricing.serviceCharge,
      vatAmount: pricing.vatAmount,
      totalPayable: pricing.totalPayable,
    });
  }

  const firstAvailable = results.find((r) => r.availableRoomsCount >= args.roomCount) || results[0];

  return {
    toolData: {
      checkInDate: args.checkInDate.slice(0, 10),
      checkOutDate: args.checkOutDate.slice(0, 10),
      nights,
      adults: args.adults,
      children: args.children,
      guestType: args.guestType,
      roomCount: args.roomCount,
      categories: results,
    },
    richCards: [
      {
        type: 'ROOM_QUOTE',
        data: {
          checkInDate: args.checkInDate.slice(0, 10),
          checkOutDate: args.checkOutDate.slice(0, 10),
          nights,
          adults: args.adults,
          children: args.children,
          guestType: args.guestType,
          roomCount: args.roomCount,
          categories: results,
        },
      },
    ],
    uiActions: firstAvailable
      ? [
          {
            type: 'PREFILL_BOOKING',
            payload: {
              checkInDate: args.checkInDate.slice(0, 10),
              checkOutDate: args.checkOutDate.slice(0, 10),
              adults: args.adults,
              children: args.children,
              guestType: args.guestType,
              roomCount: args.roomCount,
              selectedRoomTypeId: firstAvailable.roomTypeId,
              selectedRoomIds: firstAvailable.availableRooms
                .slice(0, args.roomCount)
                .map((r) => r.id),
              autoNavigate: false,
            },
          },
        ]
      : [],
  };
}

// =========================================================================
// 2b. prepareBookingForReview(...) -> populates draft & moves guest to Review & Pay (Step 3)
// =========================================================================
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function resolveFlexibleRoomType(hotelId, roomTypeIdOrName) {
  const raw = String(roomTypeIdOrName || '').trim();
  if (UUID_REGEX.test(raw)) {
    const byId = await prisma.roomType.findFirst({
      where: { id: raw, hotelId, isActive: true },
      include: {
        rooms: { where: { isActive: true }, orderBy: [{ floor: 'asc' }, { number: 'asc' }] },
      },
    });
    if (byId) return byId;
  }
  const allTypes = await prisma.roomType.findMany({
    where: { hotelId, isActive: true },
    include: {
      rooms: { where: { isActive: true }, orderBy: [{ floor: 'asc' }, { number: 'asc' }] },
    },
  });
  return (
    allTypes.find((rt) => rt.name.toLowerCase() === raw.toLowerCase()) ||
    allTypes.find((rt) => rt.name.toLowerCase().includes(raw.toLowerCase())) ||
    null
  );
}

function resolveFlexibleRoomIds(roomsList, rawRoomIds) {
  if (!Array.isArray(rawRoomIds) || rawRoomIds.length === 0) return [];
  const resolved = [];
  for (const val of rawRoomIds) {
    const clean = String(val || '').replace(/^room\s*#?/i, '').trim();
    const match = roomsList.find(
      (r) => r.id === clean || String(r.number).toLowerCase() === clean.toLowerCase()
    );
    if (match && !resolved.includes(match.id)) {
      resolved.push(match.id);
    }
  }
  return resolved;
}

const prepareBookingReviewSchema = z.object({
  roomTypeId: z.string().min(1, 'roomTypeId or category name is required'),
  checkInDate: z.string().min(8),
  checkOutDate: z.string().min(8),
  adults: z.coerce.number().int().min(1).max(12).default(2),
  children: z.coerce.number().int().min(0).max(12).default(0),
  guestType: z.enum(['DOMESTIC', 'FOREIGN_RESIDENT', 'INTERNATIONAL_TOURIST']).default('DOMESTIC'),
  roomCount: z.coerce.number().int().min(1).max(20).optional().default(1),
  roomIds: z.array(z.string()).optional(),
  fullName: z.string().trim().min(2, 'Guest full name is required'),
  phoneNumber: z.string().trim().min(7, 'Phone number is required'),
  email: z.string().trim().email('Valid email address is required').optional().or(z.literal('')).nullable(),
  isAdultConfirmed: z.boolean().optional().default(true),
  paymentGatewayMethod: z
    .enum(['CHAPA', 'TELEBIRR', 'CBE_BIRR', 'BANK_TRANSFER', 'CHAPA_USD', 'INTERNATIONAL_CARD'])
    .optional(),
  specialRequests: z.string().trim().optional().nullable(),
});

async function prepareBookingForReview(rawArgs, ctx) {
  const args = prepareBookingReviewSchema.parse(rawArgs);
  const lowerName = args.fullName.toLowerCase();
  const lowerEmail = String(args.email || '').toLowerCase();
  if (
    /^(guest|user|unknown|n\/a|tbd|john doe|jane doe)$/i.test(lowerName) ||
    (lowerEmail && /^(guest|user|test|example|placeholder)@example\.(com|org)$/i.test(lowerEmail)) ||
    /(\+251900000000|00000000)/.test(args.phoneNumber)
  ) {
    throw new ApiError(
      400,
      'Real guest details are required: ask the guest in 1 short sentence for their Full Name, Phone (+251...), and Residency before calling prepareBookingForReview.'
    );
  }
  await expireStalePendingBookings();

  const hotel = await prisma.hotel.findFirst({ where: ctx?.hotelId ? { id: ctx.hotelId } : undefined });
  if (!hotel) throw new ApiError(404, 'Hotel not configured');

  const checkInIso = String(args.checkInDate).includes('T')
    ? args.checkInDate
    : `${args.checkInDate}T14:00:00.000Z`;
  const checkOutIso = String(args.checkOutDate).includes('T')
    ? args.checkOutDate
    : `${args.checkOutDate}T11:00:00.000Z`;
  const { checkIn, checkOut, nights } = computeNights(checkInIso, checkOutIso);

  const roomType = await resolveFlexibleRoomType(hotel.id, args.roomTypeId);
  if (!roomType) throw new ApiError(404, 'Selected room category not found');

  const busyRoomIds = await getBusyRoomIds(prisma, {
    hotelId: hotel.id,
    roomTypeId: roomType.id,
    checkIn,
    checkOut,
  });
  const availableRooms = roomType.rooms.filter(
    (r) => r.status !== 'OUT_OF_ORDER' && r.status !== 'MAINTENANCE' && !busyRoomIds.has(r.id)
  );

  const requestedCount = Math.max(1, Number(args.roomCount || 1));
  const resolvedIds = resolveFlexibleRoomIds(availableRooms, args.roomIds);
  let chosenRooms = [];
  if (resolvedIds.length > 0) {
    const availMap = new Map(availableRooms.map((r) => [r.id, r]));
    for (const id of resolvedIds) {
      if (availMap.has(id)) chosenRooms.push(availMap.get(id));
    }
  }
  if (chosenRooms.length === 0) {
    if (availableRooms.length < requestedCount) {
      throw new ApiError(409, `Only ${availableRooms.length} room(s) available in ${roomType.name}.`);
    }
    chosenRooms = availableRooms.slice(0, requestedCount);
  }

  const effectiveCount = Math.max(1, chosenRooms.length || requestedCount);
  const pricing = calculateBookingPricing({
    roomType,
    nights,
    roomCount: effectiveCount,
    guestType: args.guestType,
    hotel,
  });

  const normalizedPhone = normalizePhoneInput(args.phoneNumber);
  const nameParts = args.fullName.trim().split(/\s+/);
  const firstName = nameParts[0] || '';
  const lastName = nameParts.slice(1).join(' ') || firstName;
  const gatewayMethod =
    args.paymentGatewayMethod ||
    (args.guestType === 'INTERNATIONAL_TOURIST' ? 'CHAPA_USD' : 'CHAPA');
  const nationality = args.guestType === 'INTERNATIONAL_TOURIST' ? 'International' : 'Ethiopian';

  const reviewData = {
    roomTypeId: roomType.id,
    roomTypeName: roomType.name,
    roomCount: effectiveCount,
    roomNumbers: chosenRooms.map((r) => r.number),
    selectedRoomIds: chosenRooms.map((r) => r.id),
    checkInDate: args.checkInDate.slice(0, 10),
    checkOutDate: args.checkOutDate.slice(0, 10),
    nights,
    adults: args.adults,
    children: args.children,
    guestType: args.guestType,
    currency: pricing.currency,
    nightlyRate: pricing.nightlyRate,
    baseRoomRate: pricing.baseRoomRate,
    serviceCharge: pricing.serviceCharge,
    vatAmount: pricing.vatAmount,
    totalPayable: pricing.totalPayable,
    fullName: args.fullName,
    phoneNumber: normalizedPhone,
    email: args.email || '',
  };

  const completeBookingDraft = {
    checkInDate: reviewData.checkInDate,
    checkOutDate: reviewData.checkOutDate,
    adults: args.adults,
    children: args.children,
    selectedRoomTypeId: roomType.id,
    roomCount: effectiveCount,
    selectedRoomIds: chosenRooms.map((r) => r.id),
    guestType: args.guestType,
    primaryBooker: {
      firstName,
      lastName,
      fullName: args.fullName,
      dateOfBirth: DEFAULT_ADULT_PLACEHOLDER_DOB,
      nationality,
      phoneNumber: normalizedPhone,
      email: args.email || '',
      isAdult: Boolean(args.isAdultConfirmed ?? true),
      specialRequests: args.specialRequests || '',
      paymentGatewayMethod: gatewayMethod,
    },
    currentCheckoutStep: 3,
  };

  return {
    toolData: reviewData,
    richCards: [{ type: 'BOOKING_REVIEW_READY', data: reviewData }],
    uiActions: [
      {
        type: 'GO_TO_BOOKING_REVIEW',
        payload: {
          bookingDraft: completeBookingDraft,
          quote: {
            roomTypeId: roomType.id,
            roomTypeName: roomType.name,
            roomNumbers: reviewData.roomNumbers,
            ...pricing,
          },
        },
      },
      {
        type: 'PREFILL_BOOKING',
        payload: {
          checkInDate: reviewData.checkInDate,
          checkOutDate: reviewData.checkOutDate,
          adults: args.adults,
          children: args.children,
          guestType: args.guestType,
          roomCount: effectiveCount,
          selectedRoomTypeId: roomType.id,
          selectedRoomIds: chosenRooms.map((r) => r.id),
          fullName: args.fullName,
          phoneNumber: normalizedPhone,
          email: args.email || '',
          paymentGatewayMethod: gatewayMethod,
          specialRequests: args.specialRequests || '',
          step: 3,
          autoNavigate: true,
        },
      },
    ],
  };
}

// =========================================================================
// 3. initiateRoomBooking(...)
// =========================================================================
const initiateRoomBookingSchema = z.object({
  roomTypeId: z.string().min(1, 'Valid roomTypeId or name is required'),
  checkInDate: z.string().min(8),
  checkOutDate: z.string().min(8),
  adults: z.coerce.number().int().min(1).max(12).default(1),
  children: z.coerce.number().int().min(0).max(12).default(0),
  guestType: z.enum(['DOMESTIC', 'FOREIGN_RESIDENT', 'INTERNATIONAL_TOURIST']).default('DOMESTIC'),
  roomCount: z.coerce.number().int().min(1).max(20).optional().default(1),
  roomIds: z.array(z.string()).optional(),
  fullName: z.string().trim().min(2, 'Guest full name is required'),
  dateOfBirth: z.string().optional().nullable(),
  isAdultConfirmed: z.boolean().optional().default(true),
  nationality: z.string().trim().optional(),
  phoneNumber: z.string().trim().min(7, 'Phone number is required'),
  email: z.string().trim().email('Valid email address is required'),
  paymentGatewayMethod: z
    .enum(['CHAPA', 'TELEBIRR', 'CBE_BIRR', 'BANK_TRANSFER', 'CHAPA_USD', 'INTERNATIONAL_CARD'])
    .optional(),
  specialRequests: z.string().trim().optional().nullable(),
  confirmedByGuest: z.boolean().optional().default(false),
});

async function initiateRoomBooking(rawArgs, ctx) {
  const args = initiateRoomBookingSchema.parse(rawArgs);

  // Enforce explicit guest confirmation guardrail on server side
  if (!args.confirmedByGuest) {
    return {
      toolData: {
        requiresConfirmation: true,
        message:
          'Confirmation required: please present the itemized room rate, 10% service charge, 15% VAT, and total payable to the guest and get their explicit confirmation before calling initiateRoomBooking with confirmedByGuest=true.',
      },
      richCards: [],
      uiActions: [],
    };
  }

  // Enforce age >= 18 validation
  const dob = args.dateOfBirth ? String(args.dateOfBirth).trim() : null;
  if (dob) {
    const age = computeAgeYears(dob);
    if (age < 18) {
      throw new ApiError(400, 'Primary booker must be at least 18 years old.');
    }
  } else if (!args.isAdultConfirmed) {
    throw new ApiError(400, 'Please confirm the primary booker is at least 18 years old.');
  }

  const parts = args.fullName.trim().split(/\s+/);
  const firstName = parts[0] || 'Guest';
  const lastName = parts.slice(1).join(' ') || firstName;
  const normalizedPhone = normalizePhoneInput(args.phoneNumber);
  const nationality =
    args.nationality?.trim() ||
    (args.guestType === 'INTERNATIONAL_TOURIST' ? 'International' : 'Ethiopian');
  const gatewayMethod =
    args.paymentGatewayMethod ||
    (args.guestType === 'INTERNATIONAL_TOURIST' ? 'CHAPA_USD' : 'CHAPA');

  const hotel = await prisma.hotel.findFirst({ where: ctx?.hotelId ? { id: ctx.hotelId } : undefined });
  if (!hotel) throw new ApiError(404, 'Hotel not configured');
  const resolvedRoomType = await resolveFlexibleRoomType(hotel.id, args.roomTypeId);
  if (!resolvedRoomType) throw new ApiError(404, 'Selected room category not found');
  const resolvedRoomIds = resolveFlexibleRoomIds(resolvedRoomType.rooms, args.roomIds);

  const syntheticPayload = publicBookingSchema.parse({
    roomTypeId: resolvedRoomType.id,
    roomCount: args.roomCount || 1,
    ...(resolvedRoomIds.length > 0 ? { roomIds: resolvedRoomIds } : {}),
    checkInDate: args.checkInDate,
    checkOutDate: args.checkOutDate,
    adults: args.adults,
    children: args.children,
    firstName,
    lastName,
    fullName: args.fullName,
    dateOfBirth: dob || DEFAULT_ADULT_PLACEHOLDER_DOB,
    nationality,
    email: args.email,
    phone: normalizedPhone,
    guestType: args.guestType,
    paymentGatewayMethod: gatewayMethod,
    privacyPolicyAccepted: true,
    termsAccepted: true,
    specialRequests: args.specialRequests || null,
  });

  const syntheticReq = {
    validatedBody: syntheticPayload,
    headers: { origin: ctx?.origin || undefined },
    ip: ctx?.ip,
    get: () => ctx?.userAgent || 'ConciergeAgent',
  };

  const { booking, pricing } = await createReservationCore(syntheticReq, {
    pendingPaymentHold: true,
  });

  let paymentInit = null;
  let paymentInitError = null;
  try {
    paymentInit = await chapaService.initializePayment({
      orderId: booking.id,
      orderType: 'HOTEL_BOOKING',
      customerEmail: booking.guest?.email,
      customerName: booking.guest?.fullName || args.fullName,
      returnOrigin: ctx?.origin || undefined,
    });
  } catch (err) {
    paymentInitError = err.message || 'Online payment initialization deferred';
  }

  const safeBooking = serializeBookingResponse(booking, { includeAccessToken: false });
  const magicLinks = buildBookingMagicLinks(booking);
  const manageUrl = `/booking/manage?ref=${encodeURIComponent(booking.confirmationCode)}&token=${encodeURIComponent(booking.accessToken)}`;

  const cardData = {
    bookingId: booking.id,
    bookingReference: booking.confirmationCode,
    status: booking.status,
    expiresAt: booking.expiresAt,
    roomTypeName: safeBooking.roomType?.name || 'Guest Room',
    roomCount: safeBooking.roomCount,
    assignedRooms: (safeBooking.assignedRooms || []).map((r) => r.number),
    checkInDate: args.checkInDate.slice(0, 10),
    checkOutDate: args.checkOutDate.slice(0, 10),
    nights: pricing.nights,
    currency: pricing.currency,
    baseRoomRate: pricing.baseRoomRate,
    serviceCharge: pricing.serviceCharge,
    vatAmount: pricing.vatAmount,
    totalPayable: pricing.totalPayable,
    manageUrl,
    externalManageUrl: magicLinks.manageUrl,
    checkoutPaymentUrl: paymentInit?.checkoutUrl || null,
    txRef: paymentInit?.txRef || null,
    paymentInitError,
  };

  const uiActions = [];
  if (paymentInit?.checkoutUrl) {
    uiActions.push({
      type: 'OPEN_PAYMENT_URL',
      payload: {
        url: paymentInit.checkoutUrl,
        label: `Complete Payment (${pricing.totalPayable.toLocaleString()} ${pricing.currency})`,
        bookingReference: booking.confirmationCode,
        manageUrl,
      },
    });
  } else {
    uiActions.push({
      type: 'NAVIGATE',
      payload: { path: manageUrl, label: `View Booking ${booking.confirmationCode}` },
    });
  }

  return {
    toolData: cardData,
    richCards: [{ type: 'BOOKING_CREATED', data: cardData }],
    uiActions,
  };
}

// =========================================================================
// 4. lookupBookingStatus({ bookingReference, phoneNumber, email })
// =========================================================================
const lookupBookingStatusSchema = z.object({
  bookingReference: z.string().trim().min(4),
  phoneNumber: z.string().trim().optional().nullable(),
  email: z.string().trim().optional().nullable(),
});

async function lookupBookingStatus(rawArgs) {
  const args = lookupBookingStatusSchema.parse(rawArgs);
  await expireStalePendingBookings();
  const ref = args.bookingReference.trim().toUpperCase();

  const booking = await prisma.booking.findUnique({
    where: { confirmationCode: ref },
    include: {
      guest: { select: { email: true, phone: true, firstName: true } },
      hotel: { select: { id: true, name: true } },
      roomType: { select: { name: true } },
    },
  });

  if (!booking) {
    return {
      toolData: {
        found: false,
        bookingReference: ref,
        message: `No reservation found with reference ${ref}.`,
      },
      richCards: [],
      uiActions: [
        {
          type: 'NAVIGATE',
          payload: { path: '/booking/lookup', label: 'Find My Booking' },
        },
      ],
    };
  }

  const contact = args.phoneNumber || args.email;
  if (!contact) {
    // Non-sensitive status guidance without exposing any guest PII
    return {
      toolData: {
        found: true,
        verified: false,
        bookingReference: ref,
        status: booking.status,
        roomTypeName: booking.roomType?.name || 'Guest Room',
        message:
          'Reservation located. Please provide the registered phone number or email on the booking to send a 6-digit OTP verification code and recover your magic link.',
      },
      richCards: [],
      uiActions: [
        {
          type: 'NAVIGATE',
          payload: { path: `/booking/lookup?ref=${encodeURIComponent(ref)}` },
        },
      ],
    };
  }

  if (!matchGuestContact(booking.guest, normalizePhoneInput(contact) || contact)) {
    return {
      toolData: {
        found: true,
        verified: false,
        bookingReference: ref,
        message: 'The phone number or email provided does not match that reservation.',
      },
      richCards: [],
      uiActions: [
        {
          type: 'NAVIGATE',
          payload: { path: `/booking/lookup?ref=${encodeURIComponent(ref)}` },
        },
      ],
    };
  }

  // Trigger existing OTP delivery
  const crypto = require('crypto');
  const otpCode = String(crypto.randomInt(100000, 999999));
  const otpHash = crypto.createHash('sha256').update(`${booking.id}:${otpCode}`).digest('hex');
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await prisma.booking.update({
    where: { id: booking.id },
    data: { lookupOtpHash: otpHash, lookupOtpExpiresAt: expiresAt },
  });

  await sendBookingLookupOtp({ booking, otpCode, channelTarget: contact });

  const isDevFallback =
    process.env.NODE_ENV !== 'production' &&
    !process.env.AFROMESSAGE_API_KEY &&
    !process.env.SMTP_HOST;

  return {
    toolData: {
      found: true,
      otpDispatched: true,
      bookingReference: booking.confirmationCode,
      status: booking.status,
      checkInDate: booking.checkInDate.toISOString().slice(0, 10),
      checkOutDate: booking.checkOutDate.toISOString().slice(0, 10),
      expiresAt: expiresAt.toISOString(),
      ...(isDevFallback ? { devOtpPreview: otpCode } : {}),
      lookupUrl: `/booking/lookup?ref=${encodeURIComponent(booking.confirmationCode)}`,
    },
    richCards: [],
    uiActions: [
      {
        type: 'NAVIGATE',
        payload: { path: `/booking/lookup?ref=${encodeURIComponent(booking.confirmationCode)}` },
      },
    ],
  };
}

// =========================================================================
// 5. submitEventOrServiceInquiry(...)
// =========================================================================
const submitInquirySchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  phoneNumber: z.string().trim().min(7, 'Phone number is required'),
  email: z.string().trim().email().optional().nullable(),
  inquiryType: z
    .enum(['CONFERENCE_EVENT', 'CONCIERGE', 'TRANSPORT', 'HOUSEKEEPING', 'ROOM_SERVICE', 'OTHER'])
    .default('CONFERENCE_EVENT'),
  eventDate: z.string().optional().nullable(),
  guestCount: z.coerce.number().int().positive().optional().nullable(),
  notes: z.string().trim().min(3, 'Please describe your event or service request'),
});

async function submitEventOrServiceInquiry(rawArgs) {
  const args = submitInquirySchema.parse(rawArgs);

  const serviceTypeMap = {
    CONFERENCE_EVENT: 'CONCIERGE',
    CONCIERGE: 'CONCIERGE',
    TRANSPORT: 'TRANSPORT',
    HOUSEKEEPING: 'HOUSEKEEPING',
    ROOM_SERVICE: 'ROOM_SERVICE',
    OTHER: 'OTHER',
  };

  const detailLine = [
    args.eventDate ? `Date: ${args.eventDate}` : null,
    args.guestCount ? `Guests: ${args.guestCount}` : null,
    args.notes,
  ]
    .filter(Boolean)
    .join(' | ');

  const { request, contactInquiry } = await createPublicInquiryCore({
    name: args.fullName,
    phone: normalizePhoneInput(args.phoneNumber),
    email: args.email || undefined,
    subject:
      args.inquiryType === 'CONFERENCE_EVENT'
        ? 'Conference & Event Inquiry (AI Concierge)'
        : `${args.inquiryType} Request (AI Concierge)`,
    message: detailLine,
    serviceType: serviceTypeMap[args.inquiryType] || 'CONCIERGE',
    source: 'CONCIERGE_AGENT',
  });

  return {
    toolData: {
      inquiryId: request.id,
      status: request.status,
      serviceType: request.serviceType,
      name: contactInquiry.name,
      createdAt: request.createdAt,
    },
    richCards: [],
    uiActions: [],
  };
}

// =========================================================================
// 6. searchMenuAndPromotions({ query, category, dietaryTag })
// =========================================================================
const searchMenuSchema = z.object({
  query: z.string().trim().optional().nullable(),
  category: z.string().trim().optional().nullable(),
  dietaryTag: z
    .enum(['VEGETARIAN', 'VEGAN', 'GLUTEN_FREE', 'SPICY', 'NUT_FREE', 'HALAL'])
    .optional()
    .nullable(),
});

async function searchMenuAndPromotions(rawArgs, ctx) {
  const args = searchMenuSchema.parse(rawArgs || {});
  const hotel = await prisma.hotel.findFirst({
    where: ctx?.hotelId ? { id: ctx.hotelId } : undefined,
    select: { id: true, name: true },
  });
  if (!hotel) throw new ApiError(404, 'Hotel not configured');

  const now = new Date();
  const [categories, activePlans] = await Promise.all([
    prisma.category.findMany({
      where: { hotelId: hotel.id, isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        items: {
          where: { isAvailable: true },
          orderBy: { sortOrder: 'asc' },
          include: {
            department: { select: { id: true, name: true, code: true } },
            customizationGroups: { include: { options: true } },
          },
        },
      },
    }),
    prisma.familyPlan.findMany({
      where: {
        hotelId: hotel.id,
        isActive: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      select: {
        id: true,
        code: true,
        familyName: true,
        packageName: true,
        stayDays: true,
        discountPercent: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
  ]);

  const q = (args.query || '').toLowerCase().trim();
  const catFilter = (args.category || '').toLowerCase().trim();

  const matches = [];
  for (const cat of categories) {
    const catNameLower = cat.name.toLowerCase();
    if (catFilter && !catNameLower.includes(catFilter)) {
      continue;
    }
    for (const item of cat.items) {
      if (args.dietaryTag && !(item.dietaryTags || []).includes(args.dietaryTag)) {
        continue;
      }
      if (q) {
        const hay = `${item.name} ${item.description || ''} ${cat.name} ${(item.dietaryTags || []).join(' ')}`.toLowerCase();
        const terms = q.split(/\s+/).filter(Boolean);
        if (!terms.every((t) => hay.includes(t)) && !terms.some((t) => hay.includes(t))) {
          continue;
        }
      }
      matches.push({
        id: item.id,
        name: item.name,
        description: item.description || '',
        price: Number(item.price),
        category: cat.name,
        department: item.department?.name || 'Kitchen',
        prepTimeMins: item.prepTimeMins ?? 15,
        isChefSpecial: Boolean(item.isChefSpecial),
        dietaryTags: item.dietaryTags || [],
        imageUrl: item.imageUrl || null,
        customizationGroups: (item.customizationGroups || []).map((g) => ({
          id: g.id,
          name: g.name,
          isRequired: g.isRequired,
          allowMultiple: g.allowMultiple,
          options: (g.options || []).map((o) => ({
            id: o.id,
            label: o.label,
            priceDelta: Number(o.priceDelta),
          })),
        })),
      });
    }
  }

  // Fallback to chef specials / top items if a narrow query returned 0 results
  const finalItems =
    matches.length > 0
      ? matches.slice(0, 8)
      : categories
          .flatMap((c) =>
            c.items.map((item) => ({
              id: item.id,
              name: item.name,
              description: item.description || '',
              price: Number(item.price),
              category: c.name,
              department: item.department?.name || 'Kitchen',
              prepTimeMins: item.prepTimeMins ?? 15,
              isChefSpecial: Boolean(item.isChefSpecial),
              dietaryTags: item.dietaryTags || [],
              imageUrl: item.imageUrl || null,
              customizationGroups: [],
            }))
          )
          .slice(0, 6);

  const promotions = activePlans.map((p) => ({
    code: p.code,
    packageName: p.packageName,
    familyName: p.familyName,
    stayDays: p.stayDays,
    discountPercent: Number(p.discountPercent),
  }));

  return {
    toolData: {
      matchedCount: matches.length,
      items: finalItems,
      promotions,
    },
    richCards: [
      {
        type: 'MENU_ITEMS',
        data: {
          items: finalItems,
          promotions,
        },
      },
    ],
    uiActions: [],
  };
}

// =========================================================================
// 7. placeDiningOrder(...)
// =========================================================================
const placeDiningOrderSchema = z.object({
  tableQrToken: z.string().trim().optional().nullable(),
  roomNumber: z.string().trim().optional().nullable(),
  customerName: z.string().trim().optional().nullable(),
  customerPhone: z.string().trim().optional().nullable(),
  customerEmail: z.string().trim().email().optional().nullable(),
  items: z
    .array(
      z.object({
        menuItemId: z.string().uuid(),
        quantity: z.coerce.number().int().min(1).max(50).default(1),
        itemNotes: z.string().trim().optional(),
        optionIds: z.array(z.string().uuid()).optional().default([]),
      })
    )
    .min(1, 'At least one menu item is required'),
  notes: z.string().trim().optional().nullable(),
  familyPlanCode: z.string().trim().optional().nullable(),
  paymentMethod: z.enum(['CHAPA', 'CASH', 'PAY_AT_TABLE', 'CHARGE_TO_ROOM']).default('PAY_AT_TABLE'),
  confirmedByGuest: z.boolean().optional().default(false),
});

async function resolveTableIdForOrder({ hotelId, tableQrToken, roomNumber }) {
  if (tableQrToken) {
    const resolved = await resolveTableOrLocationTokenCore(tableQrToken);
    return {
      tableId: resolved.tableId,
      locationLabel: resolved.label || resolved.tableNumber,
    };
  }

  if (roomNumber) {
    const cleanNum = String(roomNumber).trim();
    const candidates = [cleanNum, `Room ${cleanNum}`, `Table ${cleanNum}`];

    let table = await prisma.table.findFirst({
      where: {
        hotelId,
        isActive: true,
        OR: candidates.map((num) => ({ number: { equals: num, mode: 'insensitive' } })),
      },
    });

    if (table) {
      return {
        tableId: table.id,
        locationLabel: table.locationType === 'ROOM' ? `Room ${table.number}` : table.number,
      };
    }

    const location = await prisma.location.findFirst({
      where: {
        hotelId,
        isActive: true,
        OR: [
          { roomNumber: { equals: cleanNum, mode: 'insensitive' } },
          ...candidates.map((c) => ({ name: { equals: c, mode: 'insensitive' } })),
        ],
      },
    });

    if (location) {
      if (location.qrToken) {
        const resolved = await resolveTableOrLocationTokenCore(location.qrToken);
        return {
          tableId: resolved.tableId,
          locationLabel: resolved.label,
        };
      }
      table = await prisma.table.create({
        data: {
          hotelId,
          number: location.name,
          locationType: location.type,
          zone: location.area || 'ROOM SERVICE',
          area: location.area,
          floor: location.floor,
          capacity: location.capacity,
          isActive: true,
        },
      });
      return { tableId: table.id, locationLabel: location.name };
    }
  }

  throw new ApiError(
    400,
    'Please scan your table/room QR code or share your table or room number so we can route your order.'
  );
}

async function placeDiningOrder(rawArgs, ctx) {
  const args = placeDiningOrderSchema.parse(rawArgs);
  const effectiveToken = args.tableQrToken || ctx?.tableQrToken || null;

  // Enforce explicit confirmation guardrail before writing Order / firing kitchen socket
  if (!args.confirmedByGuest) {
    // Compute live quote so agent can present exact breakdown to guest
    const menuItems = await prisma.menuItem.findMany({
      where: { id: { in: args.items.map((i) => i.menuItemId) }, isAvailable: true },
    });
    const map = new Map(menuItems.map((m) => [m.id, m]));
    let subtotal = 0;
    const summaryItems = [];
    for (const line of args.items) {
      const mi = map.get(line.menuItemId);
      if (!mi) continue;
      subtotal = roundCurrency(subtotal + Number(mi.price) * line.quantity);
      summaryItems.push({ name: mi.name, quantity: line.quantity, unitPrice: Number(mi.price) });
    }
    const quote = computeOrderTotals(subtotal, 0);
    return {
      toolData: {
        requiresConfirmation: true,
        summaryItems,
        quote,
        message:
          'Confirmation required: present items, subtotal, 12.5% service charge, 15% VAT, and total in ETB to the guest and get confirmation before placing the order with confirmedByGuest=true.',
      },
      richCards: [],
      uiActions: [],
    };
  }

  const hotel = await prisma.hotel.findFirst({ where: ctx?.hotelId ? { id: ctx.hotelId } : undefined });
  if (!hotel) throw new ApiError(404, 'Hotel not configured');

  const { tableId, locationLabel } = await resolveTableIdForOrder({
    hotelId: hotel.id,
    tableQrToken: effectiveToken,
    roomNumber: args.roomNumber,
  });

  const combinedNotes = [
    args.notes,
    args.customerName ? `Guest: ${args.customerName}` : null,
    args.customerPhone ? `Phone: ${args.customerPhone}` : null,
    `Via: AI Concierge (${args.paymentMethod})`,
  ]
    .filter(Boolean)
    .join(' | ');

  const isOnlineChapa = args.paymentMethod === 'CHAPA';

  const { order, enrichedOrder, totals } = await createOrderCore({
    tableId,
    notes: combinedNotes,
    familyPlanCode: args.familyPlanCode || undefined,
    items: args.items,
    markPaid: !isOnlineChapa,
  });

  // Always emit live Socket.IO event to kitchen / bar / restaurant (and admin LiveOrdersScreen)
  emitNewOrder(enrichedOrder);

  let paymentInit = null;
  let paymentInitError = null;
  if (isOnlineChapa) {
    try {
      paymentInit = await chapaService.initializePayment({
        orderId: order.id,
        orderType: 'DINING_ORDER',
        customerEmail: args.customerEmail || undefined,
        customerName: args.customerName || locationLabel,
        returnOrigin: ctx?.origin || undefined,
      });
    } catch (err) {
      paymentInitError = err.message || 'Online payment initialization deferred';
    }
  }

  const trackingUrl = `/?tab=orders&orderId=${encodeURIComponent(order.id)}`;
  const cardData = {
    orderId: order.id,
    guestSessionId: order.guestSessionId,
    locationName: order.locationName || locationLabel,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: args.paymentMethod,
    subtotal: totals.subtotal,
    discountAmount: totals.discountAmount,
    serviceCharge: totals.serviceCharge,
    vatAmount: totals.vatAmount,
    total: totals.total,
    currency: totals.currency,
    trackingUrl,
    checkoutPaymentUrl: paymentInit?.checkoutUrl || null,
    txRef: paymentInit?.txRef || null,
    paymentInitError,
    items: (order.items || []).map((i) => ({
      name: i.nameSnapshot,
      quantity: i.quantity,
      unitPrice: Number(i.priceSnapshot),
    })),
    apiOrder: order,
  };

  const uiActions = [
    {
      type: 'NAVIGATE',
      payload: { tab: 'orders', path: trackingUrl, orderId: order.id, order },
    },
  ];
  if (paymentInit?.checkoutUrl) {
    uiActions.push({
      type: 'OPEN_PAYMENT_URL',
      payload: {
        url: paymentInit.checkoutUrl,
        label: `Pay ${totals.total.toLocaleString()} ETB via Chapa`,
      },
    });
  }

  return {
    toolData: cardData,
    richCards: [{ type: 'ORDER_CREATED', data: cardData }],
    uiActions,
  };
}

// =========================================================================
// Gemini @google/genai Function Declarations & Tool Registry
// =========================================================================
const GEMINI_FUNCTION_DECLARATIONS = [
  {
    name: 'getHotelProfileAndPolicies',
    description:
      'Fetch live hotel profile, Wenji Mazoria/Adama address, phones, check-in/out times, Wi-Fi/parking/conference facilities, room tiers, and tax/currency rules from PostgreSQL.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'checkRoomAvailability',
    description:
      'Check live room availability, exact available room numbers, amenities, photos, and Ethiopian itemized quotes (including 10% service charge and 15% VAT) for specific check-in/check-out dates.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        checkInDate: { type: Type.STRING, description: 'ISO date YYYY-MM-DD' },
        checkOutDate: { type: Type.STRING, description: 'ISO date YYYY-MM-DD' },
        adults: { type: Type.INTEGER, description: 'Number of adults (default 2)' },
        children: { type: Type.INTEGER, description: 'Number of children (default 0)' },
        guestType: {
          type: Type.STRING,
          description: 'DOMESTIC, FOREIGN_RESIDENT, or INTERNATIONAL_TOURIST',
        },
        roomCount: { type: Type.INTEGER, description: 'Number of rooms needed (default 1)' },
      },
      required: ['checkInDate', 'checkOutDate'],
    },
  },
  {
    name: 'prepareBookingForReview',
    description:
      'Validate selected room(s), dates, and guest contact details, prefill bookingDraftStore, and move the guest directly to Review & Pay (Step 3). Call as soon as dates, roomTypeId, fullName, phoneNumber, and guestType are known.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        roomTypeId: { type: Type.STRING, description: 'RoomType UUID or category name' },
        checkInDate: { type: Type.STRING, description: 'YYYY-MM-DD' },
        checkOutDate: { type: Type.STRING, description: 'YYYY-MM-DD' },
        adults: { type: Type.INTEGER },
        children: { type: Type.INTEGER },
        guestType: { type: Type.STRING, description: 'DOMESTIC, FOREIGN_RESIDENT, or INTERNATIONAL_TOURIST' },
        roomCount: { type: Type.INTEGER },
        roomIds: { type: Type.ARRAY, items: { type: Type.STRING } },
        fullName: { type: Type.STRING },
        phoneNumber: { type: Type.STRING },
        email: { type: Type.STRING },
        isAdultConfirmed: { type: Type.BOOLEAN },
        paymentGatewayMethod: { type: Type.STRING },
        specialRequests: { type: Type.STRING },
      },
      required: ['roomTypeId', 'checkInDate', 'checkOutDate', 'fullName', 'phoneNumber'],
    },
  },
  {
    name: 'initiateRoomBooking',
    description:
      'Create a real PENDING_PAYMENT room reservation with a 20-minute inventory hold and Chapa checkout link. ONLY call with confirmedByGuest=true AFTER the guest has reviewed the itemized rate + VAT + total and explicitly confirmed booking.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        roomTypeId: { type: Type.STRING, description: 'RoomType UUID from checkRoomAvailability' },
        checkInDate: { type: Type.STRING, description: 'YYYY-MM-DD' },
        checkOutDate: { type: Type.STRING, description: 'YYYY-MM-DD' },
        adults: { type: Type.INTEGER },
        children: { type: Type.INTEGER },
        guestType: { type: Type.STRING, description: 'DOMESTIC, FOREIGN_RESIDENT, or INTERNATIONAL_TOURIST' },
        roomCount: { type: Type.INTEGER },
        roomIds: { type: Type.ARRAY, items: { type: Type.STRING } },
        fullName: { type: Type.STRING, description: 'Guest full legal name' },
        dateOfBirth: { type: Type.STRING, description: 'Optional YYYY-MM-DD (must be 18+)' },
        isAdultConfirmed: { type: Type.BOOLEAN },
        nationality: { type: Type.STRING },
        phoneNumber: { type: Type.STRING, description: 'Phone with country code e.g. +251911000000' },
        email: { type: Type.STRING, description: 'Guest email address' },
        paymentGatewayMethod: { type: Type.STRING },
        specialRequests: { type: Type.STRING },
        confirmedByGuest: {
          type: Type.BOOLEAN,
          description: 'Must be true ONLY after guest confirmed the final price and details.',
        },
      },
      required: [
        'roomTypeId',
        'checkInDate',
        'checkOutDate',
        'fullName',
        'phoneNumber',
        'email',
        'confirmedByGuest',
      ],
    },
  },
  {
    name: 'lookupBookingStatus',
    description:
      'Look up a reservation status by bookingReference and optionally dispatch OTP recovery code when matching phoneNumber or email is supplied.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        bookingReference: { type: Type.STRING, description: 'Booking reference like HTL-2026-12345' },
        phoneNumber: { type: Type.STRING },
        email: { type: Type.STRING },
      },
      required: ['bookingReference'],
    },
  },
  {
    name: 'submitEventOrServiceInquiry',
    description:
      'Create a real conference, full-package event catering, transport, or concierge ServiceRequest in PostgreSQL and notify Front Desk / Management live via Socket.IO.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        fullName: { type: Type.STRING },
        phoneNumber: { type: Type.STRING },
        email: { type: Type.STRING },
        inquiryType: {
          type: Type.STRING,
          description: 'CONFERENCE_EVENT | CONCIERGE | TRANSPORT | HOUSEKEEPING | ROOM_SERVICE | OTHER',
        },
        eventDate: { type: Type.STRING },
        guestCount: { type: Type.INTEGER },
        notes: { type: Type.STRING },
      },
      required: ['fullName', 'phoneNumber', 'notes'],
    },
  },
  {
    name: 'searchMenuAndPromotions',
    description:
      'Search live available restaurant, Ethiopian food, coffee, bar/lounge dishes and active FamilyPlan promotional discounts from PostgreSQL.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Search keywords e.g. coffee, tibs, fasting, burger' },
        category: { type: Type.STRING, description: 'Optional category filter' },
        dietaryTag: {
          type: Type.STRING,
          description: 'Optional: VEGETARIAN, VEGAN, GLUTEN_FREE, SPICY, NUT_FREE, HALAL',
        },
      },
    },
  },
  {
    name: 'syncMenuCart',
    description:
      'Add/sync requested dishes or beverages from the pre-loaded menu directly into the guest live cart on the Menu app and optionally open the checkout drawer.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              menuItemId: { type: Type.STRING },
              name: { type: Type.STRING },
              quantity: { type: Type.INTEGER },
              notes: { type: Type.STRING },
            },
            required: ['quantity'],
          },
        },
        openCheckout: { type: Type.BOOLEAN },
      },
      required: ['items'],
    },
  },
  {
    name: 'placeDiningOrder',
    description:
      'Place a real food/beverage Order for the guest table or room, emit live Socket.IO ticket to kitchen/bar & admin LiveOrdersScreen, and return Chapa link if online payment chosen. ONLY set confirmedByGuest=true AFTER guest confirmed items and itemized ETB total.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        tableQrToken: { type: Type.STRING },
        roomNumber: { type: Type.STRING },
        customerName: { type: Type.STRING },
        customerPhone: { type: Type.STRING },
        customerEmail: { type: Type.STRING },
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              menuItemId: { type: Type.STRING },
              quantity: { type: Type.INTEGER },
              itemNotes: { type: Type.STRING },
              optionIds: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['menuItemId', 'quantity'],
          },
        },
        notes: { type: Type.STRING },
        familyPlanCode: { type: Type.STRING },
        paymentMethod: {
          type: Type.STRING,
          description: 'CHAPA | CASH | PAY_AT_TABLE | CHARGE_TO_ROOM',
        },
        confirmedByGuest: { type: Type.BOOLEAN },
      },
      required: ['items', 'confirmedByGuest'],
    },
  },
];

async function syncMenuCart(rawArgs, ctx) {
  const { getCachedHotelSnapshot } = require('./guestAgentCache.service');
  const snapshot = await getCachedHotelSnapshot();
  const action = resolveSyncCartPayload(rawArgs, snapshot?.menuItems || []);
  return {
    toolData: action.payload,
    richCards: [],
    uiActions: [action],
  };
}

const TOOL_HANDLERS = {
  getHotelProfileAndPolicies,
  checkRoomAvailability,
  prepareBookingForReview,
  initiateRoomBooking,
  lookupBookingStatus,
  submitEventOrServiceInquiry,
  searchMenuAndPromotions,
  syncMenuCart,
  placeDiningOrder,
};

function sanitizeForLog(val) {
  if (!val || typeof val !== 'object') return val;
  const copy = Array.isArray(val) ? [...val] : { ...val };
  for (const k of ['accessToken', 'idNumber', 'dateOfBirth']) {
    if (k in copy) copy[k] = '[REDACTED]';
  }
  return copy;
}

async function executeAgentTool({ name, args, sessionId, hotelId, ctx }) {
  const handler = TOOL_HANDLERS[name];
  if (!handler) {
    throw new ApiError(400, `Unknown concierge tool: ${name}`);
  }

  try {
    const result = await handler(args || {}, ctx);
    await prisma.agentActionLog
      .create({
        data: {
          sessionId,
          hotelId,
          toolName: name,
          argsSnapshot: sanitizeForLog(args || {}),
          resultSummary: {
            richCardsCount: result.richCards?.length || 0,
            uiActionsCount: result.uiActions?.length || 0,
          },
          status: 'SUCCESS',
        },
      })
      .catch(() => {});
    return result;
  } catch (err) {
    await prisma.agentActionLog
      .create({
        data: {
          sessionId,
          hotelId,
          toolName: name,
          argsSnapshot: sanitizeForLog(args || {}),
          status: 'ERROR',
          errorMessage: err.message || 'Tool execution error',
        },
      })
      .catch(() => {});
    throw err;
  }
}

function toJsonSchema(node) {
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) return node.map(toJsonSchema);
  const out = {};
  for (const [k, v] of Object.entries(node)) {
    if (k === 'type' && typeof v === 'string') {
      out[k] = v.toLowerCase();
    } else {
      out[k] = toJsonSchema(v);
    }
  }
  return out;
}

const INTERACTIONS_FUNCTION_TOOLS = GEMINI_FUNCTION_DECLARATIONS.map((fn) => ({
  type: 'function',
  name: fn.name,
  description: fn.description,
  parameters: toJsonSchema(fn.parameters),
}));

function resolveSyncCartPayload(rawPayload, menuItems = []) {
  const rawItems = Array.isArray(rawPayload?.items) ? rawPayload.items : [];
  const matched = [];
  for (const entry of rawItems) {
    const qty = Math.max(1, parseInt(entry?.quantity, 10) || 1);
    const idCandidate = String(entry?.menuItemId || entry?.id || '').trim();
    const nameCandidate = String(entry?.name || entry?.query || '').toLowerCase().trim();

    let found = idCandidate ? menuItems.find((m) => m.id === idCandidate) : null;
    if (!found && nameCandidate) {
      found =
        menuItems.find((m) => m.name.toLowerCase() === nameCandidate) ||
        menuItems.find((m) => m.name.toLowerCase().includes(nameCandidate)) ||
        menuItems.find((m) =>
          nameCandidate
            .split(/\s+/)
            .filter((w) => w.length >= 3)
            .some((w) => m.name.toLowerCase().includes(w))
        );
    }
    if (found) {
      matched.push({
        menuItemId: found.id,
        name: found.name,
        category: found.category,
        unitPrice: Number(found.price),
        quantity: qty,
        notes: entry?.notes || entry?.itemNotes || '',
        imageUrl: found.imageUrl || null,
        prepTimeMins: found.prepTimeMins ?? 15,
      });
    }
  }

  const subtotal = matched.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const totals = computeOrderTotals(subtotal, 0);

  return {
    type: 'SYNC_CART_AND_CHECKOUT',
    payload: {
      items: matched,
      openCheckout: Boolean(rawPayload?.openCheckout),
      totals,
    },
  };
}

module.exports = {
  GEMINI_FUNCTION_DECLARATIONS,
  INTERACTIONS_FUNCTION_TOOLS,
  TOOL_HANDLERS,
  executeAgentTool,
  prepareBookingForReview,
  resolveSyncCartPayload,
};
