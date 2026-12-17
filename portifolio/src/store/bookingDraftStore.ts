import type { BookingGatewayMethod, GuestResidencyType } from '../lib/api';

export const BOOKING_DRAFT_STORAGE_KEY = 'hotel_booking_draft_v1';
export const BOOKING_DRAFT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface BookingDraftState {
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  selectedRoomTypeId: string | null;
  roomCount: number;
  selectedRoomIds: string[];
  selectedRatePlanId: string | null;
  guestType: GuestResidencyType;
  primaryBooker: {
    firstName: string;
    lastName: string;
    fullName: string;
    dateOfBirth: string;
    nationality: string;
    phoneNumber: string;
    email: string;
    isAdult: boolean;
    specialRequests: string;
    paymentGatewayMethod: BookingGatewayMethod;
  };
  corporateDetails: {
    isCorporate: boolean;
    companyName: string;
    companyTin: string;
    vatRegistrationNumber: string;
    withholdingTaxApplicable: boolean;
    authorizationLetterUrl: string;
  };
  consentAccepted: {
    privacyAccepted: boolean;
    termsAccepted: boolean;
  };
  currentCheckoutStep: number;
  lastUpdatedAt: number;
}

export function getDefaultDraftDates() {
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86400000);
  const toIsoDate = (d: Date) => d.toISOString().slice(0, 10);
  return { checkIn: toIsoDate(today), checkOut: toIsoDate(tomorrow) };
}

export function createEmptyBookingDraft(preselectedRoomTypeId?: string | null): BookingDraftState {
  const { checkIn, checkOut } = getDefaultDraftDates();
  return {
    checkInDate: checkIn,
    checkOutDate: checkOut,
    adults: 2,
    children: 0,
    selectedRoomTypeId: preselectedRoomTypeId || null,
    roomCount: 1,
    selectedRoomIds: [],
    selectedRatePlanId: 'STANDARD_FLEXIBLE',
    guestType: 'DOMESTIC',
    primaryBooker: {
      firstName: '',
      lastName: '',
      fullName: '',
      dateOfBirth: '1992-01-01',
      nationality: 'Ethiopian',
      phoneNumber: '+251',
      email: '',
      isAdult: true,
      specialRequests: '',
      paymentGatewayMethod: 'CHAPA',
    },
    corporateDetails: {
      isCorporate: false,
      companyName: '',
      companyTin: '',
      vatRegistrationNumber: '',
      withholdingTaxApplicable: false,
      authorizationLetterUrl: '',
    },
    consentAccepted: {
      privacyAccepted: false,
      termsAccepted: false,
    },
    currentCheckoutStep: 0,
    lastUpdatedAt: Date.now(),
  };
}

const FORBIDDEN_DRAFT_KEYS = [
  'cardNumber',
  'cvv',
  'cvc',
  'idNumber',
  'passportNumber',
  'visaNumber',
];

function stripSensitiveFields(obj: unknown): unknown {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(stripSensitiveFields);
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (FORBIDDEN_DRAFT_KEYS.includes(k)) continue;
    clean[k] = stripSensitiveFields(v);
  }
  return clean;
}

export function loadBookingDraft(preselectedRoomTypeId?: string | null): {
  draft: BookingDraftState;
  wasRestored: boolean;
} {
  const fallback = createEmptyBookingDraft(preselectedRoomTypeId);
  if (typeof window === 'undefined' || !window.localStorage) {
    return { draft: fallback, wasRestored: false };
  }

  try {
    const raw = window.localStorage.getItem(BOOKING_DRAFT_STORAGE_KEY);
    if (!raw) return { draft: fallback, wasRestored: false };

    const parsed = JSON.parse(raw) as Partial<BookingDraftState>;
    const updatedAt = Number(parsed?.lastUpdatedAt || 0);
    if (!updatedAt || Date.now() - updatedAt > BOOKING_DRAFT_TTL_MS) {
      window.localStorage.removeItem(BOOKING_DRAFT_STORAGE_KEY);
      return { draft: fallback, wasRestored: false };
    }

    const merged: BookingDraftState = {
      ...fallback,
      ...parsed,
      selectedRoomTypeId: preselectedRoomTypeId || parsed.selectedRoomTypeId || null,
      roomCount: Math.max(1, Number(parsed.roomCount) || 1),
      selectedRoomIds: Array.isArray(parsed.selectedRoomIds) ? parsed.selectedRoomIds : [],
      primaryBooker: {
        ...fallback.primaryBooker,
        ...(parsed.primaryBooker || {}),
      },
      corporateDetails: {
        ...fallback.corporateDetails,
        ...(parsed.corporateDetails || {}),
      },
      consentAccepted: {
        ...fallback.consentAccepted,
        ...(parsed.consentAccepted || {}),
      },
    };

    return { draft: merged, wasRestored: true };
  } catch {
    return { draft: fallback, wasRestored: false };
  }
}

export function saveBookingDraft(draft: BookingDraftState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const sanitized = stripSensitiveFields({
      ...draft,
      lastUpdatedAt: Date.now(),
    });
    window.localStorage.setItem(BOOKING_DRAFT_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearBookingDraft(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(BOOKING_DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
}
