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

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Hotel API service is currently unavailable.');
  }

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

export interface PublicAvailableRoom {
  id: string;
  number: string;
  floor?: number | null;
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
  availableRooms?: PublicAvailableRoom[];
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
  availableRooms?: PublicAvailableRoom[];
  roomCount?: number;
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
  roomCount?: number;
  roomIds?: string[];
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
  idType?: 'FAYDA_ID' | 'FAYDA_NATIONAL_ID' | 'KEBELE_ID' | 'PASSPORT' | 'RESIDENCE_PERMIT';
  idNumber?: string;
  faydaSessionId?: string;
  specialRequests?: string;
}

export interface FaydaStatus {
  enabled: boolean;
  liveFlag: boolean;
  configured: boolean;
  provider: string;
  comingSoonTitle: string;
  comingSoonMessage: string;
}

export interface FaydaVerifiedProfile {
  firstName: string;
  lastName: string;
  fullName: string;
  dateOfBirth: string;
  gender: 'MALE' | 'FEMALE' | 'OTHER' | null;
  phoneNumber: string;
  email: string;
  address: string;
  nationality: string;
  idType: 'FAYDA_NATIONAL_ID';
  faydaNumberMasked?: string | null;
  faydaSubTokenMasked?: string | null;
  kycVerified: true;
  kycProvider: 'VERIFAYDA';
  verifiedAt: string;
}

export interface PublicBookingConfirmation {
  id: string;
  confirmationCode: string;
  bookingReference?: string;
  accessToken?: string | null;
  status: string;
  expiresAt?: string | null;
  confirmedAt?: string | null;
  receiptDispatchedAt?: string | null;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  roomCount?: number;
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
  specialRequests?: string | null;
  cancellationPolicySnapshot?: string | null;
  privacyPolicyAcceptedAt?: string | null;
  termsAcceptedAt?: string | null;
  hotel?: {
    id: string;
    name: string;
    address?: string | null;
    city?: string | null;
    country?: string | null;
    phone?: string | null;
    email?: string | null;
    logoUrl?: string | null;
  } | null;
  roomType: { id: string; name: string; basePrice: number | string; usdBasePrice?: number | string | null };
  room?: { id: string; number: string; floor?: number | null } | null;
  assignedRooms?: PublicAvailableRoom[];
  guest: {
    id: string;
    firstName: string;
    lastName: string;
    fullName?: string | null;
    email?: string | null;
    phone?: string | null;
    nationality?: string | null;
    guestType?: GuestResidencyType;
    idType?: string | null;
    idNumberMasked?: string | null;
    faydaSubTokenMasked?: string | null;
    kycVerified?: boolean;
    kycProvider?: string | null;
    verifiedAt?: string | null;
  };
  occupyingGuests?: Array<{
    id: string;
    fullName: string;
    idType: string;
    idNumberMasked: string;
    kycVerified?: boolean;
    kycProvider?: string | null;
    verifiedAt?: string | null;
  }>;
  latestTransaction?: {
    txRef: string;
    amount: number;
    currency: string;
    status: string;
    chapaReference?: string | null;
    paymentMethod?: string | null;
    verifiedAt?: string | null;
    createdAt: string;
  } | null;
  magicLinks?: {
    confirmationUrl: string;
    manageUrl: string;
  };
}

export interface InitiateBookingResponse extends PublicBookingConfirmation {
  bookingReference: string;
  accessToken: string;
  checkoutUrl: string | null;
  txRef: string | null;
  paymentMode: 'ONLINE_GATEWAY' | 'DEFERRED_TRANSFER';
  paymentInitError?: string | null;
  pricingBreakdown: BookingPricingQuote;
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
  source?: string;
}

export function getPublicHotel() {
  return request<{ success: boolean; data: PublicHotel }>('/api/public/hotel');
}

