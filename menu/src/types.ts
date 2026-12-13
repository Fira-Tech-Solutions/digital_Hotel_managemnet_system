export type CategoryId = string;

export type DietaryTag = 'GF' | 'DF' | 'VG' | 'V' | 'NF' | 'SIGNATURE';

export interface DishOption {
  id: string;
  name: string;
  extraPrice: number;
}

export interface ApiCustomizationRef {
  groupId: string;
  groupName: string;
  isRequired?: boolean;
  allowMultiple?: boolean;
  options: { id: string; label: string; priceDelta: number }[];
}

export interface Dish {
  id: string;
  name: string;
  tagline?: string;
  description: string;
  longDescription?: string;
  price: number;
  category: CategoryId;
  image: string;
  dietaryTags?: DietaryTag[];
  cutSizes?: DishOption[];
  cookingTemps?: string[];
  pairing?: string;
  calories?: number;
  prepTimeMins?: number | null;
  departmentName?: string;
  isPopular?: boolean;
  apiCustomizations?: ApiCustomizationRef[];
}

export interface CartItem {
  cartId: string;
  dish: Dish;
  quantity: number;
  selectedCutSize?: DishOption;
  selectedTemp?: string;
  specialInstructions?: string;
  unitPrice: number;
  selectedOptionIds?: string[];
}

export type OrderStatusStep = 'received' | 'accepted' | 'preparing' | 'ready' | 'served';

export interface TimelineStep {
  step: OrderStatusStep;
  title: string;
  subtitle: string;
  time?: string;
  completed: boolean;
  active: boolean;
}

export interface ScannedLocation {
  tableId: string;
  locationId?: string;
  qrToken: string;
  tableNumber: string;
  label: string;
  locationType?: string;
  floor?: number | null;
  roomNumber?: string | null;
  zone?: string | null;
  area?: string | null;
  capacity?: number | null;
  hotelName?: string;
}

export interface FamilyPlan {
  id: string;
  code: string;
  familyName: string;
  packageName: string;
  stayDays: number;
  discountPercent: number;
  expiresAt?: string | null;
}

export interface Order {
  id: string;
  createdAt: string;
  tableNumber: string;
  suiteNumber: string;
  items: CartItem[];
  subtotal: number;
  discountAmount?: number;
  familyPlanCode?: string;
  serviceCharge: number;
  vatAmount?: number;
  total: number;
  currency?: string;
  paymentStatus?: string;
  txRef?: string;
  chapaReference?: string;
  paymentMethod?: string;
  specialRequests: string;
  status: OrderStatusStep;
  estimatedMinutes: string;
  timeline: TimelineStep[];
}

export interface ConciergeRequest {
  id: string;
  type: string;
  title: string;
  details?: string;
  status: 'sent' | 'attending' | 'fulfilled';
  timestamp: string;
}
