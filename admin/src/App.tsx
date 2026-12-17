import React, { useState, useEffect, useCallback } from 'react';
import {
  CategoryInfo,
  HotelProfileConfig,
  MenuItem,
  NotificationItem,
  Order,
  OrderStatus,
  ScreenType,
  TableQR,
  ThemeConfig,
  UserProfile,
  Department,
  Station,
  Booking,
  BookingStatus,
  Guest,
  Role,
  FamilyPlanItem,
  LocationQR,
  RoomOption,
  RoomTypeConfig,
} from './types';
import { Sidebar } from './components/Sidebar';
import { TopNavbar } from './components/TopNavbar';
import { LiveOrdersScreen } from './components/LiveOrdersScreen';
import { DashboardScreen } from './components/DashboardScreen';
import { MenuScreen } from './components/MenuScreen';
import { ThemeScreen } from './components/ThemeScreen';
import { QrCodeScreen } from './components/QrCodeScreen';
import { StaffScreen } from './components/StaffScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { AuthModal } from './components/AuthModal';
import { LoginPage } from './components/LoginPage';
import { ExecutiveCommandCenter } from './components/ExecutiveCommandCenter';
import { FrontDeskScreen } from './components/FrontDeskScreen';
import { HousekeepingScreen } from './components/HousekeepingScreen';
import { RoomsScreen } from './components/RoomsScreen';
import { BarScreen } from './components/BarScreen';
import { NotificationDrawer } from './components/NotificationDrawer';
import { DepartmentsScreen } from './components/DepartmentsScreen';
import { StationsScreen } from './components/StationsScreen';
import { BookingsScreen } from './components/BookingsScreen';
import { FamilyPlansScreen } from './components/FamilyPlansScreen';
import { RolesScreen } from './components/RolesScreen';
import { HrPayrollScreen } from './components/HrPayrollScreen';
import { playKitchenChime } from './utils/audio';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { apiRequest, getAuthToken } from './lib/api';
import { getSocket, connectSocket } from './lib/socket';

const DEFAULT_THEME: ThemeConfig = {
  primaryColor: '#162436',
  backgroundColor: '#F4F6F9',
  primaryFont: 'Plus Jakarta Sans',
  guestMenuLogo: '',
  layoutTemplate: 'luxury-cards',
  restaurantName: 'Dembel View International Hotel',
  tagline: 'Wenji Mazoria, Kebele 09 · Adama',
};

const DEFAULT_OPERATING_HOURS: HotelProfileConfig['operatingHours'] = [
  { day: 'Monday', openTime: '06:30', closeTime: '23:00', kitchenCutoff: '22:30', isOpen: true },
  { day: 'Tuesday', openTime: '06:30', closeTime: '23:00', kitchenCutoff: '22:30', isOpen: true },
  { day: 'Wednesday', openTime: '06:30', closeTime: '23:00', kitchenCutoff: '22:30', isOpen: true },
  { day: 'Thursday', openTime: '06:30', closeTime: '23:00', kitchenCutoff: '22:30', isOpen: true },
  { day: 'Friday', openTime: '06:30', closeTime: '23:30', kitchenCutoff: '23:00', isOpen: true },
  { day: 'Saturday', openTime: '07:00', closeTime: '23:30', kitchenCutoff: '23:00', isOpen: true },
  { day: 'Sunday', openTime: '07:00', closeTime: '22:30', kitchenCutoff: '22:00', isOpen: true },
];

const SUPPORTED_LANGUAGES: { code: string; name: string; flag: string }[] = [
  { code: 'en', name: 'English', flag: '🇬🇧' },
  { code: 'am', name: 'Amharic (አማርኛ)', flag: '🇪🇹' },
  { code: 'om', name: 'Afaan Oromoo', flag: '🇪🇹' },
  { code: 'fr', name: 'Français', flag: '🇫🇷' },
  { code: 'ar', name: 'العربية', flag: '🇸🇦' },
];

const EMPTY_HOTEL_PROFILE: HotelProfileConfig = {
  hotelName: '',
  slogan: '',
  logoUrl: '',
  menuBaseUrl: '',
  primaryAddress: '',
  officialWebsite: '',
  operatingHours: DEFAULT_OPERATING_HOURS,
  contactInfo: {
    reservationsPhone: '',
    conciergeEmail: '',
    emergencyManager: '',
    socialHandle: '',
  },
  languages: SUPPORTED_LANGUAGES.map((l) => ({
    ...l,
    isEnabled: l.code === 'en',
    isDefault: l.code === 'en',
  })),
};

const statusMap: Record<string, OrderStatus> = {
  PENDING: 'new',
  ACCEPTED: 'preparing',
  READY: 'ready',
  SERVED: 'completed',
  CANCELLED: 'completed',
};

const reverseStatusMap: Record<string, string> = {
  new: 'PENDING',
  preparing: 'ACCEPTED',
  ready: 'READY',
  completed: 'SERVED',
};

