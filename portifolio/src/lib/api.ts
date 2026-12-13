const BASE_URL = import.meta.env.VITE_API_URL || '';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = `${BASE_URL}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  const body = await res.json();
  if (!res.ok) {
    throw new Error(body.message || body.error || `Request failed: ${res.status}`);
  }
  return body;
}

export function formatETB(amount: number | string | null | undefined): string {
  const num = Number(amount) || 0;
  return `ETB ${num.toLocaleString('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatBookingMoney(
  amount: number | string | null | undefined,
  currency: 'ETB' | 'USD' | string = 'ETB'
): string {
  const num = Number(amount) || 0;
  const code = String(currency || 'ETB').toUpperCase();
  if (code === 'USD') {
    return `$${num.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} USD`;
  }
  return formatETB(num);
}

export interface OperatingHourDay {
  day: string;
  openTime: string;
  closeTime: string;
  kitchenCutoff?: string;
  isOpen: boolean;
}

export interface PublicHotel {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string | null;
  description?: string | null;
  menuBaseUrl?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  address?: string | null;
  operatingHours?: string | null;
  languages?: string[];
  isVatRegistered?: boolean;
  defaultServiceChargeRate?: number | string;
  defaultVatRate?: number | string;
  withholdingTaxRate?: number | string;
  fxUsdRate?: number | string;
  defaultCancellationPolicy?: string | null;
  theme?: {
    templateId?: string;
    primaryColor?: string;
    secondaryColor?: string;
    backgroundColor?: string;
    fontFamily?: string;
  } | null;
}

export interface PublicRoomType {
  id: string;
  name: string;
  description?: string | null;
  basePrice: number;
  usdBasePrice?: number | null;
  maxCapacity: number;
  bedType?: string | null;
  sizeSqm?: number | null;
  amenities: string[];
  images: string[];
  sortOrder: number;
  totalRoomsCount: number;
  availableRoomsCount: number;
}

export interface PublicMenuItem {
  id: string;
  name: string;
  description?: string | null;
  price: number | string;
  imageUrl?: string | null;
  isAvailable: boolean;
  isChefSpecial: boolean;
  prepTimeMins?: number | null;
  dietaryTags: string[];
}

export interface PublicMenuCategory {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  items: PublicMenuItem[];
}

export interface PublicVenue {
  id: string;
  name: string;
  type: string;
  area?: string | null;
  floor?: number | null;
  capacity?: number | null;
  qrToken?: string | null;
}

export type GuestResidencyType = 'DOMESTIC' | 'FOREIGN_RESIDENT' | 'INTERNATIONAL_TOURIST';
export type BookingCurrency = 'ETB' | 'USD';
export type BookingGatewayMethod =
  | 'CHAPA'
  | 'TELEBIRR'
  | 'CBE_BIRR'
  | 'BANK_TRANSFER'
  | 'CHAPA_USD'
  | 'INTERNATIONAL_CARD'
  | 'WIRE_TRANSFER';

export interface BookingPricingQuote {
  roomTypeId: string;
  roomTypeName: string;
  availableRoomsCount: number;
  guestType: GuestResidencyType;
  currency: BookingCurrency;
  nbeDirective: string;
  supportedGateways: BookingGatewayMethod[];
  fxRateApplied: number;
  nights: number;
  nightlyRate: number;
  baseRoomRate: number;
  serviceChargeRate: number;
  serviceCharge: number;
  taxableSubtotal: number;
  isVatRegistered: boolean;
  vatRate: number;
  vatAmount: number;
  withholdingTaxApplicable: boolean;
  withholdingRate: number;
  withholdingTaxAmount: number;
  totalPayable: number;
  netPayableAmount: number;
  cancellationPolicySnapshot: string;
}

export interface PublicBookingPayload {
  roomTypeId: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children?: number;
  firstName: string;
  lastName: string;
  fullName?: string;
  dateOfBirth: string;
  nationality: string;
  email: string;
  phone: string;
  guestType: GuestResidencyType;
  isCorporate?: boolean;
  companyName?: string;
  companyTin?: string;
  vatRegistrationNumber?: string;
  withholdingTaxApplicable?: boolean;
  authorizationLetterUrl?: string;
  paymentGatewayMethod?: BookingGatewayMethod;
  privacyPolicyAccepted: true;
  termsAccepted: true;
  specialRequests?: string;
}

export interface PublicBookingConfirmation {
  id: string;
  confirmationCode: string;
  status: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  adults: number;
  children: number;
  guestType: GuestResidencyType;
  currency: BookingCurrency;
  nightlyRate: number;
  baseRoomRate: number;
  serviceCharge: number;
  vatAmount: number;
  withholdingTaxAmount: number;
  totalPayable: number;
  netPayableAmount: number;
  totalPrice: number;
  isCorporate: boolean;
  companyName?: string | null;
  companyTin?: string | null;
  vatRegistrationNumber?: string | null;
  withholdingTaxApplicable: boolean;
  paymentStatus: string;
  paymentGatewayMethod?: string | null;
  paymentGatewayRef?: string | null;
  fsNumber?: string | null;
  cancellationPolicySnapshot?: string | null;
  privacyPolicyAcceptedAt?: string | null;
  termsAcceptedAt?: string | null;
  roomType: { id: string; name: string; basePrice: number | string; usdBasePrice?: number | string | null };
  room?: { id: string; number: string } | null;
  guest: {
    id: string;
    firstName: string;
    lastName: string;
    fullName?: string | null;
    email?: string | null;
    phone?: string | null;
    nationality?: string | null;
    guestType?: GuestResidencyType;
  };
}

export interface PublicInquiryPayload {
  firstName?: string;
  lastName?: string;
  name?: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  serviceType?: 'CONCIERGE' | 'SPA' | 'TRANSPORT' | 'ROOM_SERVICE' | 'HOUSEKEEPING' | 'OTHER';
}

export function getPublicHotel() {
  return request<{ success: boolean; data: PublicHotel }>('/api/public/hotel');
}

export function getPublicRooms() {
  return request<{ success: boolean; data: PublicRoomType[] }>('/api/public/rooms');
}

export function getPublicRoomById(id: string) {
  return request<{ success: boolean; data: PublicRoomType }>(
    `/api/public/rooms/${encodeURIComponent(id)}`
  );
}

export function getPublicMenu() {
  return request<{ success: boolean; data: PublicMenuCategory[] }>('/api/public/menu');
}

export function getPublicVenues() {
  return request<{ success: boolean; data: PublicVenue[] }>('/api/public/venues');
}

export function quotePublicBooking(payload: {
  roomTypeId: string;
  checkInDate: string;
  checkOutDate: string;
  guestType: GuestResidencyType;
  isCorporate?: boolean;
  withholdingTaxApplicable?: boolean;
}) {
  return request<{ success: boolean; data: BookingPricingQuote }>('/api/public/bookings/quote', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createPublicBooking(payload: PublicBookingPayload) {
  return request<{ success: boolean; data: PublicBookingConfirmation }>('/api/public/bookings', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function initializeBookingPayment(payload: {
  orderId: string;
  customerEmail?: string;
  customerName?: string;
}) {
  return request<{
    success: boolean;
    data: { checkoutUrl: string; txRef: string; amount: number; currency: string };
  }>('/api/payments/initialize', {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      orderType: 'HOTEL_BOOKING',
    }),
  });
}

export function getBookingPaymentStatus(txRef: string) {
  return request<{
    success: boolean;
    data: {
      txRef: string;
      orderId: string;
      status: 'PENDING' | 'PAID' | 'FAILED';
      amount: number;
      currency: string;
      chapaReference?: string | null;
      paymentMethod?: string | null;
      order?: PublicBookingConfirmation | null;
    };
  }>(`/api/payments/status/${encodeURIComponent(txRef)}`);
}

export function createPublicInquiry(payload: PublicInquiryPayload) {
  return request<{ success: boolean; data: { id: string; status: string; createdAt: string } }>(
    '/api/public/inquiries',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}