export function getPublicRooms(params?: { checkIn?: string; checkOut?: string }) {
  const qs = new URLSearchParams();
  if (params?.checkIn) qs.set('checkIn', params.checkIn);
  if (params?.checkOut) qs.set('checkOut', params.checkOut);
  const query = qs.toString();
  return request<{ success: boolean; data: PublicRoomType[] }>(
    `/api/public/rooms${query ? `?${query}` : ''}`
  );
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
  roomCount?: number;
  roomIds?: string[];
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

export function initiatePublicBooking(payload: PublicBookingPayload) {
  return request<{ success: boolean; data: InitiateBookingResponse }>('/api/bookings/initiate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getPublicBookingByToken(ref: string, token: string, txRef?: string | null) {
  const params = new URLSearchParams({ token });
  if (txRef) params.set('tx_ref', txRef);
  return request<{ success: boolean; data: PublicBookingConfirmation }>(
    `/api/bookings/public/${encodeURIComponent(ref)}?${params.toString()}`
  );
}

export function getPublicBookingPdfUrl(ref: string, token: string): string {
  const params = new URLSearchParams({ token });
  return `${BASE_URL}/api/bookings/public/${encodeURIComponent(ref)}/pdf?${params.toString()}`;
}

export function updatePublicBookingPreferences(
  ref: string,
  token: string,
  payload: { specialRequests?: string | null }
) {
  const params = new URLSearchParams({ token });
  return request<{ success: boolean; data: PublicBookingConfirmation }>(
    `/api/bookings/public/${encodeURIComponent(ref)}?${params.toString()}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export function requestBookingLookupOtp(payload: { bookingReference: string; contact: string }) {
  return request<{
    success: boolean;
    message: string;
    data: { bookingReference: string; expiresAt: string; devOtpPreview?: string };
  }>('/api/bookings/public/lookup/request-otp', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function verifyBookingLookupOtp(payload: {
  bookingReference: string;
  contact: string;
  otp: string;
}) {
  return request<{
    success: boolean;
    data: {
      bookingReference: string;
      accessToken: string;
      magicLinks: { confirmationUrl: string; manageUrl: string };
    };
  }>('/api/bookings/public/lookup/verify-otp', {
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
  }>(`/api/payments/verify/${encodeURIComponent(txRef)}`);
}

export function verifyPaymentByTxRef(txRef: string) {
  return getBookingPaymentStatus(txRef);
}

export function getFaydaStatus() {
  return request<{ success: boolean; data: FaydaStatus }>('/api/auth/fayda/status');
}

export function authorizeFayda(payload: {
  targetType: 'CHECKOUT' | 'PRE_CHECKIN' | 'FRONT_DESK' | 'EMPLOYEE';
  returnUrl?: string;
  bookingId?: string;
}) {
  return request<{
    success: boolean;
    data: {
      live: boolean;
      sessionId?: string;
      authorizationUrl?: string;
      comingSoonMessage?: string;
    };
  }>('/api/auth/fayda/authorize', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getFaydaSession(sessionId: string) {
  return request<{
    success: boolean;
    data: {
      sessionId: string;
      targetType: string;
      status: string;
      profile: FaydaVerifiedProfile | null;
    };
  }>(`/api/auth/fayda/session/${encodeURIComponent(sessionId)}`);
}

export function submitPublicPreCheckIn(
  ref: string,
  token: string,
  payload: {
    fullName: string;
    idType: 'FAYDA_ID' | 'FAYDA_NATIONAL_ID' | 'KEBELE_ID' | 'PASSPORT' | 'RESIDENCE_PERMIT';
    idNumber: string;
    idExpiryDate?: string;
    phoneNumber: string;
    email?: string;
    permanentAddress?: string;
  }
) {
  const params = new URLSearchParams({ token });
  return request<{ success: boolean; data: PublicBookingConfirmation }>(
    `/api/bookings/public/${encodeURIComponent(ref)}/pre-checkin?${params.toString()}`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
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

// --- Autonomous Guest AI Concierge ---

export interface AgentRichCard {
  type: 'ROOM_QUOTE' | 'MENU_ITEMS' | 'BOOKING_CREATED' | 'BOOKING_REVIEW_READY' | 'ORDER_CREATED';
  data: any;
}

export interface AgentUiAction {
  type:
    | 'NAVIGATE'
    | 'PREFILL_BOOKING'
    | 'GO_TO_BOOKING_REVIEW'
    | 'ADD_TO_MENU_CART'
    | 'SYNC_CART_AND_CHECKOUT'
    | 'OPEN_PAYMENT_URL';
  payload: any;
}

export interface AgentChatResponse {
  sessionId: string;
  language: 'en' | 'am';
  reply: string;
  quickReplies?: string[];
  richCards: AgentRichCard[];
  uiActions: AgentUiAction[];
}

export function sendConciergeChat(payload: {
  sessionId?: string | null;
  message: string;
  language?: 'en' | 'am' | 'auto';
  context?: {
    source?: 'PORTFOLIO' | 'MENU';
    page?: string;
    tableQrToken?: string | null;
    currentCart?: any[];
    cartState?: any[];
    bookingDraft?: any;
  };
}) {
  return request<{ success: boolean; data: AgentChatResponse }>('/api/public/agent/chat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface ConciergeStreamCallbacks {
  onSession?: (data: { sessionId: string; language: 'en' | 'am' }) => void;
  onDelta?: (text: string) => void;
  onCard?: (card: AgentRichCard) => void;
  onAction?: (action: AgentUiAction) => void;
  onQuickReplies?: (quickReplies: string[]) => void;
  onDone?: (data: { sessionId: string; language: 'en' | 'am'; reply: string }) => void;
  onError?: (err: Error) => void;
}

export async function streamConciergeChat(
  payload: {
    sessionId?: string | null;
    message: string;
    language?: 'en' | 'am' | 'auto';
    context?: {
      source?: 'PORTFOLIO' | 'MENU';
      page?: string;
      tableQrToken?: string | null;
      currentCart?: any[];
      cartState?: any[];
      bookingDraft?: any;
    };
  },
  callbacks: ConciergeStreamCallbacks
): Promise<void> {
  const res = await fetch(`${BASE_URL}/api/public/agent/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify(payload),
  });

  const contentType = res.headers.get('content-type') || '';
  if (!res.ok || !res.body || !contentType.includes('text/event-stream')) {
    let errMsg = `Stream failed: ${res.status}`;
    if (contentType.includes('application/json')) {
      try {
        const errJson = await res.json();
        errMsg = errJson.message || errJson.error || errMsg;
      } catch {
        // ignore
      }
    }
    throw new Error(errMsg);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const dispatchEventBlock = (block: string) => {
    let eventName = 'message';
    const dataLines: string[] = [];
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n').trim();
    if (!rawData) return;

    let parsed: any;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      return;
    }

    if (eventName === 'session') callbacks.onSession?.(parsed);
    else if (eventName === 'delta' && typeof parsed?.text === 'string') callbacks.onDelta?.(parsed.text);
    else if (eventName === 'card') callbacks.onCard?.(parsed);
    else if (eventName === 'action') callbacks.onAction?.(parsed);
    else if (eventName === 'quick_replies' && Array.isArray(parsed?.quickReplies)) {
      callbacks.onQuickReplies?.(parsed.quickReplies);
    } else if (eventName === 'done') callbacks.onDone?.(parsed);
    else if (eventName === 'error') callbacks.onError?.(new Error(parsed?.message || 'Stream error'));
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

    let idx;
    while ((idx = buffer.indexOf('\n\n')) !== -1) {
      const block = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      if (block.trim()) dispatchEventBlock(block);
    }
  }

  if (buffer.trim()) {
    dispatchEventBlock(buffer);
  }
}