function mapApiOrder(raw: any): Order {
  const status = statusMap[raw.status] || 'new';
  const timeAgo = raw.createdAt
    ? formatTimeAgo(new Date(raw.createdAt))
    : 'Just now';

  const startedTimeAgo =
    status === 'preparing' && raw.acceptedAt
      ? `Started ${formatTimeAgo(new Date(raw.acceptedAt))}`
      : status === 'preparing'
        ? 'Started just now'
        : undefined;

  const timeCompleted =
    raw.servedAt
      ? new Date(raw.servedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : undefined;

  return {
    id: raw.id,
    orderNumber: raw.orderNumber ? String(raw.orderNumber) : raw.id.slice(-6).toUpperCase(),
    tableNumber: raw.locationName || raw.table?.number || 'Unassigned',
    isVip: raw.table?.zone === 'VIP_LOUNGE' || false,
    timeAgo,
    timestamp: raw.createdAt ? new Date(raw.createdAt).getTime() : Date.now(),
    timeCompleted,
    status,
    startedTimeAgo,
    totalRevenue: Number(raw.total) || 0,
    items: (raw.items || []).map((it: any) => ({
      id: it.id,
      name: it.nameSnapshot || it.name || 'Item',
      qty: it.quantity || 1,
      price: Number(it.priceSnapshot) || 0,
      specialAlert: it.itemNotes || undefined,
      prepChecked: false,
    })),
  };
}

function mapApiMenuItem(raw: any): MenuItem {
  const groups = Array.isArray(raw.customizationGroups)
    ? raw.customizationGroups.map((g: any) => ({
        id: g.id,
        name: g.name,
        isRequired: Boolean(g.isRequired),
        allowMultiple: Boolean(g.allowMultiple),
        options: Array.isArray(g.options)
          ? g.options.map((o: any) => ({
              id: o.id,
              label: o.label,
              priceDelta: Number(o.priceDelta) || 0,
            }))
          : [],
      }))
    : [];

  return {
    id: raw.id,
    name: raw.name,
    category: raw.category?.name || 'Mains',
    categoryId: raw.categoryId || raw.category?.id,
    departmentId: raw.departmentId ?? null,
    departmentName: raw.department?.name || '',
    price: Number(raw.price) || 0,
    image: raw.imageUrl || raw.image || '',
    isAvailable: raw.isAvailable !== false,
    isSoldOut: raw.isAvailable === false,
    isChefSpecial: Boolean(raw.isChefSpecial),
    prepTimeMins: typeof raw.prepTimeMins === 'number' ? raw.prepTimeMins : null,
    sortOrder: typeof raw.sortOrder === 'number' ? raw.sortOrder : 0,
    station: raw.department?.name || groups[0]?.name || 'Main Kitchen',
    description: raw.description || '',
    allergens: Array.isArray(raw.dietaryTags) ? raw.dietaryTags : [],
    tags: raw.isChefSpecial ? ['Chef Signature'] : [],
    customizationGroups: groups,
    ordersCount: 0,
  };
}

function mapApiCategory(raw: any): CategoryInfo {
  return {
    id: raw.id,
    name: raw.name,
    count: raw._count?.items || 0,
    isActive: raw.isActive !== false,
    sortOrder: typeof raw.sortOrder === 'number' ? raw.sortOrder : 0,
  };
}

function mapApiTable(raw: any): TableQR {
  const numStr = String(raw.number || '').trim();
  const formattedNumber = /^\d+$/.test(numStr)
    ? `Table ${numStr}`
    : numStr || `Table ${raw.id.slice(-2)}`;
  const rawZone = String(raw.zone || 'MAIN DINING').replace(/_/g, ' ');
  return {
    id: raw.id,
    tableNumber: formattedNumber,
    zone: rawZone as TableQR['zone'],
    locationType: raw.locationType || 'RESTAURANT_TABLE',
    floor: raw.floor ?? null,
    capacity: raw.capacity ?? null,
    status: raw.isActive !== false ? 'Active' : 'Inactive',
    qrToken: raw.qrToken || undefined,
    qrUrl: raw.menuUrl || undefined,
    codeGenerated: !!raw.qrToken,
    scansToday: 0,
  };
}

function mapApiStaff(raw: any): UserProfile {
  return {
    id: raw.id,
    name: raw.name,
    email: raw.email,
    role: mapStaffRole(raw.role),
    department: raw.role || 'Staff',
    avatar: '',
    initials: raw.name
      .split(' ')
      .map((n: string) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2),
    status: raw.isActive !== false ? 'Active' : 'Inactive',
    lastLogin: raw.lastLoginAt
      ? formatTimeAgo(new Date(raw.lastLoginAt))
      : raw.createdAt
        ? `Since ${new Date(raw.createdAt).toLocaleDateString()}`
        : 'Never',
  };
}

function mapStaffRole(role: string): UserProfile['role'] {
  const m: Record<string, UserProfile['role']> = {
    OWNER: 'Manager',
    MANAGER: 'Manager',
    KITCHEN: 'Kitchen',
    WAITER: 'Waiter',
    SOMMELIER: 'Sommelier',
    HOST: 'Host',
  };
  return m[role] || 'Kitchen';
}

function mapApiBooking(b: any): Booking {
  const guestFullName = b.guest
    ? `${b.guest.firstName || ''} ${b.guest.lastName || ''}`.trim()
    : '';
  const assignedNumbers: string[] = Array.isArray(b.assignedRooms) && b.assignedRooms.length > 0
    ? b.assignedRooms.map((r: any) => r?.number).filter(Boolean)
    : Array.isArray(b.bookingRooms) && b.bookingRooms.length > 0
      ? b.bookingRooms.map((br: any) => br?.room?.number).filter(Boolean)
      : b.room?.number
        ? [b.room.number]
        : [];
  const roomNumberLabel = assignedNumbers.length > 1
    ? `Rooms ${assignedNumbers.join(', ')}`
    : assignedNumbers.length === 1
      ? `Room ${assignedNumbers[0]}`
      : 'Unassigned';
  return {
    id: b.id,
    guestId: b.guestId || '',
    guestName: guestFullName || b.guestName || 'Guest',
    roomId: b.roomId || '',
    roomNumber: roomNumberLabel,
    roomType: b.roomType?.name || b.room?.roomType?.name || 'Standard',
    checkIn: b.checkInDate ? new Date(b.checkInDate).toLocaleDateString() : '',
    checkOut: b.checkOutDate ? new Date(b.checkOutDate).toLocaleDateString() : '',
    status: b.status || 'PENDING',
    total: Number(b.totalPrice ?? b.total) || 0,
    specialRequests: b.specialRequests || '',
    createdAt: b.createdAt ? new Date(b.createdAt).toLocaleDateString() : '',
  };
}

function formatTimeAgo(date: Date): string {
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function mapServiceRequestToNotification(req: any, timeOverride?: string): NotificationItem {
  const guestName = req?.guest
    ? `${req.guest.firstName || ''} ${req.guest.lastName || ''}`.trim()
    : 'Guest';
  const rawDesc = String(req?.description || '').trim();
  const subjectMatch = rawDesc.match(/^\[([^\]]+)\]\s*([\s\S]*)$/);
  const fallbackSubject = subjectMatch ? subjectMatch[1].trim() : 'Website Inquiry';
  const fallbackMessage = subjectMatch ? subjectMatch[2].trim() : rawDesc;

  const inquiry = req?.contactInquiry || (req?.guest?.email
    ? {
        name: guestName || 'Website Visitor',
        email: req.guest.email,
        phone: req.guest.phone || null,
        subject: fallbackSubject,
        message: fallbackMessage,
        source: 'WEBSITE',
        repliedAt: null,
        repliedBy: null,
      }
    : null);

  const isContact = Boolean(inquiry && inquiry.email);
  const serviceLabel = String(req?.serviceType || 'CONCIERGE').replace(/_/g, ' ');

  return {
    id: `n-sr-${req?.id || Date.now()}`,
    serviceRequestId: req?.id,
    title: isContact
      ? `${inquiry.subject || 'Contact Message'} — ${inquiry.name}`
      : `New ${serviceLabel}`,
    description: isContact
      ? inquiry.message || fallbackMessage
      : `${guestName}: ${rawDesc.slice(0, 120)}`,
    time:
      timeOverride ||
      (req?.createdAt ? formatTimeAgo(new Date(req.createdAt)) : 'Just now'),
    type: isContact ? 'contact' : 'system',
    source: isContact ? 'portfolio' : 'system',
    isRead: req?.status === 'COMPLETED',
    ...(isContact
      ? {
          contactInquiry: {
            name: inquiry.name || guestName || 'Website Visitor',
            email: inquiry.email,
            phone: inquiry.phone || req?.guest?.phone || null,
            subject: inquiry.subject || fallbackSubject,
            message: inquiry.message || fallbackMessage,
            source: inquiry.source || 'WEBSITE',
            serviceType: req?.serviceType,
            status: req?.status || 'PENDING',
            repliedAt: inquiry.repliedAt || null,
            repliedBy: inquiry.repliedBy || null,
          },
        }
      : {}),
  };
}

function parseOperatingHours(raw?: string | null): HotelProfileConfig['operatingHours'] {
  if (!raw) return DEFAULT_OPERATING_HOURS;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // non-JSON legacy string
  }
  return DEFAULT_OPERATING_HOURS;
}

function parseLanguages(codes?: string[] | null): HotelProfileConfig['languages'] {
  const enabledSet = new Set(Array.isArray(codes) && codes.length > 0 ? codes : ['en']);
  return SUPPORTED_LANGUAGES.map((l) => ({
    ...l,
    isEnabled: enabledSet.has(l.code),
    isDefault: l.code === 'en',
  }));
}

