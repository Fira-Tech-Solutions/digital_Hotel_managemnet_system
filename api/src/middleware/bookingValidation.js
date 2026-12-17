const { z } = require('zod');
const ApiError = require('../utils/ApiError');

const PHONE_WITH_COUNTRY_CODE_REGEX = /^\+[1-9]\d{6,14}$/;
const ETHIOPIAN_TIN_REGEX = /^\d{10}$/;

const idTypeSchema = z
  .enum(['FAYDA_NATIONAL_ID', 'FAYDA_ID', 'KEBELE_ID', 'PASSPORT', 'RESIDENCE_PERMIT'])
  .transform((v) => (v === 'FAYDA_ID' ? 'FAYDA_NATIONAL_ID' : v));

function computeAgeYears(dateOfBirth, referenceDate = new Date()) {
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return -1;
  let age = referenceDate.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = referenceDate.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getUTCDate() < dob.getUTCDate())) {
    age--;
  }
  return age;
}

const publicQuoteSchema = z.object({
  roomTypeId: z.string().uuid('Please select a room type'),
  checkInDate: z.string().min(1, 'Check-in date is required'),
  checkOutDate: z.string().min(1, 'Check-out date is required'),
  roomCount: z.coerce.number().int().min(1).max(20).optional().default(1),
  roomIds: z.array(z.string().uuid()).max(20).optional(),
  guestType: z.enum(['DOMESTIC', 'FOREIGN_RESIDENT', 'INTERNATIONAL_TOURIST']).default('DOMESTIC'),
  isCorporate: z.boolean().optional().default(false),
  withholdingTaxApplicable: z.boolean().optional().default(false),
});

