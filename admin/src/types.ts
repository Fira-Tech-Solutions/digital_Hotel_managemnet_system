export type ScreenType =
  | 'command-center'
  | 'front-desk'
  | 'housekeeping'
  | 'rooms'
  | 'bar'
  | 'live-orders'
  | 'dashboard' 
  | 'menu' 
  | 'theme' 
  | 'qr-codes' 
  | 'staff' 
  | 'settings'
  | 'departments'
  | 'stations'
  | 'bookings'
  | 'family-plans'
  | 'hr-payroll'
  | 'roles';

export type UserRole = 'Manager' | 'Kitchen' | 'Waiter' | 'Sommelier' | 'Host';

export interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
  department: string;
  email: string;
  avatar: string;
  initials?: string;
  status: 'Active' | 'Inactive';
  lastLogin: string;
  hasPin?: boolean;
}

export type OrderStatus = 'new' | 'preparing' | 'ready' | 'completed';

export interface OrderItem {
  id: string;
  name: string;
  qty: number;
  notes?: string;
  specialAlert?: string;
  prepChecked?: boolean;
  price?: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  tableNumber: string;
  isVip?: boolean;
  timeAgo: string;
  timestamp: number;
  timeCompleted?: string;
  status: OrderStatus;
  items: OrderItem[];
  totalRevenue: number;
  startedTimeAgo?: string;
  runnerWaiting?: boolean;
  isAlert?: boolean;
  category?: string;
}

export interface MenuCustomizationOption {
  id?: string;
  label: string;
  priceDelta: number;
}

export interface MenuCustomizationGroup {
  id?: string;
  name: string;
  isRequired: boolean;
  allowMultiple: boolean;
  options: MenuCustomizationOption[];
}

export interface MenuItem {
  id: string;
  name: string;
  category: string;
  categoryId?: string;
  departmentId?: string | null;
  departmentName?: string;
  price: number;
  image: string;
  isAvailable: boolean;
  isSoldOut?: boolean;
  isChefSpecial?: boolean;
  prepTimeMins?: number | null;
  sortOrder?: number;
  station: string;
  description?: string;
  allergens?: string[];
  tags?: string[];
  customizationGroups?: MenuCustomizationGroup[];
  ordersCount?: number;
}

export interface CategoryInfo {
  id: string;
  name: string;
  count: number;
  isActive?: boolean;
  sortOrder?: number;
}

export interface RoomOption {
  id: string;
  number: string;
  floor?: number | null;
  status: string;
  roomTypeId: string;
  roomTypeName: string;
  basePrice: number;
}

export interface RoomTypeConfig {
  id: string;
  name: string;
  description?: string;
  basePrice: number;
  maxCapacity: number;
  bedType?: string;
  sizeSqm?: number;
  amenities: string[];
  images: string[];
  isActive?: boolean;
  sortOrder?: number;
  roomCount?: number;
}

export interface TableQR {
  id: string;
  tableNumber: string;
  zone: 'TERRACE' | 'MAIN DINING' | 'BAR AREA' | 'VIP LOUNGE';
  locationType?: string;
  floor?: number | null;
  capacity?: number | null;
  status: 'Active' | 'Inactive';
  previewType?: 'table' | 'tablet' | 'minimal';
  qrToken?: string;
  qrUrl?: string;
  codeGenerated: boolean;
  scansToday?: number;
}

export interface LocationQR {
  id: string;
  name: string;
  type: string;
  floor?: number | null;
  roomNumber?: string | null;
  area?: string | null;
  capacity?: number | null;
  qrToken?: string;
  menuUrl?: string;
  isActive: boolean;
}

export interface ThemeConfig {
  primaryColor: string;
  backgroundColor: string;
  primaryFont: string;
  guestMenuLogo: string;
  layoutTemplate: 'luxury-cards' | 'classic-bistro' | 'modern-grid';
  restaurantName: string;
  tagline: string;
}

export interface HotelProfileConfig {
  hotelName: string;
  slogan: string;
  logoUrl?: string;
  menuBaseUrl?: string;
  primaryAddress: string;
  officialWebsite: string;
  operatingHours: {
    day: string;
    openTime: string;
    closeTime: string;
    kitchenCutoff: string;
    isOpen: boolean;
  }[];
  contactInfo: {
    reservationsPhone: string;
    conciergeEmail: string;
    emergencyManager: string;
    socialHandle: string;
  };
  languages: {
    code: string;
    name: string;
    flag: string;
    isEnabled: boolean;
    isDefault?: boolean;
  }[];
}

export interface ContactInquiryMeta {
  name: string;
  email: string;
  phone?: string | null;
  subject: string;
  message: string;
  source?: string;
  serviceType?: string;
  status?: string;
  repliedAt?: string | null;
  repliedBy?: string | null;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  type: 'order' | 'kitchen' | 'system' | 'staff' | 'contact';
  source?: 'portfolio' | 'system' | 'orders' | 'kitchen' | 'staff';
  isRead: boolean;
  orderId?: string;
  serviceRequestId?: string;
  contactInquiry?: ContactInquiryMeta;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description: string;
  isActive: boolean;
  stationCount: number;
}

export interface Station {
  id: string;
  name: string;
  code: string;
  departmentId: string;
  departmentName: string;
  isOnline: boolean;
  lastSeen: string;
  deviceInfo?: string;
}

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED';

export interface Booking {
  id: string;
  guestId: string;
  guestName: string;
  roomId: string;
  roomNumber: string;
  roomType: string;
  checkIn: string;
  checkOut: string;
  status: BookingStatus;
  total: number;
  specialRequests: string;
  createdAt: string;
}

export interface Guest {
  id: string;
  name: string;
  email: string;
  phone: string;
  isVip: boolean;
  bookingsCount: number;
  createdAt: string;
  bookings: Booking[];
}

export interface Permission {
  id: string;
  resource: string;
  action: string;
  description: string;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissionCount: number;
  permissions: Permission[];
}

export interface FamilyPlanItem {
  id: string;
  code: string;
  familyName: string;
  contactPhone?: string | null;
  contactEmail?: string | null;
  packageName: string;
  stayDays: number;
  discountPercent: number;
  isActive: boolean;
  expiresAt?: string | null;
  notes?: string | null;
  ordersCount?: number;
  createdAt: string;
}