function AppInner() {
  const { isAuthenticated, isLoading, user: currentUser } = useAuth();
  const [activeScreen, setActiveScreen] = useState<ScreenType>('live-orders');
  const [collapsedSidebar, setCollapsedSidebar] = useState<boolean>(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);

  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);

  // Core data state (populated solely from PostgreSQL backend)
  const [orders, setOrders] = useState<Order[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<CategoryInfo[]>([]);
  const [tables, setTables] = useState<TableQR[]>([]);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [roomTypes, setRoomTypes] = useState<RoomTypeConfig[]>([]);
  const [theme, setTheme] = useState<ThemeConfig>(DEFAULT_THEME);
  const [hotelProfile, setHotelProfile] = useState<HotelProfileConfig>(EMPTY_HOTEL_PROFILE);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [locations, setLocations] = useState<LocationQR[]>([]);
  const [familyPlans, setFamilyPlans] = useState<FamilyPlanItem[]>([]);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isOrdersPaused, setIsOrdersPaused] = useState<boolean>(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState<boolean>(false);

  // Fetch all data on auth
  const fetchAllData = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const [
        ordersRes,
        categoriesRes,
        itemsRes,
        tablesRes,
        roomsRes,
        roomTypesRes,
        hotelRes,
        staffRes,
        departmentsRes,
        stationsRes,
        bookingsRes,
        guestsRes,
        rolesRes,
        locationsRes,
        familyPlansRes,
        serviceRequestsRes,
      ] = await Promise.allSettled([
        apiRequest<any[]>('/api/admin/orders'),
        apiRequest<any[]>('/api/admin/menu/categories'),
        apiRequest<any[]>('/api/admin/menu/items'),
        apiRequest<any[]>('/api/admin/tables'),
        apiRequest<any[]>('/api/admin/rooms').catch(() => []),
        apiRequest<any[]>('/api/admin/rooms/types').catch(() => []),
        apiRequest<any>('/api/admin/hotel'),
        apiRequest<any[]>('/api/admin/auth/staff'),
        apiRequest<any[]>('/api/admin/departments').catch(() => []),
        apiRequest<any[]>('/api/admin/stations').catch(() => []),
        apiRequest<any[]>('/api/admin/bookings').catch(() => []),
        apiRequest<any[]>('/api/admin/guests').catch(() => []),
        apiRequest<any[]>('/api/admin/auth/roles').catch(() => []),
        apiRequest<any[]>('/api/admin/tables/locations').catch(() => []),
        apiRequest<any[]>('/api/admin/family-plans').catch(() => []),
        apiRequest<any[]>('/api/admin/service-requests?status=PENDING,ACCEPTED,IN_PROGRESS').catch(() => []),
      ]);

      if (ordersRes.status === 'fulfilled') {
        setOrders(ordersRes.value.map(mapApiOrder).reverse());
      }
      if (categoriesRes.status === 'fulfilled') {
        setCategories(categoriesRes.value.map(mapApiCategory));
      }
      if (itemsRes.status === 'fulfilled') {
        setMenuItems(itemsRes.value.map(mapApiMenuItem));
      }
      if (tablesRes.status === 'fulfilled') {
        setTables(tablesRes.value.map(mapApiTable));
      }
      if (roomsRes.status === 'fulfilled' && Array.isArray(roomsRes.value)) {
        setRooms(
          roomsRes.value.map((r: any) => ({
            id: r.id,
            number: r.number,
            floor: r.floor ?? null,
            status: r.status || 'READY',
            roomTypeId: r.roomTypeId || r.roomType?.id || '',
            roomTypeName: r.roomType?.name || 'Room',
            basePrice: Number(r.roomType?.basePrice) || 0,
          }))
        );
      }
      if (roomTypesRes.status === 'fulfilled' && Array.isArray(roomTypesRes.value)) {
        setRoomTypes(
          roomTypesRes.value.map((rt: any) => ({
            id: rt.id,
            name: rt.name,
            description: rt.description || '',
            basePrice: Number(rt.basePrice) || 0,
            maxCapacity: Number(rt.maxCapacity) || 2,
            bedType: rt.bedType || 'King',
            sizeSqm: rt.sizeSqm ?? undefined,
            amenities: Array.isArray(rt.amenities) ? rt.amenities : [],
            images: Array.isArray(rt.images) ? rt.images : [],
            isActive: rt.isActive !== false,
            sortOrder: rt.sortOrder ?? 0,
            roomCount: rt.roomCount ?? 0,
          }))
        );
      }
      if (hotelRes.status === 'fulfilled' && hotelRes.value) {
        const h = hotelRes.value;
        setHotelProfile({
          hotelName: h.name || '',
          slogan: h.description || '',
          logoUrl: h.logoUrl || '',
          menuBaseUrl: h.menuBaseUrl || '',
          primaryAddress: h.address || '',
          officialWebsite: h.contactEmail || '',
          operatingHours: parseOperatingHours(h.operatingHours),
          contactInfo: {
            reservationsPhone: h.contactPhone || '',
            conciergeEmail: h.contactEmail || '',
            emergencyManager: '',
            socialHandle: '',
          },
          languages: parseLanguages(h.languages),
        });
        if (h.theme) {
          setTheme({
            primaryColor: h.theme.primaryColor || '#D4AF37',
            backgroundColor: h.theme.backgroundColor || '#F8FAFC',
            primaryFont: h.theme.fontFamily || 'Inter (Default)',
            guestMenuLogo: h.name || '',
            layoutTemplate: (h.theme.templateId as any) || 'luxury-cards',
            restaurantName: h.name || '',
            tagline: 'Digital Guest Menu',
          });
        }
      }
      if (staffRes.status === 'fulfilled') {
        setUsers(staffRes.value.map(mapApiStaff));
      }
      if (departmentsRes.status === 'fulfilled') {
        setDepartments(
          departmentsRes.value.map((d: any) => ({
            id: d.id,
            name: d.name,
            code: d.code || '',
            description: d.description || '',
            isActive: d.isActive !== false,
            stationCount: d._count?.stations || 0,
          }))
        );
      }
      if (stationsRes.status === 'fulfilled') {
        setStations(
          stationsRes.value.map((s: any) => ({
            id: s.id,
            name: s.name,
            code: s.code || '',
            departmentId: s.departmentId || '',
            departmentName: s.department?.name || '',
            isOnline: s.status === 'ONLINE',
            lastSeen: s.lastSeenAt ? formatTimeAgo(new Date(s.lastSeenAt)) : 'Never',
            deviceInfo: s.deviceIdentifier || undefined,
          }))
        );
      }
      if (bookingsRes.status === 'fulfilled') {
        setBookings(bookingsRes.value.map(mapApiBooking));
      }
      if (guestsRes.status === 'fulfilled') {
        setGuests(
          guestsRes.value.map((g: any) => ({
            id: g.id,
            name: `${g.firstName || ''} ${g.lastName || ''}`.trim() || g.name || 'Guest',
            email: g.email || '',
            phone: g.phone || '',
            isVip: g.isVip === true,
            bookingsCount: g._count?.bookings || (g.bookings ? g.bookings.length : 0),
            createdAt: g.createdAt ? new Date(g.createdAt).toLocaleDateString() : '',
            bookings: (g.bookings || []).map(mapApiBooking),
          }))
        );
      }
      if (rolesRes.status === 'fulfilled') {
        setRoles(
          rolesRes.value.map((r: any) => ({
            id: r.id,
            name: r.name,
            description: r.description || '',
            isSystem: r.isSystem === true,
            permissionCount: r.permissions?.length || r.permissionCount || 0,
            permissions: (r.permissions || []).map((p: any) => ({
              id: p.id || `${p.resource}:${p.action}`,
              resource: p.resource,
              action: p.action,
              description: p.description || `${p.action} ${p.resource}`,
            })),
          }))
        );
      }
      if (locationsRes.status === 'fulfilled') {
        setLocations(locationsRes.value || []);
      }
      if (familyPlansRes.status === 'fulfilled') {
        setFamilyPlans(familyPlansRes.value || []);
      }
      if (serviceRequestsRes.status === 'fulfilled' && Array.isArray(serviceRequestsRes.value)) {
        const contactItems = serviceRequestsRes.value
          .filter((sr: any) => sr?.contactInquiry?.email || sr?.guest?.email)
          .slice(0, 20)
          .map((sr: any) => mapServiceRequestToNotification(sr));
        if (contactItems.length > 0) {
          setNotifications((prev) => {
            const existingIds = new Set(prev.map((n) => n.serviceRequestId).filter(Boolean));
            const additions = contactItems.filter(
              (item) => item.serviceRequestId && !existingIds.has(item.serviceRequestId)
            );
            return additions.length > 0 ? [...prev, ...additions] : prev;
          });
        }
      }
    } catch {
      // handled per request
    }
  }, [isAuthenticated]);

  const refreshTableQrUrls = useCallback(
    async (nextBaseUrl?: string | null) => {
      if (!isAuthenticated) return;
      if (nextBaseUrl !== undefined) {
        setHotelProfile((prev) => ({ ...prev, menuBaseUrl: nextBaseUrl || '' }));
      }
      try {
        const [tablesRes, locationsRes] = await Promise.all([
          apiRequest<any[]>('/api/admin/tables'),
          apiRequest<any[]>('/api/admin/tables/locations').catch(() => []),
        ]);
        setTables(tablesRes.map(mapApiTable));
        if (Array.isArray(locationsRes)) {
          setLocations(locationsRes);
        }
      } catch {
        // ignore transient refresh failures
      }
    },
    [isAuthenticated]
  );

  const refreshMenuData = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const [categoriesRes, itemsRes] = await Promise.all([
        apiRequest<any[]>('/api/admin/menu/categories'),
        apiRequest<any[]>('/api/admin/menu/items'),
      ]);
      setCategories(categoriesRes.map(mapApiCategory));
      setMenuItems(itemsRes.map(mapApiMenuItem));
    } catch {
      // ignore transient socket refresh errors
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchAllData();
      connectSocket(getAuthToken() || undefined);
    }
  }, [isAuthenticated, fetchAllData]);

  // Set default screen based on role after login (respecting kiosk lock on reload)
  useEffect(() => {
    if (!currentUser) return;
    if (sessionStorage.getItem('hotel_kds_locked') === '1') {
      setActiveScreen('live-orders');
      return;
    }
    if (sessionStorage.getItem('hotel_bar_kds_locked') === '1') {
      setActiveScreen('bar');
      return;
    }
    const dept = (currentUser as any).department || currentUser.role;
    switch (dept) {
      case 'OWNER':
      case 'MANAGER':
        setActiveScreen('command-center');
        break;
      case 'KITCHEN':
      case 'WAITER':
      default:
        setActiveScreen('live-orders');
    }
  }, [currentUser?.id]);

  // Socket.IO listeners
  useEffect(() => {
    const socket = getSocket();

    const handleNewOrder = (order: any) => {
      setOrders((prev) => [mapApiOrder(order), ...prev]);
      if (soundEnabled) playKitchenChime();
      setNotifications((prev) => [
        {
          id: `n-${Date.now()}`,
          title: `New Order #${order.orderNumber || order.id.slice(-6).toUpperCase()}`,
          description: `${order.locationName || order.table?.number || 'Guest'} placed a paid order`,
          time: 'Just now',
          type: 'order' as const,
          source: 'orders' as const,
          isRead: false,
          orderId: order.id,
        },
        ...prev,
      ]);
    };

    const handleOrderUpdate = (order: any) => {
      setOrders((prev) => {
        const idx = prev.findIndex((o) => o.id === order.id);
        const mapped = mapApiOrder(order);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = mapped;
          return next;
        }
        return [mapped, ...prev];
      });
      if (order.status === 'READY' && soundEnabled) {
        playKitchenChime();
      }
    };

    const handleMenuUpdate = () => {
      refreshMenuData();
    };

    const handleTableUrlsUpdate = (payload?: { menuBaseUrl?: string | null }) => {
      refreshTableQrUrls(payload?.menuBaseUrl);
    };

    const handleBookingUpdated = (booking: any) => {
      const mapped = mapApiBooking(booking);
      setBookings((prev) => {
        const exists = prev.some((b) => b.id === mapped.id);
        return exists ? prev.map((b) => (b.id === mapped.id ? mapped : b)) : [mapped, ...prev];
      });
      setNotifications((prev) => [
        {
          id: `n-bk-${Date.now()}`,
          title: `Reservation: ${mapped.guestName}`,
          description: `${mapped.roomType} — ${mapped.status}`,
          time: 'Just now',
          type: 'system' as const,
          source: 'system' as const,
          isRead: false,
        },
        ...prev,
      ]);
      if (soundEnabled) playKitchenChime();
    };

    const handleServiceInquiry = (req: any) => {
      const nextNotif = mapServiceRequestToNotification(req, 'Just now');
      setNotifications((prev) => {
        if (nextNotif.serviceRequestId && prev.some((n) => n.serviceRequestId === nextNotif.serviceRequestId)) {
          return prev;
        }
        return [nextNotif, ...prev];
      });
      if (soundEnabled) playKitchenChime();
    };

    const handleServiceInquiryUpdated = (req: any) => {
      if (!req?.id) return;
      setNotifications((prev) =>
        prev.map((n) => {
          if (n.serviceRequestId !== req.id) return n;
          const updatedNotif = mapServiceRequestToNotification(req, n.time);
          return {
            ...updatedNotif,
            isRead: n.isRead || req.status === 'COMPLETED',
          };
        })
      );
    };

    const handleRoomsUpdated = async () => {
      try {
        const [roomsRes, roomTypesRes] = await Promise.all([
          apiRequest<any[]>('/api/admin/rooms'),
          apiRequest<any[]>('/api/admin/rooms/types'),
        ]);
        setRooms(
          roomsRes.map((r: any) => ({
            id: r.id,
            number: r.number,
            floor: r.floor ?? null,
            status: r.status || 'READY',
            roomTypeId: r.roomTypeId || r.roomType?.id || '',
            roomTypeName: r.roomType?.name || 'Room',
            basePrice: Number(r.roomType?.basePrice) || 0,
          }))
        );
        setRoomTypes(
          roomTypesRes.map((rt: any) => ({
            id: rt.id,
            name: rt.name,
            description: rt.description || '',
            basePrice: Number(rt.basePrice) || 0,
            maxCapacity: Number(rt.maxCapacity) || 2,
            bedType: rt.bedType || 'King',
            sizeSqm: rt.sizeSqm ?? undefined,
            amenities: Array.isArray(rt.amenities) ? rt.amenities : [],
            images: Array.isArray(rt.images) ? rt.images : [],
            isActive: rt.isActive !== false,
            sortOrder: rt.sortOrder ?? 0,
            roomCount: rt.roomCount ?? 0,
          }))
        );
      } catch {
        // ignore
      }
    };

    socket.on('order:new', handleNewOrder);
    socket.on('order:updated', handleOrderUpdate);
    socket.on('menu:updated', handleMenuUpdate);
    socket.on('tables:urls-updated', handleTableUrlsUpdate);
    socket.on('booking:updated', handleBookingUpdated);
    socket.on('service_request:new', handleServiceInquiry);
    socket.on('service_request:updated', handleServiceInquiryUpdated);
    socket.on('rooms:updated', handleRoomsUpdated);

    return () => {
      socket.off('order:new', handleNewOrder);
      socket.off('order:updated', handleOrderUpdate);
      socket.off('menu:updated', handleMenuUpdate);
      socket.off('tables:urls-updated', handleTableUrlsUpdate);
      socket.off('booking:updated', handleBookingUpdated);
      socket.off('service_request:new', handleServiceInquiry);
      socket.off('service_request:updated', handleServiceInquiryUpdated);
      socket.off('rooms:updated', handleRoomsUpdated);
    };
  }, [soundEnabled, refreshMenuData, refreshTableQrUrls]);

  // Order Handlers
  const handleUpdateOrderStatus = async (orderId: string, nextStatus: OrderStatus) => {
    const apiStatus = reverseStatusMap[nextStatus];
    if (!apiStatus) return;

    try {
      await apiRequest(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: { status: apiStatus },
      });
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id === orderId) {
            return {
              ...o,
              status: nextStatus,
              startedTimeAgo: nextStatus === 'preparing' ? 'Just started' : o.startedTimeAgo,
              timeCompleted:
                nextStatus === 'completed'
                  ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                  : o.timeCompleted,
            };
          }
          return o;
        })
      );

      if (nextStatus === 'ready') {
        if (soundEnabled) playKitchenChime();
        const targetOrder = orders.find((o) => o.id === orderId);
        if (targetOrder) {
          setNotifications((prev) => [
            {
              id: `n-${Date.now()}`,
              title: `Order #${targetOrder.orderNumber} Ready`,
              description: `${targetOrder.tableNumber} is ready for pickup.`,
              time: 'Just now',
              type: 'kitchen',
              source: 'kitchen',
              isRead: false,
              orderId,
            },
            ...prev,
          ]);
        }
      }
    } catch {
      fetchAllData();
    }
  };

  const handleToggleItemPrep = (orderId: string, itemId: string) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id === orderId) {
          return {
            ...o,
            items: o.items.map((i) =>
              i.id === itemId ? { ...i, prepChecked: !i.prepChecked } : i
            ),
          };
        }
        return o;
      })
    );
  };

  // Menu Handlers
  const handleToggleMenuAvailability = async (itemId: string) => {
    const item = menuItems.find((i) => i.id === itemId);
    if (!item) return;
    const newAvail = !item.isAvailable;

    setMenuItems((prev) =>
      prev.map((i) =>
        i.id === itemId ? { ...i, isAvailable: newAvail, isSoldOut: !newAvail } : i
      )
    );

    try {
      await apiRequest(`/api/admin/menu/items/${itemId}/availability`, {
        method: 'PATCH',
        body: { isAvailable: newAvail },
      });
    } catch {
      fetchAllData();
    }
  };

  const handleSaveMenuItem = async (itemData: Partial<MenuItem> & { id?: string }) => {
    const cat =
      categories.find((c) => c.id === itemData.categoryId) ||
      categories.find((c) => c.name === itemData.category) ||
      categories[0];

    const sanitizedGroups = Array.isArray(itemData.customizationGroups)
      ? itemData.customizationGroups
          .map((g) => ({
            name: String(g.name || '').trim(),
            isRequired: Boolean(g.isRequired),
            allowMultiple: Boolean(g.allowMultiple),
            options: (g.options || [])
              .map((o) => ({
                label: String(o.label || '').trim(),
                priceDelta: Number(o.priceDelta) || 0,
              }))
              .filter((o) => o.label.length > 0),
          }))
          .filter((g) => g.name.length > 0)
      : undefined;

    const payload: Record<string, any> = {
      name: itemData.name,
      price: Number(itemData.price) || 0,
      description: itemData.description || '',
      imageUrl: itemData.image === undefined ? undefined : itemData.image || null,
      categoryId: cat?.id,
      departmentId: itemData.departmentId === undefined ? undefined : itemData.departmentId || null,
      isAvailable: itemData.isAvailable !== false,
      isChefSpecial: Boolean(itemData.isChefSpecial),
      dietaryTags: Array.isArray(itemData.allergens) ? itemData.allergens : [],
      sortOrder: typeof itemData.sortOrder === 'number' ? Math.trunc(itemData.sortOrder) : 0,
      ...(typeof itemData.prepTimeMins === 'number' && !Number.isNaN(itemData.prepTimeMins)
        ? { prepTimeMins: Math.max(0, Math.trunc(itemData.prepTimeMins)) }
        : {}),
      ...(sanitizedGroups !== undefined ? { customizationGroups: sanitizedGroups } : {}),
    };

    if (itemData.id) {
      try {
        const res = await apiRequest<any>(`/api/admin/menu/items/${itemData.id}`, {
          method: 'PATCH',
          body: payload,
        });
        setMenuItems((prev) => prev.map((i) => (i.id === itemData.id ? mapApiMenuItem(res) : i)));
      } catch {
        refreshMenuData();
      }
    } else if (cat?.id) {
      try {
        const res = await apiRequest<any>('/api/admin/menu/items', {
          method: 'POST',
          body: payload,
        });
        setMenuItems((prev) => [mapApiMenuItem(res), ...prev]);
      } catch {
        refreshMenuData();
      }
    }
  };

  const handleDeleteMenuItem = async (itemId: string) => {
    setMenuItems((prev) => prev.filter((i) => i.id !== itemId));
    try {
      await apiRequest(`/api/admin/menu/items/${itemId}`, { method: 'DELETE' });
    } catch {
      refreshMenuData();
    }
  };

  const handleAddCategory = async (categoryName: string) => {
    try {
      const res = await apiRequest<any>('/api/admin/menu/categories', {
        method: 'POST',
        body: { name: categoryName, sortOrder: categories.length },
      });
      setCategories((prev) => [...prev, mapApiCategory(res)]);
    } catch {
      refreshMenuData();
    }
  };

  const handleUpdateCategory = async (
    categoryId: string,
    data: { name?: string; isActive?: boolean; sortOrder?: number }
  ) => {
    try {
      const res = await apiRequest<any>(`/api/admin/menu/categories/${categoryId}`, {
        method: 'PATCH',
        body: data,
      });
      setCategories((prev) => prev.map((c) => (c.id === categoryId ? mapApiCategory(res) : c)));
      await refreshMenuData();
    } catch {
      refreshMenuData();
    }
  };

  const handleDeleteCategory = async (categoryId: string) => {
    try {
      await apiRequest(`/api/admin/menu/categories/${categoryId}`, { method: 'DELETE' });
      setCategories((prev) => prev.filter((c) => c.id !== categoryId));
      await refreshMenuData();
    } catch {
      refreshMenuData();
    }
  };

  // Hotel Profile & Theme Persistence
  const handleSaveProfile = async (prof: HotelProfileConfig) => {
    const cleanMenuBaseUrl = prof.menuBaseUrl?.trim()
      ? prof.menuBaseUrl.trim().replace(/\/+$/, '')
      : null;
    const updated = await apiRequest<any>('/api/admin/hotel', {
      method: 'PATCH',
      body: {
        name: prof.hotelName,
        description: prof.slogan,
        logoUrl: prof.logoUrl || null,
        menuBaseUrl: cleanMenuBaseUrl,
        address: prof.primaryAddress,
        contactEmail: prof.contactInfo.conciergeEmail || prof.officialWebsite || '',
        contactPhone: prof.contactInfo.reservationsPhone,
        operatingHours: JSON.stringify(prof.operatingHours),
        languages: prof.languages.filter((l) => l.isEnabled).map((l) => l.code),
      },
    });
    setHotelProfile({
      ...prof,
      hotelName: updated?.name || prof.hotelName,
      menuBaseUrl: updated?.menuBaseUrl || '',
    });
    await refreshTableQrUrls(updated?.menuBaseUrl ?? cleanMenuBaseUrl);
  };

  const handleSaveTheme = async (themeToSave: ThemeConfig) => {
    await apiRequest('/api/admin/hotel/theme', {
      method: 'PUT',
      body: {
        templateId: themeToSave.layoutTemplate,
        primaryColor: themeToSave.primaryColor,
        backgroundColor: themeToSave.backgroundColor,
        fontFamily: themeToSave.primaryFont,
      },
    });
    setTheme(themeToSave);
  };

  // Table QR Handlers
  const handleAddTable = async (
    tableNumber: string,
    zone: TableQR['zone'],
    details?: { locationType?: string; floor?: number | null; capacity?: number | null }
  ) => {
    try {
      const res = await apiRequest<any>('/api/admin/tables', {
        method: 'POST',
        body: {
          number: tableNumber,
          zone,
          locationType: details?.locationType || 'RESTAURANT_TABLE',
          floor: details?.floor ?? null,
          capacity: details?.capacity ?? null,
        },
      });
      setTables((prev) => [...prev, mapApiTable(res)]);
    } catch {
      fetchAllData();
    }
  };

  // Family Plan Handlers
  const handleCreateFamilyPlan = async (payload: {
    familyName: string;
    code?: string;
    packageName: string;
    stayDays: number;
    discountPercent: number;
    contactPhone?: string;
    contactEmail?: string;
    expiresAt?: string;
    notes?: string;
  }) => {
    const created = await apiRequest<FamilyPlanItem>('/api/admin/family-plans', {
      method: 'POST',
      body: payload,
    });
    setFamilyPlans((prev) => [created, ...prev]);
  };

  const handleToggleFamilyPlan = async (id: string, isActive: boolean) => {
    const updated = await apiRequest<FamilyPlanItem>(`/api/admin/family-plans/${id}`, {
      method: 'PATCH',
      body: { isActive },
    });
    setFamilyPlans((prev) => prev.map((p) => (p.id === id ? updated : p)));
  };

  const handleDeleteFamilyPlan = async (id: string) => {
    await apiRequest(`/api/admin/family-plans/${id}`, { method: 'DELETE' });
    setFamilyPlans((prev) => prev.filter((p) => p.id !== id));
  };

  const handleToggleTableStatus = async (tableId: string) => {
    const target = tables.find((t) => t.id === tableId);
    if (!target) return;
    const nextIsActive = target.status !== 'Active';

    setTables((prev) =>
      prev.map((t) =>
        t.id === tableId ? { ...t, status: nextIsActive ? 'Active' : 'Inactive' } : t
      )
    );
    try {
      const res = await apiRequest<any>(`/api/admin/tables/${tableId}`, {
        method: 'PATCH',
        body: { isActive: nextIsActive },
      });
      setTables((prev) => prev.map((t) => (t.id === tableId ? mapApiTable(res) : t)));
    } catch {
      fetchAllData();
    }
  };

  const handleDeleteTable = async (tableId: string) => {
    setTables((prev) => prev.filter((t) => t.id !== tableId));
    try {
      await apiRequest(`/api/admin/tables/${tableId}`, { method: 'DELETE' });
    } catch {
      fetchAllData();
    }
  };

  const handleRegenerateQR = async (tableId: string) => {
    try {
      const res = await apiRequest<any>(`/api/admin/tables/${tableId}/regenerate`, { method: 'POST' });
      setTables((prev) => prev.map((t) => (t.id === tableId ? mapApiTable(res) : t)));
    } catch {
      fetchAllData();
    }
  };

  // Staff Handlers
  const handleAddUser = async (userData: Omit<UserProfile, 'id' | 'lastLogin'>) => {
    try {
      const roleMap: Record<string, string> = {
        Kitchen: 'KITCHEN',
        Manager: 'MANAGER',
        Waiter: 'WAITER',
        Sommelier: 'KITCHEN',
        Host: 'WAITER',
      };
      const res = await apiRequest<any>('/api/admin/auth/staff', {
        method: 'POST',
        body: {
          name: userData.name,
          email: userData.email,
          password: 'TemporaryPass1!',
          role: roleMap[userData.role] || 'KITCHEN',
        },
      });
      setUsers((prev) => [mapApiStaff(res), ...prev]);
    } catch {
      fetchAllData();
    }
  };

  const handleToggleUserStatus = async (userId: string) => {
    const user = users.find((u) => u.id === userId);
    if (!user) return;
    const newStatus = user.status === 'Active' ? 'Inactive' : 'Active';
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, status: newStatus as any } : u))
    );
    try {
      await apiRequest(`/api/admin/auth/staff/${userId}`, {
        method: 'PATCH',
        body: { isActive: newStatus === 'Active' },
      });
    } catch {
      fetchAllData();
    }
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      await apiRequest(`/api/admin/auth/staff/${userId}`, {
        method: 'PATCH',
        body: { isActive: false },
      });
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, status: 'Inactive' } : u)));
    } catch {
      fetchAllData();
    }
  };

  // Department Handlers
  const handleAddDepartment = async (dept: Omit<Department, 'id' | 'stationCount'>) => {
    try {
      const res = await apiRequest<any>('/api/admin/departments', {
        method: 'POST',
        body: { name: dept.name, code: dept.code, description: dept.description },
      });
      setDepartments((prev) => [
        ...prev,
        {
          id: res.id,
          name: res.name,
          code: res.code || '',
          description: res.description || '',
          isActive: res.isActive !== false,
          stationCount: res._count?.stations || 0,
        },
      ]);
    } catch {
      fetchAllData();
    }
  };

  const handleEditDepartment = async (id: string, data: Partial<Department>) => {
    setDepartments((prev) => prev.map((d) => (d.id === id ? { ...d, ...data } : d)));
    try {
      await apiRequest(`/api/admin/departments/${id}`, { method: 'PATCH', body: data });
    } catch {
      fetchAllData();
    }
  };

  const handleToggleDepartment = async (id: string) => {
    const dept = departments.find((d) => d.id === id);
    if (!dept) return;
    setDepartments((prev) => prev.map((d) => (d.id === id ? { ...d, isActive: !d.isActive } : d)));
    try {
      await apiRequest(`/api/admin/departments/${id}`, {
        method: 'PATCH',
        body: { isActive: !dept.isActive },
      });
    } catch {
      fetchAllData();
    }
  };

  const handleDeleteDepartment = async (id: string) => {
    setDepartments((prev) => prev.filter((d) => d.id !== id));
    try {
      await apiRequest(`/api/admin/departments/${id}`, { method: 'DELETE' });
    } catch {
      fetchAllData();
    }
  };

  // Station Handlers
  const handleAddStation = async (data: Omit<Station, 'id' | 'lastSeen'>) => {
    try {
      const res = await apiRequest<any>('/api/admin/stations', {
        method: 'POST',
        body: { name: data.name, code: data.code, departmentId: data.departmentId },
      });
      setStations((prev) => [
        ...prev,
        {
          id: res.id,
          name: res.name,
          code: res.code,
          departmentId: res.departmentId,
          departmentName: res.department?.name || data.departmentName,
          isOnline: res.status === 'ONLINE',
          lastSeen: 'Never',
        },
      ]);
    } catch {
      fetchAllData();
    }
  };

  const handleEditStation = async (id: string, data: Partial<Station>) => {
    setStations((prev) => prev.map((s) => (s.id === id ? { ...s, ...data } : s)));
    try {
      await apiRequest(`/api/admin/stations/${id}`, { method: 'PATCH', body: data });
    } catch {
      fetchAllData();
    }
  };

  const handleDeleteStation = async (id: string) => {
    setStations((prev) => prev.filter((s) => s.id !== id));
    try {
      await apiRequest(`/api/admin/stations/${id}`, { method: 'DELETE' });
    } catch {
      fetchAllData();
    }
  };

  // Room & RoomType Handlers (synced live with Portfolio website)
  const handleSaveRoomType = async (data: Partial<RoomTypeConfig> & { id?: string }) => {
    if (data.id) {
      await apiRequest(`/api/admin/rooms/types/${data.id}`, {
        method: 'PATCH',
        body: {
          name: data.name,
          description: data.description,
          basePrice: data.basePrice,
          maxCapacity: data.maxCapacity,
          bedType: data.bedType,
          sizeSqm: data.sizeSqm,
          amenities: data.amenities,
          images: data.images,
        },
      });
    } else {
      await apiRequest('/api/admin/rooms/types', {
        method: 'POST',
        body: {
          name: data.name,
          description: data.description,
          basePrice: data.basePrice,
          maxCapacity: data.maxCapacity,
          bedType: data.bedType,
          sizeSqm: data.sizeSqm,
          amenities: data.amenities || [],
          images: data.images || [],
        },
      });
    }
    await fetchAllData();
  };

  const handleCreateRoom = async (data: { roomTypeId: string; number: string; floor?: number }) => {
    await apiRequest('/api/admin/rooms', { method: 'POST', body: data });
    await fetchAllData();
  };

  const handleUpdateRoomStatus = async (roomId: string, status: string) => {
    await apiRequest(`/api/admin/rooms/${roomId}/status`, {
      method: 'PATCH',
      body: { status },
    });
    await fetchAllData();
  };

  // Booking Handlers
  const handleUpdateBookingStatus = async (id: string, status: BookingStatus) => {
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status } : b)));
    try {
      await apiRequest(`/api/admin/bookings/${id}/status`, { method: 'PATCH', body: { status } });
    } catch {
      fetchAllData();
    }
  };

  const handleAddBooking = async (data: {
    guestId: string;
    roomId: string;
    roomTypeId: string;
    totalPrice: number;
    checkIn: string;
    checkOut: string;
    specialRequests: string;
  }) => {
    try {
      const res = await apiRequest<any>('/api/admin/bookings', {
        method: 'POST',
        body: {
          guestId: data.guestId,
          roomId: data.roomId,
          roomTypeId: data.roomTypeId,
          checkInDate: new Date(`${data.checkIn}T14:00:00Z`).toISOString(),
          checkOutDate: new Date(`${data.checkOut}T11:00:00Z`).toISOString(),
          totalPrice: data.totalPrice,
          specialRequests: data.specialRequests || undefined,
        },
      });
      setBookings((prev) => [mapApiBooking(res), ...prev]);
    } catch {
      fetchAllData();
    }
  };

  // Guest Handlers
  const handleAddGuest = async (data: Omit<Guest, 'id' | 'bookingsCount' | 'createdAt' | 'bookings'>) => {
    const parts = data.name.trim().split(/\s+/);
    const firstName = parts[0] || 'Guest';
    const lastName = parts.slice(1).join(' ') || '-';
    try {
      const res = await apiRequest<any>('/api/admin/guests', {
        method: 'POST',
        body: {
          firstName,
          lastName,
          email: data.email || null,
          phone: data.phone || null,
          isVip: data.isVip,
        },
      });
      setGuests((prev) => [
        {
          id: res.id,
          name: `${res.firstName} ${res.lastName}`.trim(),
          email: res.email || '',
          phone: res.phone || '',
          isVip: res.isVip === true,
          bookingsCount: 0,
          createdAt: res.createdAt ? new Date(res.createdAt).toLocaleDateString() : '',
          bookings: [],
        },
        ...prev,
      ]);
    } catch {
      fetchAllData();
    }
  };

  const handleEditGuest = async (id: string, data: Partial<Guest>) => {
    const parts = (data.name || '').trim().split(/\s+/);
    const firstName = parts[0] || undefined;
    const lastName = parts.slice(1).join(' ') || undefined;
    setGuests((prev) => prev.map((g) => (g.id === id ? { ...g, ...data } : g)));
    try {
      await apiRequest(`/api/admin/guests/${id}`, {
        method: 'PATCH',
        body: {
          ...(firstName ? { firstName } : {}),
          ...(lastName ? { lastName } : {}),
          ...(data.email !== undefined ? { email: data.email || null } : {}),
          ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
          ...(data.isVip !== undefined ? { isVip: data.isVip } : {}),
        },
      });
    } catch {
      fetchAllData();
    }
  };

  // Role Handlers
  const handleCreateRole = async (data: Omit<Role, 'id' | 'permissionCount' | 'permissions'>) => {
    try {
      const res = await apiRequest<any>('/api/admin/auth/roles', {
        method: 'POST',
        body: { name: data.name, description: data.description },
      });
      setRoles((prev) => [
        ...prev,
        { id: res.id, name: res.name, description: res.description || '', isSystem: false, permissionCount: 0, permissions: [] },
      ]);
    } catch {
      fetchAllData();
    }
  };

  const handleUpdateRolePermissions = async (roleId: string, permissionIds: string[]) => {
    try {
      await apiRequest(`/api/admin/auth/roles/${roleId}/permissions`, {
        method: 'PATCH',
        body: { permissionIds },
      });
      fetchAllData();
    } catch {
      fetchAllData();
    }
  };

  const handleDeleteRole = async () => {
    // System roles and backend role deletion require explicit backend endpoint support
    fetchAllData();
  };

  const newOrdersCount = orders.filter((o) => o.status === 'new').length;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex flex-col items-center justify-center gap-3 text-[#162436] text-sm font-semibold">
        <img src="/logo.svg" alt="Dembel View International Hotel" className="w-16 h-16 rounded-2xl bg-white p-1.5 object-contain shadow-md border border-[#DCE2EA]" />
        <span>Loading Dembel View Operations...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F4F6F9] text-[#0F172A] font-['Plus_Jakarta_Sans',sans-serif]">
      {/* Desktop & Collapsible Sidebar */}
      <div className="hidden lg:block">
        <Sidebar
          activeScreen={activeScreen}
          onSelectScreen={setActiveScreen}
          collapsed={collapsedSidebar}
          onToggleCollapse={() => setCollapsedSidebar(!collapsedSidebar)}
          pendingOrdersCount={newOrdersCount}
          onOpenAuth={() => setIsAuthOpen(true)}
          isLoggedIn={isAuthenticated}
        />
      </div>

      {/* Mobile Drawer Sidebar */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden bg-[#162436]/60 backdrop-blur-sm animate-fadeIn">
          <div className="w-64 h-full bg-[#162436]">
            <Sidebar
              activeScreen={activeScreen}
              onSelectScreen={(s) => {
                setActiveScreen(s);
                setMobileSidebarOpen(false);
              }}
              collapsed={false}
              onToggleCollapse={() => setMobileSidebarOpen(false)}
              pendingOrdersCount={newOrdersCount}
              onOpenAuth={() => {
                setIsAuthOpen(true);
                setMobileSidebarOpen(false);
              }}
              isLoggedIn={isAuthenticated}
            />
          </div>
          <div
            className="flex-1 h-full"
            onClick={() => setMobileSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main App Canvas */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Navbar */}
        <TopNavbar
          activeScreen={activeScreen}
          currentUser={currentUser!}
          notifications={notifications}
          onOpenNotifications={() => setIsNotificationsOpen(true)}
          onOpenAuth={() => setIsAuthOpen(true)}
          onToggleMobileSidebar={() => setMobileSidebarOpen(true)}
          soundEnabled={soundEnabled}
          onToggleSound={() => setSoundEnabled(!soundEnabled)}
        />

        {/* Screen Router */}
        <main className="flex-1 flex flex-col overflow-hidden relative">
          {activeScreen === 'command-center' && <ExecutiveCommandCenter />}

          {activeScreen === 'front-desk' && <FrontDeskScreen />}

          {activeScreen === 'housekeeping' && <HousekeepingScreen />}

          {activeScreen === 'rooms' && (
            <RoomsScreen
              roomTypes={roomTypes}
              rooms={rooms}
              onSaveRoomType={handleSaveRoomType}
              onCreateRoom={handleCreateRoom}
              onUpdateRoomStatus={handleUpdateRoomStatus}
            />
          )}

          {activeScreen === 'bar' && <BarScreen />}

          {activeScreen === 'live-orders' && (
            <LiveOrdersScreen
              orders={orders}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onToggleItemPrep={handleToggleItemPrep}
              isPaused={isOrdersPaused}
              onTogglePause={() => setIsOrdersPaused(!isOrdersPaused)}
              onRefreshOrders={fetchAllData}
            />
          )}

          {activeScreen === 'dashboard' && (
            <DashboardScreen
              orders={orders}
              menuItems={menuItems}
              onNavigateToMenu={() => setActiveScreen('menu')}
            />
          )}

          {activeScreen === 'menu' && (
            <MenuScreen
              categories={categories}
              menuItems={menuItems}
              departments={departments}
              onToggleAvailability={handleToggleMenuAvailability}
              onSaveMenuItem={handleSaveMenuItem}
              onDeleteMenuItem={handleDeleteMenuItem}
              onAddCategory={handleAddCategory}
              onUpdateCategory={handleUpdateCategory}
              onDeleteCategory={handleDeleteCategory}
            />
          )}

          {activeScreen === 'theme' && (
            <ThemeScreen
              theme={theme}
              onUpdateTheme={(newTheme) => setTheme((prev) => ({ ...prev, ...newTheme }))}
              onSaveTheme={handleSaveTheme}
              menuItems={menuItems}
            />
          )}

          {activeScreen === 'qr-codes' && (
            <QrCodeScreen
              tables={tables}
              locations={locations}
              hotelName={hotelProfile.hotelName || 'Dembel View International Hotel'}
              menuBaseUrl={hotelProfile.menuBaseUrl}
              onOpenSettings={() => setActiveScreen('settings')}
              onAddTable={handleAddTable}
              onToggleTableStatus={handleToggleTableStatus}
              onRegenerateQR={handleRegenerateQR}
              onDeleteTable={handleDeleteTable}
            />
          )}

          {activeScreen === 'staff' && (
            <StaffScreen
              users={users}
              currentUser={currentUser!}
              onAddUser={handleAddUser}
              onToggleUserStatus={handleToggleUserStatus}
              onDeleteUser={handleDeleteUser}
            />
          )}

          {activeScreen === 'settings' && (
            <SettingsScreen
              hotelProfile={hotelProfile}
              onSaveProfile={handleSaveProfile}
            />
          )}

          {activeScreen === 'departments' && (
            <DepartmentsScreen
              departments={departments}
              onAddDepartment={handleAddDepartment}
              onEditDepartment={handleEditDepartment}
              onToggleDepartment={handleToggleDepartment}
              onDeleteDepartment={handleDeleteDepartment}
            />
          )}

          {activeScreen === 'stations' && (
            <StationsScreen
              stations={stations}
              departments={departments}
              onAddStation={handleAddStation}
              onEditStation={handleEditStation}
              onDeleteStation={handleDeleteStation}
            />
          )}

          {activeScreen === 'bookings' && (
            <BookingsScreen
              bookings={bookings}
              guests={guests}
              rooms={rooms}
              onUpdateBookingStatus={handleUpdateBookingStatus}
              onAddBooking={handleAddBooking}
              onAddGuest={handleAddGuest}
              onEditGuest={handleEditGuest}
            />
          )}

          {activeScreen === 'family-plans' && (
            <FamilyPlansScreen
              plans={familyPlans}
              onCreatePlan={handleCreateFamilyPlan}
              onTogglePlanStatus={handleToggleFamilyPlan}
              onDeletePlan={handleDeleteFamilyPlan}
            />
          )}

          {activeScreen === 'roles' && (
            <RolesScreen
              roles={roles}
              onCreateRole={handleCreateRole}
              onUpdateRolePermissions={handleUpdateRolePermissions}
              onDeleteRole={handleDeleteRole}
            />
          )}

          {activeScreen === 'hr-payroll' && <HrPayrollScreen />}
        </main>
      </div>

      {/* Global Modals & Drawers */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        currentUser={currentUser!}
        hotelName={hotelProfile.hotelName || 'Hotel Admin'}
      />

      <NotificationDrawer
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        notifications={notifications}
        hotelName={hotelProfile.hotelName || 'Hotel Admin'}
        onMarkAsRead={(id) => {
          setNotifications((prev) =>
            prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
          );
        }}
        onMarkAllRead={() => {
          setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        }}
        onClearAll={() => setNotifications([])}
        onSelectOrder={() => {
          setActiveScreen('live-orders');
        }}
        onReplyInquiryEmail={async (notification, payload) => {
          if (!notification.serviceRequestId) {
            throw new Error('Missing inquiry reference ID');
          }
          const res = await apiRequest<{
            deliveredVia: 'smtp' | 'dev_preview';
            recipientEmail: string;
            subject: string;
            serviceRequest: any;
          }>(`/api/admin/service-requests/${notification.serviceRequestId}/reply-email`, {
            method: 'POST',
            body: {
              subject: payload.subject,
              message: payload.message,
              recipientEmail: notification.contactInquiry?.email,
            },
          });
          setNotifications((prev) =>
            prev.map((n) =>
              n.id === notification.id
                ? {
                    ...n,
                    isRead: true,
                    contactInquiry: n.contactInquiry
                      ? {
                          ...n.contactInquiry,
                          status: res.serviceRequest?.status || 'COMPLETED',
                          repliedAt:
                            res.serviceRequest?.contactInquiry?.repliedAt ||
                            new Date().toISOString(),
                          repliedBy:
                            res.serviceRequest?.contactInquiry?.repliedBy ||
                            currentUser?.name ||
                            'Admin',
                        }
                      : undefined,
                  }
                : n
            )
          );
          return res;
        }}
      />
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppInner />
    </AuthProvider>
  );
}

export default App;