const publicBookingSchema = z
  .object({
    roomTypeId: z.string().uuid('Please select a room type'),
    roomCount: z.coerce.number().int().min(1).max(20).optional().default(1),
    roomIds: z.array(z.string().uuid()).max(20).optional(),
    checkInDate: z.string().min(1, 'Check-in date is required'),
    checkOutDate: z.string().min(1, 'Check-out date is required'),
    adults: z.coerce.number().int().min(1).max(12).default(1),
    children: z.coerce.number().int().min(0).max(12).default(0),

    // Primary Booker (separated from check-in occupying guests)
    firstName: z.string().trim().min(1, 'First name is required'),
    lastName: z.string().trim().min(1, 'Last name is required'),
    fullName: z.string().trim().optional(),
    dateOfBirth: z.string().min(1, 'Primary booker date of birth is required (must be 18+)'),
    nationality: z.string().trim().min(2, 'Nationality is required'),
    email: z.string().trim().email('Valid email address is required'),
    phone: z
      .string()
      .trim()
      .transform((v) => v.replace(/[\s-]/g, ''))
      .refine((v) => PHONE_WITH_COUNTRY_CODE_REGEX.test(v), {
        message: 'Phone number must include country code (e.g. +251911000000)',
      }),
    guestType: z.enum(['DOMESTIC', 'FOREIGN_RESIDENT', 'INTERNATIONAL_TOURIST']).default('DOMESTIC'),

    // Optional Corporate / B2B Invoicing
    isCorporate: z.boolean().optional().default(false),
    companyName: z.string().trim().optional().nullable(),
    companyTin: z.string().trim().optional().nullable(),
    vatRegistrationNumber: z.string().trim().optional().nullable(),
    withholdingTaxApplicable: z.boolean().optional().default(false),
    authorizationLetterUrl: z.string().trim().optional().nullable(),

    // Payment preference
    paymentGatewayMethod: z
      .enum(['CHAPA', 'TELEBIRR', 'CBE_BIRR', 'BANK_TRANSFER', 'CHAPA_USD', 'INTERNATIONAL_CARD', 'WIRE_TRANSFER'])
      .optional(),

    // Data Protection Proclamation No. 1321/2024 Explicit Consent
    privacyPolicyAccepted: z.literal(true, {
      errorMap: () => ({
        message: 'Explicit Privacy Policy consent is required under Proclamation No. 1321/2024',
      }),
    }),
    termsAccepted: z.literal(true, {
      errorMap: () => ({
        message: 'Explicit acceptance of Terms and Cancellation Policy is required',
      }),
    }),

    // Optional manual/pre-filled ID info (encrypted at rest; never stored in browser localStorage)
    idType: idTypeSchema.optional().nullable(),
    idNumber: z.string().trim().max(64).optional().nullable(),
    faydaSessionId: z.string().uuid().optional().nullable(),

    specialRequests: z.string().trim().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    const checkIn = new Date(data.checkInDate);
    const checkOut = new Date(data.checkOutDate);
    if (Number.isNaN(checkIn.getTime()) || Number.isNaN(checkOut.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['checkInDate'],
        message: 'Valid check-in and check-out dates are required',
      });
    } else if (checkOut <= checkIn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['checkOutDate'],
        message: 'Check-out date must be after check-in date',
      });
    }

    const age = computeAgeYears(data.dateOfBirth);
    if (age < 18) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dateOfBirth'],
        message: 'Primary booker must be at least 18 years old',
      });
    }

    if (Array.isArray(data.roomIds) && data.roomIds.length > 0) {
      const uniqueIds = new Set(data.roomIds);
      if (uniqueIds.size !== data.roomIds.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['roomIds'],
          message: 'Duplicate room numbers cannot be selected in the same booking',
        });
      }
      if (data.roomCount && data.roomIds.length !== data.roomCount) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['roomIds'],
          message: `Please select ${data.roomCount} room number${data.roomCount > 1 ? 's' : ''}`,
        });
      }
    }

    if (data.isCorporate) {
      if (!data.companyName || data.companyName.trim().length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['companyName'],
          message: 'Company name is required for Corporate / B2B bookings',
        });
      }
      if (!data.companyTin || !ETHIOPIAN_TIN_REGEX.test(data.companyTin.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['companyTin'],
          message: 'Corporate bookings require a valid 10-digit Ethiopian TIN',
        });
      }
      if (data.withholdingTaxApplicable && !data.authorizationLetterUrl) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['authorizationLetterUrl'],
          message: 'Corporate withholding tax (2%) requires an authorization letter URL or reference',
        });
      }
    }

    if (data.paymentGatewayMethod) {
      const etbMethods = ['CHAPA', 'TELEBIRR', 'CBE_BIRR', 'BANK_TRANSFER'];
      const usdMethods = ['CHAPA_USD', 'INTERNATIONAL_CARD', 'WIRE_TRANSFER'];
      if (data.guestType === 'INTERNATIONAL_TOURIST' && !usdMethods.includes(data.paymentGatewayMethod)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['paymentGatewayMethod'],
          message: 'International tourist bookings must settle in USD per NBE Directive FXD/01/2024',
        });
      }
      if (
        (data.guestType === 'DOMESTIC' || data.guestType === 'FOREIGN_RESIDENT') &&
        !etbMethods.includes(data.paymentGatewayMethod)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['paymentGatewayMethod'],
          message: 'Domestic & resident bookings must settle in ETB using local payment channels',
        });
      }
    }
  });

const accompanyingGuestSchema = z.object({
  fullName: z.string().trim().min(2, 'Accompanying guest full name is required'),
  nationality: z.string().trim().min(2, 'Accompanying guest nationality is required'),
  relationship: z.string().trim().optional().default('Companion'),
  age: z.coerce.number().int().min(0).max(120).optional().nullable(),
  idType: idTypeSchema.optional().nullable(),
  idNumber: z.string().trim().optional().nullable(),
});

const occupyingGuestCardSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name matching official ID is required'),
    nationality: z.string().trim().min(2, 'Nationality is required'),
    guestType: z.enum(['DOMESTIC', 'FOREIGN_RESIDENT', 'INTERNATIONAL_TOURIST']),
    phoneNumber: z
      .string()
      .trim()
      .transform((v) => v.replace(/[\s-]/g, ''))
      .refine((v) => PHONE_WITH_COUNTRY_CODE_REGEX.test(v), {
        message: 'Phone number with country code (e.g. +251...) is required',
      })
      .optional()
      .nullable(),
    email: z.string().trim().email().optional().nullable(),

    idType: idTypeSchema,
    idNumber: z.string().trim().min(3, 'Official ID / Passport number is required'),
    idIssueDate: z.string().optional().nullable(),
    idExpiryDate: z.string().min(1, 'ID / Passport expiry date is required'),

    visaType: z.string().trim().optional().nullable(),
    visaNumber: z.string().trim().optional().nullable(),
    entryDate: z.string().optional().nullable(),

    permanentAddress: z.string().trim().min(2, 'Permanent address is required'),
    comingFrom: z.string().trim().min(2, 'Origin / coming from location is required'),
    goingTo: z.string().trim().min(2, 'Next destination / going to location is required'),
    purposeOfVisit: z.enum(['BUSINESS', 'LEISURE', 'CONFERENCE', 'TRANSIT']),
    accompanyingGuests: z.array(accompanyingGuestSchema).optional().default([]),
  })
  .superRefine((guest, ctx) => {
    const expiry = new Date(guest.idExpiryDate);
    if (Number.isNaN(expiry.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['idExpiryDate'],
        message: 'Valid ID expiry date is required',
      });
    } else if (expiry < new Date()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['idExpiryDate'],
        message: 'Presented ID / Passport is expired and cannot be accepted at check-in',
      });
    }

    if (guest.idIssueDate) {
      const issue = new Date(guest.idIssueDate);
      if (!Number.isNaN(issue.getTime()) && !Number.isNaN(expiry.getTime()) && issue >= expiry) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['idIssueDate'],
          message: 'ID issue date must precede ID expiry date',
        });
      }
    }

    const requiresVisaAndEntry =
      guest.idType === 'PASSPORT' && guest.guestType === 'INTERNATIONAL_TOURIST';

    if (requiresVisaAndEntry) {
      if (!guest.visaType || !guest.visaType.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['visaType'],
          message: 'Visa type is required for foreign passport holders',
        });
      }
      if (!guest.visaNumber || !guest.visaNumber.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['visaNumber'],
          message: 'Visa number is required for foreign passport holders',
        });
      }
      if (!guest.entryDate || Number.isNaN(new Date(guest.entryDate).getTime())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['entryDate'],
          message: 'Ethiopia entry date is required for foreign passport holders',
        });
      }
    }

    if (guest.guestType === 'FOREIGN_RESIDENT' && guest.idType === 'KEBELE_ID') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['idType'],
        message: 'Foreign residents must register with Residence Permit or Passport',
      });
    }
  });

const checkInBookingSchema = z.object({
  roomId: z.string().uuid().optional().nullable(),
  primaryOccupant: occupyingGuestCardSchema,
  additionalOccupants: z.array(occupyingGuestCardSchema).optional().default([]),
  digitalSignature: z
    .string()
    .trim()
    .min(10, 'Electronic guest signature (Proclamation No. 1205/2020) is required for check-in'),
  checkInTimestamp: z.string().optional(),
  notes: z.string().trim().optional().nullable(),
});

const checkOutBookingSchema = z.object({
  paymentGatewayMethod: z
    .enum(['CHAPA', 'TELEBIRR', 'CBE_BIRR', 'BANK_TRANSFER', 'CHAPA_USD', 'INTERNATIONAL_CARD', 'WIRE_TRANSFER', 'CASH'])
    .optional(),
  paymentGatewayRef: z.string().trim().optional().nullable(),
  fsNumber: z
    .string()
    .trim()
    .min(3, 'Ethiopian fiscal receipt / FS cash register number is required at checkout'),
  markPaid: z.boolean().optional().default(true),
  notes: z.string().trim().optional().nullable(),
});

const rateOverrideSchema = z.object({
  nightlyRate: z.coerce.number().positive('Overridden nightly rate must be positive'),
  reason: z.string().trim().min(5, 'Audit reason is required for booking rate overrides'),
});

/**
 * Generic Express validation middleware factory for Zod schemas.
 */
function validateRequest(schema) {
  return (req, _res, next) => {
    try {
      req.validatedBody = schema.parse(req.body);
      next();
    } catch (err) {
      if (err instanceof z.ZodError) {
        const message = err.issues.map((i) => i.message).join('; ');
        return next(new ApiError(400, message, err.issues));
      }
      next(err);
    }
  };
}

module.exports = {
  PHONE_WITH_COUNTRY_CODE_REGEX,
  ETHIOPIAN_TIN_REGEX,
  computeAgeYears,
  publicQuoteSchema,
  publicBookingSchema,
  occupyingGuestCardSchema,
  checkInBookingSchema,
  checkOutBookingSchema,
  rateOverrideSchema,
  validateRequest,
};
