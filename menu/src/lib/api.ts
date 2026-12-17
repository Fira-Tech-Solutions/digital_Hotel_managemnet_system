// When running through Vite dev proxy, empty BASE_URL uses relative paths (works on localhost & LAN).
// In production, set VITE_API_URL to the deployed backend URL.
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

// --- Public API ---

export interface PublicHotel {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  description?: string;
}

export function getPublicHotel() {
  return request<{ success: boolean; data: PublicHotel }>('/api/public/hotel');
}

export interface ApiCustomizationOption {
  id: string;
  label: string;
  priceDelta: number | string;
}

export interface ApiCustomizationGroup {
  id: string;
  name: string;
  isRequired: boolean;
  allowMultiple: boolean;
  options: ApiCustomizationOption[];
}

export interface ApiMenuItem {
  id: string;
  name: string;
  description?: string;
  price: number | string;
  imageUrl?: string;
  isAvailable: boolean;
  isChefSpecial: boolean;
  prepTimeMins?: number | null;
  department?: { id: string; name: string } | null;
  dietaryTags: string[];
  sortOrder: number;
  customizationGroups: ApiCustomizationGroup[];
}

export interface ApiCategory {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  items: ApiMenuItem[];
}

export function getPublicMenu() {
  return request<{ success: boolean; data: ApiCategory[] }>('/api/public/menu');
}

export interface TableResolveResult {
  tableId: string;
  locationId?: string;
  tableNumber: string;
  label?: string;
  locationType?: string;
  floor?: number | null;
  roomNumber?: string | null;
  zone?: string | null;
  area?: string | null;
  capacity?: number | null;
  hotel: { id: string; name: string; slug: string; logoUrl?: string };
}

export function resolveTable(qrToken: string) {
  return request<{ success: boolean; data: TableResolveResult }>(
    `/api/public/tables/${encodeURIComponent(qrToken)}`
  );
}

export interface FamilyPlanVerifyResult {
  id: string;
  code: string;
  familyName: string;
  packageName: string;
  stayDays: number;
  discountPercent: number;
  expiresAt?: string | null;
}

export function verifyFamilyPlan(code: string) {
  return request<{ success: boolean; data: FamilyPlanVerifyResult }>(
    '/api/public/family-plans/verify',
    {
      method: 'POST',
      body: JSON.stringify({ code }),
    }
  );
}

export interface CreateOrderItem {
  menuItemId: string;
  quantity: number;
  itemNotes?: string;
  optionIds: string[];
}

export interface CreateOrderPayload {
  tableId: string;
  notes?: string;
  familyPlanCode?: string;
  items: CreateOrderItem[];
}

export interface ApiOrderItem {
  id: string;
  menuItemId: string;
  nameSnapshot: string;
  priceSnapshot: number | string;
  quantity: number;
  itemNotes?: string;
  customizations: {
    id: string;
    optionId: string;
    labelSnapshot: string;
    priceDeltaSnapshot: number | string;
  }[];
}

export interface ApiOrder {
  id: string;
  tableId: string;
  status: string;
  notes?: string;
  subtotal: number | string;
  discountAmount?: number | string;
  familyPlanCode?: string | null;
  locationName?: string | null;
  locationType?: string | null;
  floor?: number | null;
  serviceCharge?: number | string;
  vatAmount?: number | string;
  total: number | string;
  totalAmount?: number | string;
  currency?: string;
  paymentStatus?: string;
  paidAt?: string;
  guestSessionId?: string;
  createdAt: string;
  acceptedAt?: string;
  preparingAt?: string;
  readyAt?: string;
  servedAt?: string;
  completedAt?: string;
  cancelledAt?: string;
  table: { id: string; number: string };
  items: ApiOrderItem[];
}

export function createOrder(data: CreateOrderPayload) {
  return request<{ success: boolean; data: ApiOrder }>('/api/public/orders', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function getOrderStatus(id: string, guestSessionId?: string) {
  const params = guestSessionId ? `?guestSessionId=${guestSessionId}` : '';
  return request<{ success: boolean; data: ApiOrder }>(
    `/api/public/orders/${id}${params}`
  );
}

// --- Chapa Payment API ---

export interface InitializeChapaPaymentPayload {
  orderId: string;
  orderType: 'DINING_ORDER' | 'HOTEL_BOOKING' | 'EVENT_BOOKING';
  customerEmail?: string;
  customerName?: string;
}

export interface InitializeChapaPaymentResult {
  checkoutUrl: string;
  txRef: string;
  amount: number;
  currency: string;
}

export function initializeChapaPayment(data: InitializeChapaPaymentPayload) {
  return request<{ success: boolean; data: InitializeChapaPaymentResult }>(
    '/api/payments/initialize',
    {
      method: 'POST',
      body: JSON.stringify(data),
    }
  );
}

export interface PaymentStatusResult {
  txRef: string;
  orderId: string;
  orderType: 'DINING_ORDER' | 'HOTEL_BOOKING' | 'EVENT_BOOKING';
  status: 'PENDING' | 'PAID' | 'FAILED';
  amount: number;
  currency: string;
  chapaReference?: string | null;
  paymentMethod?: string | null;
  verifiedAt?: string | null;
  createdAt: string;
  order: ApiOrder | null;
}

export function getPaymentStatus(txRef: string) {
  return request<{ success: boolean; data: PaymentStatusResult }>(
    `/api/payments/status/${encodeURIComponent(txRef)}`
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

  if (!res.ok || !res.body) {
    let errMsg = `Stream failed: ${res.status}`;
    try {
      const errJson = await res.json();
      errMsg = errJson.message || errJson.error || errMsg;
    } catch {
      // ignore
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
