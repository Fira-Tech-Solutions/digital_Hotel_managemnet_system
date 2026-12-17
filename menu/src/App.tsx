import { useState, useEffect, useCallback, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ShoppingBag, ArrowRight, Clock } from 'lucide-react';
import { Header } from './components/Header';
import { BottomNav, TabType } from './components/BottomNav';
import { LandingView } from './components/LandingView';
import { ExploreView } from './components/ExploreView';
import { DishDetailModal } from './components/DishDetailModal';
import { CartView } from './components/CartView';
import { OrdersView } from './components/OrdersView';
import { ConciergeView } from './components/ConciergeView';
import { FilterModal } from './components/FilterModal';
import { SidebarDrawer } from './components/SidebarDrawer';
import { TableModal } from './components/TableModal';
import { PaymentCallbackView } from './components/PaymentCallbackView';
import { AgentConciergeDrawer } from './components/AgentConciergeDrawer';
import { MENU_ITEMS } from './data/menuData';
import {
  Dish,
  CartItem,
  Order,
  ConciergeRequest,
  DietaryTag,
  OrderStatusStep,
  TimelineStep,
  ApiCustomizationRef,
  ScannedLocation,
  FamilyPlan,
} from './types';
import {
  getPublicMenu,
  createOrder as apiCreateOrder,
  getOrderStatus,
  resolveTable,
  verifyFamilyPlan,
  initializeChapaPayment,
  PaymentStatusResult,
  ApiCategory,
  ApiMenuItem,
  ApiOrder,
} from './lib/api';
import { trackOrder, untrackOrder, getSocket, connectSocket, disconnectSocket } from './lib/socket';

const DIETARY_MAP: Record<string, DietaryTag> = {
  VEGETARIAN: 'VG',
  VEGAN: 'V',
  GLUTEN_FREE: 'GF',
  SPICY: 'SIGNATURE',
  NUT_FREE: 'NF',
  HALAL: 'DF',
};

const CATEGORY_NAME_MAP: Record<string, string> = {
  starters: 'starters',
  mains: 'mains',
  'wine cellar': 'wine',
  wine: 'wine',
  desserts: 'desserts',
  cocktails: 'cocktails',
  beverages: 'cocktails',
};

function mapCategoryName(name: string): string {
  const lower = name.toLowerCase().trim();
  return CATEGORY_NAME_MAP[lower] || lower;
}

function mapApiDish(item: ApiMenuItem, categoryName: string): Dish {
  const dietaryTags: DietaryTag[] = (item.dietaryTags || [])
    .map((t) => DIETARY_MAP[t])
    .filter(Boolean) as DietaryTag[];

  const apiCustomizations: ApiCustomizationRef[] = (item.customizationGroups || []).map(
    (g) => ({
      groupId: g.id,
      groupName: g.name,
      isRequired: g.isRequired,
      allowMultiple: g.allowMultiple,
      options: g.options.map((o) => ({
        id: o.id,
        label: o.label,
        priceDelta: Number(o.priceDelta),
      })),
    })
  );

  // Derive cutSizes from customization groups that look like size/portion/cut
  let cutSizes: Dish['cutSizes'] = undefined;
  const sizeGroup = (item.customizationGroups || []).find(
    (g) =>
      g.name.toLowerCase().includes('size') ||
      g.name.toLowerCase().includes('portion') ||
      g.name.toLowerCase().includes('cut') ||
      g.name.toLowerCase().includes('glass') ||
      g.name.toLowerCase().includes('bottle')
  );
  if (sizeGroup && sizeGroup.options.length > 0) {
    cutSizes = sizeGroup.options.map((o) => ({
      id: o.id,
      name: o.label,
      extraPrice: Number(o.priceDelta),
    }));
  }

  // Derive cooking temps from preparation/customization groups
  let cookingTemps: string[] | undefined = undefined;
  const tempGroup = (item.customizationGroups || []).find(
    (g) =>
      g.name.toLowerCase().includes('temp') ||
      g.name.toLowerCase().includes('preparation') ||
      g.name.toLowerCase().includes('cook') ||
      g.name.toLowerCase().includes('doneness')
  );
  if (tempGroup && tempGroup.options.length > 0) {
    cookingTemps = tempGroup.options.map((o) => o.label);
  }

  return {
    id: item.id,
    name: item.name,
    description: item.description || '',
    longDescription: item.description || '',
    price: Number(item.price),
    category: mapCategoryName(categoryName) as any,
    image: item.imageUrl || 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1200&q=85',
    dietaryTags: dietaryTags.length > 0 ? dietaryTags : undefined,
    cutSizes,
    cookingTemps,
    prepTimeMins: typeof item.prepTimeMins === 'number' ? item.prepTimeMins : null,
    departmentName: item.department?.name || undefined,
    isPopular: item.isChefSpecial,
    apiCustomizations: apiCustomizations.length > 0 ? apiCustomizations : undefined,
  };
}

function mapApiCategoriesToDishes(categories: ApiCategory[]): {
  dishes: Dish[];
  categoryList: { id: string; name: string }[];
} {
  const dishes: Dish[] = [];
  const categoryList: { id: string; name: string }[] = [];

  for (const cat of categories) {
    const catId = mapCategoryName(cat.name);
    categoryList.push({ id: catId, name: cat.name });
    for (const item of cat.items) {
      dishes.push(mapApiDish(item, cat.name));
    }
  }

  return { dishes, categoryList };
}

const STATUS_MAP: Record<string, OrderStatusStep> = {
  PENDING: 'received',
  ACCEPTED: 'accepted',
  PREPARING: 'preparing',
  READY: 'ready',
  OUT_FOR_DELIVERY: 'ready',
  SERVED: 'served',
  COMPLETED: 'served',
  CANCELLED: 'received',
  REJECTED: 'received',
};

function buildTimelineFromApi(order: {
  status: string;
  createdAt: string;
  acceptedAt?: string;
  preparingAt?: string;
  readyAt?: string;
  servedAt?: string;
}): TimelineStep[] {
  const fmt = (d?: string) => {
    if (!d) return '';
    const dt = new Date(d);
    return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  };

  const currentStatus = STATUS_MAP[order.status] || 'received';
  const steps: OrderStatusStep[] = ['received', 'accepted', 'preparing', 'ready'];
  const currentIdx = steps.indexOf(currentStatus);

  const timeForStep = (step: OrderStatusStep): string => {
    switch (step) {
      case 'received': return fmt(order.createdAt);
      case 'accepted': return fmt(order.acceptedAt);
      case 'preparing': return fmt(order.preparingAt);
      case 'ready': return fmt(order.readyAt);
      case 'served': return fmt(order.servedAt);
      default: return '';
    }
  };

  const subtitleForStep = (step: OrderStatusStep): string => {
    switch (step) {
      case 'received': return 'Order submitted to kitchen';
      case 'accepted': return 'Sourcing ingredients & prep';
      case 'preparing': return 'Binchotan charcoal searing';
      case 'ready': return 'Table delivery by head waiter';
      default: return '';
    }
  };

  return steps.map((step, idx) => ({
    step,
    title: step === 'received' ? 'Received' :
           step === 'accepted' ? 'Accepted by Chef' :
           step === 'preparing' ? 'Preparing' : 'Ready to Serve',
    subtitle: subtitleForStep(step),
    time: idx <= currentIdx ? timeForStep(step) : undefined,
    completed: idx < currentIdx,
    active: idx === currentIdx,
  }));
}

function mapApiOrderToOrder(
  apiOrder: ApiOrder,
  tableNumber: string,
  suiteNumber: string,
  paymentMeta?: { txRef?: string; chapaReference?: string | null; paymentMethod?: string | null }
): Order {
  const subtotal = Number(apiOrder.subtotal);
  const discountAmount = Number(apiOrder.discountAmount || 0);
  const total = Number(apiOrder.totalAmount ?? apiOrder.total);
  const vatAmount = apiOrder.vatAmount !== undefined ? Number(apiOrder.vatAmount) : 0;
  const serviceCharge =
    apiOrder.serviceCharge !== undefined
      ? Number(apiOrder.serviceCharge)
      : Math.max(0, total - Math.max(0, subtotal - discountAmount) - vatAmount);

  return {
    id: apiOrder.id,
    createdAt: (() => {
      const d = new Date(apiOrder.createdAt);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    })(),
    tableNumber: apiOrder.locationName || apiOrder.table?.number || tableNumber,
    suiteNumber,
    items: apiOrder.items.map((item, idx) => ({
      cartId: item.id || `item-${idx}`,
      dish: {
        id: item.id,
        name: item.nameSnapshot,
        description: '',
        price: Number(item.priceSnapshot),
        category: 'mains' as const,
        image: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1200&q=85',
      },
      quantity: item.quantity,
      specialInstructions: item.itemNotes || undefined,
      unitPrice: Number(item.priceSnapshot),
    })),
    subtotal,
    discountAmount,
    familyPlanCode: apiOrder.familyPlanCode || undefined,
    serviceCharge,
    vatAmount,
    total,
    currency: apiOrder.currency || 'ETB',
    paymentStatus: apiOrder.paymentStatus,
    txRef: paymentMeta?.txRef,
    chapaReference: paymentMeta?.chapaReference || undefined,
    paymentMethod: paymentMeta?.paymentMethod || undefined,
    specialRequests: apiOrder.notes || 'None provided',
    status: STATUS_MAP[apiOrder.status] || 'received',
    estimatedMinutes: '15-20 minutes',
    timeline: buildTimelineFromApi(apiOrder),
  };
}

function getInitialTab(): TabType {
  try {
    const params = new URLSearchParams(window.location.search);
    const requested = (params.get('tab') || params.get('view') || '').toLowerCase();
    if (
      requested === 'landing' ||
      requested === 'explore' ||
      requested === 'cart' ||
      requested === 'orders' ||
      requested === 'concierge'
    ) {
      return requested;
    }
    if (params.get('embed') === '1') {
      return 'explore';
    }
  } catch {
    // ignore URL parsing errors
  }
  return 'landing';
}

function navigateToCheckout(url: string) {
  try {
    if (window.top && window.top !== window.self) {
      window.top.location.href = url;
      return;
    }
  } catch {
    const opened = window.open(url, '_top');
    if (opened) return;
  }
  window.location.href = url;
}

export default function App() {
  const [currentTab, setCurrentTab] = useState<TabType>(() => getInitialTab());
  const [scannedLocation, setScannedLocation] = useState<ScannedLocation | null>(null);
  const [familyPlan, setFamilyPlan] = useState<FamilyPlan | null>(null);
  const [familyPlanError, setFamilyPlanError] = useState<string | null>(null);

  const hasScannedQr = Boolean(scannedLocation?.tableId);
  const tableId = scannedLocation?.tableId || null;
  const tableNumber = scannedLocation?.label || 'Scan QR';
  const suiteNumber = scannedLocation?.zone || scannedLocation?.area || 'Table / Room';

  const [selectedDish, setSelectedDish] = useState<Dish | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [selectedDietaryTags, setSelectedDietaryTags] = useState<DietaryTag[]>([]);
  const [priceSort, setPriceSort] = useState<'all' | 'under50' | 'under100' | 'high'>('all');

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isTableModalOpen, setIsTableModalOpen] = useState(false);

  const [menuDishes, setMenuDishes] = useState<Dish[]>(MENU_ITEMS);
  const [menuCategories, setMenuCategories] = useState<{ id: string; name: string }[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [menuError, setMenuError] = useState<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartPulseKey, setCartPulseKey] = useState(0);
  const [addedToast, setAddedToast] = useState<{
    id: number;
    dishName: string;
    quantity: number;
  } | null>(null);
  const [currentOrder, setCurrentOrder] = useState<Order | null>(null);
  const [guestSessionId, setGuestSessionId] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentCallbackTxRef, setPaymentCallbackTxRef] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('tx_ref') || params.get('trx_ref') || null;
  });

  const [conciergeRequests, setConciergeRequests] = useState<ConciergeRequest[]>([]);

  const trackedOrderIdRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const mainScrollRef = useRef<HTMLElement | null>(null);

  const isAnyModalOpen =
    isDetailModalOpen || isFilterModalOpen || isDrawerOpen || isTableModalOpen;

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const fetchMenu = useCallback(async (silent = false) => {
    if (!silent) setMenuLoading(true);
    setMenuError(null);
    try {
      const res = await getPublicMenu();
      if (res.success && Array.isArray(res.data)) {
        const { dishes, categoryList } = mapApiCategoriesToDishes(res.data);
        setMenuDishes(dishes);
        setMenuCategories(categoryList);
        setSelectedDish((prev) => {
          if (!prev) return prev;
          const updated = dishes.find((d) => d.id === prev.id) || null;
          if (!updated) {
            setIsDetailModalOpen(false);
          }
          return updated;
        });
      }
    } catch (err: any) {
      setMenuError(err.message || 'Failed to load menu');
    } finally {
      if (!silent) setMenuLoading(false);
    }
  }, []);

  // Fetch menu on mount and stay synced live via Socket.IO without page reload
  useEffect(() => {
    fetchMenu();
    const socket = connectSocket();
    const handleMenuUpdated = () => {
      fetchMenu(true);
    };
    socket.on('menu:updated', handleMenuUpdated);
    return () => {
      socket.off('menu:updated', handleMenuUpdated);
    };
  }, [fetchMenu]);

  // Restore saved table/cart context when returning from Chapa checkout
  useEffect(() => {
    if (!paymentCallbackTxRef) return;
    try {
      const raw = sessionStorage.getItem('adama_chapa_pending');
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.scannedLocation) setScannedLocation(saved.scannedLocation);
      if (saved.familyPlan) setFamilyPlan(saved.familyPlan);
      if (saved.guestSessionId) setGuestSessionId(saved.guestSessionId);
      if (Array.isArray(saved.cart)) setCart(saved.cart);
    } catch {
      // ignore invalid session storage
    }
  }, [paymentCallbackTxRef]);

  // Resolve QR token from URL (/t/:qrToken or ?token=... / ?qr=...) or re-verify active local session
  useEffect(() => {
    let cancelled = false;
    const pathMatch = window.location.pathname.match(/^\/t\/([^/]+)\/?$/);
    const params = new URLSearchParams(window.location.search);
    const tokenFromUrl = pathMatch?.[1] || params.get('token') || params.get('qr');

    let tokenToResolve = tokenFromUrl;
    if (!tokenToResolve) {
      try {
        const savedRaw = localStorage.getItem('adama_scanned_location');
        if (savedRaw) {
          const parsed = JSON.parse(savedRaw);
          if (parsed?.qrToken) tokenToResolve = parsed.qrToken;
        }
      } catch {
        // ignore storage errors
      }
    }

    if (!tokenToResolve) return;

    resolveTable(tokenToResolve)
      .then((res) => {
        if (!cancelled && res.success && res.data) {
          const d = res.data;
          const resolved: ScannedLocation = {
            tableId: d.tableId,
            locationId: d.locationId,
            qrToken: tokenToResolve!,
            tableNumber: d.tableNumber,
            label: d.label || `Table ${d.tableNumber}`,
            locationType: d.locationType,
            floor: d.floor ?? null,
            roomNumber: d.roomNumber ?? null,
            zone: d.zone ?? null,
            area: d.area ?? null,
            capacity: d.capacity ?? null,
            hotelName: d.hotel?.name || 'Adama Hotel',
          };
          setScannedLocation(resolved);
          try {
            localStorage.setItem('adama_scanned_location', JSON.stringify(resolved));
          } catch {
            // ignore
          }
          if (tokenFromUrl) {
            setCurrentTab('explore');
          }
        }
      })
      .catch(() => {
        // Invalid or deactivated QR token — clear stale session so browse-only mode applies
        if (!cancelled) {
          setScannedLocation(null);
          try {
            localStorage.removeItem('adama_scanned_location');
          } catch {
            // ignore
          }
        }
      });

    return () => { cancelled = true; };
  }, []);

  // Re-verify saved Family Plan code if present on device (never unlocks prices without QR scan)
  useEffect(() => {
    let cancelled = false;
    try {
      const savedCode = localStorage.getItem('adama_family_plan_code');
      if (!savedCode) return;
      verifyFamilyPlan(savedCode)
        .then((res) => {
          if (!cancelled && res.success && res.data) {
            setFamilyPlan(res.data);
          }
        })
        .catch(() => {
          try {
            localStorage.removeItem('adama_family_plan_code');
          } catch {
            // ignore
          }
        });
    } catch {
      // ignore
    }
    return () => { cancelled = true; };
  }, []);

  // Socket listener for order updates (socket connects lazily when tracking an order)
  useEffect(() => {
    const socket = getSocket();

    const handleOrderUpdate = (data: any) => {
      if (!trackedOrderIdRef.current) return;
      if (data.id === trackedOrderIdRef.current) {
        const mapped = mapApiOrderToOrder(data, tableNumber, suiteNumber);
        setCurrentOrder(mapped);
      }
    };

    socket.on('order:updated', handleOrderUpdate);
    return () => {
      socket.off('order:updated', handleOrderUpdate);
    };
  }, [tableNumber, suiteNumber]);

  // Cleanup socket tracking & toast timer on unmount
  useEffect(() => {
    return () => {
      if (trackedOrderIdRef.current) {
        untrackOrder(trackedOrderIdRef.current);
      }
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      disconnectSocket();
    };
  }, []);

  // Dismiss added-to-cart reminder banner once user enters Cart
  useEffect(() => {
    if (currentTab === 'cart' && addedToast) {
      setAddedToast(null);
    }
  }, [currentTab, addedToast]);

  // Reset scroll position when switching tabs or entering payment callback
  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [currentTab, paymentCallbackTxRef]);

  const handleOpenDish = (dish: Dish) => {
    setSelectedDish(dish);
    setIsDetailModalOpen(true);
  };

  const handleAddToCart = (item: CartItem) => {
    if (!hasScannedQr) {
      setIsTableModalOpen(true);
      return;
    }
    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (i) =>
          i.dish.id === item.dish.id &&
          i.selectedCutSize?.id === item.selectedCutSize?.id &&
          i.selectedTemp === item.selectedTemp &&
          i.specialInstructions === item.specialInstructions
      );

      if (existingIdx > -1) {
        const updated = [...prev];
        updated[existingIdx].quantity += item.quantity;
        return updated;
      }
      return [...prev, item];
    });

    const eventId = Date.now();
    setCartPulseKey((k) => k + 1);
    setAddedToast({
      id: eventId,
      dishName: item.dish.name,
      quantity: item.quantity,
    });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setAddedToast((prev) => (prev?.id === eventId ? null : prev));
    }, 4500);
  };

  const handleUpdateCartQuantity = (cartId: string, newQuantity: number) => {
    if (newQuantity <= 0) {
      setCart((prev) => prev.filter((i) => i.cartId !== cartId));
    } else {
      setCart((prev) =>
        prev.map((i) => (i.cartId === cartId ? { ...i, quantity: newQuantity } : i))
      );
    }
  };

  const handleRemoveCartItem = (cartId: string) => {
    setCart((prev) => prev.filter((i) => i.cartId !== cartId));
  };

  const handleSubmitOrder = async (specialRequests: string, customerEmail?: string) => {
    if (cart.length === 0) return;
    setPaymentError(null);

    if (!tableId) {
      setPaymentError('Please scan your table or room QR code before proceeding to Chapa payment.');
      setIsTableModalOpen(true);
      return;
    }

    const apiItems = cart.map((item) => ({
      menuItemId: item.dish.id,
      quantity: item.quantity,
      itemNotes: item.specialInstructions || undefined,
      optionIds: item.selectedOptionIds || [],
    }));

    try {
      const orderRes = await apiCreateOrder({
        tableId,
        notes: specialRequests || undefined,
        familyPlanCode: familyPlan?.code,
        items: apiItems,
      });

      if (!orderRes.success || !orderRes.data) {
        throw new Error('Could not create order for payment');
      }

      const initRes = await initializeChapaPayment({
        orderId: orderRes.data.id,
        orderType: 'DINING_ORDER',
        customerEmail,
        customerName: tableNumber,
      });

      if (!initRes.success || !initRes.data?.checkoutUrl) {
        throw new Error('Could not initialize Chapa checkout');
      }

      try {
        sessionStorage.setItem(
          'adama_chapa_pending',
          JSON.stringify({
            orderId: orderRes.data.id,
            txRef: initRes.data.txRef,
            guestSessionId: orderRes.data.guestSessionId || null,
            scannedLocation,
            familyPlan,
            cart,
          })
        );
      } catch {
        // ignore storage quota errors
      }

      navigateToCheckout(initRes.data.checkoutUrl);
    } catch (err: any) {
      setPaymentError(err.message || 'Payment initialization failed. Please try again.');
    }
  };

  const handlePaymentVerified = useCallback(
    (result: PaymentStatusResult) => {
      if (result.order) {
        const mappedOrder = mapApiOrderToOrder(
          result.order,
          result.order.table?.number ? `Table ${result.order.table.number}` : tableNumber,
          suiteNumber,
          {
            txRef: result.txRef,
            chapaReference: result.chapaReference,
            paymentMethod: result.paymentMethod,
          }
        );
        setCurrentOrder(mappedOrder);
        setGuestSessionId(result.order.guestSessionId || null);
        trackedOrderIdRef.current = result.order.id;
        trackOrder(result.order.id);
      }
      setCart([]);
      setPaymentError(null);
      try {
        sessionStorage.removeItem('adama_chapa_pending');
      } catch {
        // ignore
      }
    },
    [tableNumber, suiteNumber]
  );

  const handleRetryChapaPayment = async (orderId: string) => {
    setPaymentError(null);
    try {
      const initRes = await initializeChapaPayment({
        orderId,
        orderType: 'DINING_ORDER',
        customerName: tableNumber,
      });
      if (initRes.success && initRes.data?.checkoutUrl) {
        navigateToCheckout(initRes.data.checkoutUrl);
      }
    } catch (err: any) {
      setPaymentError(err.message || 'Unable to retry Chapa payment');
    }
  };

  const handleAdvanceOrderStatus = async () => {
    // If we have a real order, try to fetch latest status
    if (currentOrder && trackedOrderIdRef.current && guestSessionId) {
      try {
        const res = await getOrderStatus(trackedOrderIdRef.current, guestSessionId);
        if (res.success && res.data) {
          const mapped = mapApiOrderToOrder(res.data, tableNumber, suiteNumber);
          setCurrentOrder(mapped);
          return;
        }
      } catch {
        // Fall through to local simulation
      }
    }

    // Local simulation fallback
    if (!currentOrder) return;
    const steps: OrderStatusStep[] = ['received', 'accepted', 'preparing', 'ready', 'served'];
    const currentIdx = steps.indexOf(currentOrder.status);
    const nextIdx = (currentIdx + 1) % steps.length;
    const nextStatus = steps[nextIdx];

    const updatedTimeline: TimelineStep[] = currentOrder.timeline.map((item, idx) => {
      if (idx < nextIdx) {
        return { ...item, completed: true, active: false };
      } else if (idx === nextIdx) {
        return { ...item, completed: false, active: true };
      } else {
        return { ...item, completed: false, active: false };
      }
    });

    setCurrentOrder({
      ...currentOrder,
      status: nextStatus,
      timeline: updatedTimeline,
    });
  };

  const handleSendConcierge = (type: string, title: string, details?: string) => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const newReq: ConciergeRequest = {
      id: `req-${Date.now()}`,
      type,
      title,
      details,
      status: 'sent',
      timestamp: timeStr,
    };
    setConciergeRequests((prev) => [...prev, newReq]);
  };

  const handleLocationResolved = useCallback((loc: ScannedLocation) => {
    setScannedLocation(loc);
    setPaymentError(null);
    try {
      localStorage.setItem('adama_scanned_location', JSON.stringify(loc));
    } catch {
      // ignore
    }
  }, []);

  const handleApplyFamilyPlan = async (code: string) => {
    setFamilyPlanError(null);
    try {
      const res = await verifyFamilyPlan(code);
      if (res.success && res.data) {
        setFamilyPlan(res.data);
        try {
          localStorage.setItem('adama_family_plan_code', res.data.code);
        } catch {
          // ignore
        }
      }
    } catch (err: any) {
      setFamilyPlanError(err.message || 'Invalid family plan code');
    }
  };

  const handleClearFamilyPlan = () => {
    setFamilyPlan(null);
    setFamilyPlanError(null);
    try {
      localStorage.removeItem('adama_family_plan_code');
    } catch {
      // ignore
    }
  };

  const filteredMenuItems = menuDishes.filter((dish) => {
    if (selectedDietaryTags.length > 0) {
      const hasMatch = selectedDietaryTags.every((t) => dish.dietaryTags?.includes(t));
      if (!hasMatch) return false;
    }
    if (hasScannedQr) {
      if (priceSort === 'under50' && dish.price >= 50) return false;
      if (priceSort === 'under100' && (dish.price < 50 || dish.price > 100)) return false;
      if (priceSort === 'high' && dish.price < 100) return false;
    }
    return true;
  });

  const toggleDietaryTag = (tag: DietaryTag) => {
    setSelectedDietaryTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleResetFilters = () => {
    setSelectedDietaryTags([]);
    setPriceSort('all');
  };

  const handleAgentOrderCreated = useCallback(
    (apiOrder: ApiOrder) => {
      if (!apiOrder?.id) return;
      const mapped = mapApiOrderToOrder(
        apiOrder,
        apiOrder.locationName || apiOrder.table?.number || tableNumber,
        suiteNumber
      );
      setCurrentOrder(mapped);
      if (apiOrder.guestSessionId) {
        setGuestSessionId(apiOrder.guestSessionId);
      }
      trackedOrderIdRef.current = apiOrder.id;
      trackOrder(apiOrder.id);
      setCart([]);
    },
    [tableNumber, suiteNumber]
  );

  const handleSyncCartFromAgent = useCallback(
    (
      syncedItems: Array<{
        menuItemId: string;
        name: string;
        category?: string;
        unitPrice: number;
        quantity: number;
        notes?: string;
        imageUrl?: string | null;
        prepTimeMins?: number | null;
      }>,
      openCheckout: boolean
    ) => {
      if (!Array.isArray(syncedItems) || syncedItems.length === 0) {
        if (openCheckout) setCurrentTab('cart');
        return;
      }

      setCart((prev) => {
        const next = [...prev];
        for (const incoming of syncedItems) {
          const matchedDish = menuDishes.find((d) => d.id === incoming.menuItemId);
          const dish: Dish = matchedDish || {
            id: incoming.menuItemId,
            name: incoming.name,
            description: '',
            price: Number(incoming.unitPrice || 0),
            category: String(incoming.category || 'mains').toLowerCase(),
            image:
              incoming.imageUrl ||
              'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1200&q=85',
            prepTimeMins: incoming.prepTimeMins ?? 15,
          };
          const qty = Math.max(1, Number(incoming.quantity) || 1);
          const existingIdx = next.findIndex(
            (ci) => ci.dish.id === dish.id && (ci.specialInstructions || '') === (incoming.notes || '')
          );
          if (existingIdx > -1) {
            next[existingIdx] = { ...next[existingIdx], quantity: next[existingIdx].quantity + qty };
          } else {
            next.push({
              cartId: `agent-${dish.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              dish,
              quantity: qty,
              unitPrice: dish.price,
              specialInstructions: incoming.notes || undefined,
              selectedOptionIds: [],
            });
          }
        }
        return next;
      });

      setCartPulseKey((k) => k + 1);
      const eventId = Date.now();
      const totalCount = syncedItems.reduce((s, i) => s + (i.quantity || 1), 0);
      setAddedToast({
        id: eventId,
        dishName: 'Added to your order',
        quantity: totalCount,
      });
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => {
        setAddedToast((prev) => (prev?.id === eventId ? null : prev));
      }, 4500);

      if (openCheckout) {
        setCurrentTab('cart');
      }
    },
    [menuDishes]
  );

  return (
    <div className="h-[100dvh] w-full bg-[#090807] text-[#eae5db] flex justify-center overflow-hidden overscroll-none selection:bg-[#d4af37]/30 selection:text-[#f7e096]">
      <div className="w-full max-w-md md:max-w-none h-[100dvh] bg-[#0e0d0b] relative flex flex-col shadow-2xl overflow-hidden border-x border-[#1c1813] md:border-x-0">
        <Header
          currentTab={paymentCallbackTxRef ? 'orders' : currentTab}
          onSelectTab={(tab) => {
            if (paymentCallbackTxRef) {
              setPaymentCallbackTxRef(null);
              window.history.replaceState({}, '', '/');
            }
            setCurrentTab(tab);
          }}
          onOpenDrawer={() => setIsDrawerOpen(true)}
          onOpenCart={() => setCurrentTab('cart')}
          cartCount={cartCount}
          hasActiveOrder={currentOrder !== null}
          tableNumber={tableNumber}
          hasScannedQr={hasScannedQr}
          onTableClick={() => setIsTableModalOpen(true)}
          showCartButton={currentTab === 'explore' && hasScannedQr}
        />

        {/* Animated confirmation banner: item added to cart, not sent to kitchen yet */}
        <AnimatePresence>
          {addedToast && currentTab !== 'landing' && (currentTab !== 'cart' || addedToast.dishName === 'Added to your order') && (
            <motion.div
              key={addedToast.id}
              initial={{ opacity: 0, y: -18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 380, damping: 26 }}
              className="fixed top-20 left-0 right-0 z-40 max-w-md mx-auto md:left-auto md:right-6 md:top-24 md:mx-0 md:w-96 px-4 pointer-events-none"
            >
              <div className="pointer-events-auto p-3 rounded-2xl bg-[#17130f]/95 backdrop-blur-md border border-[#e5be52]/60 shadow-[0_12px_32px_rgba(0,0,0,0.75)] flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-[#e5be52] shrink-0 relative">
                  <ShoppingBag className="w-4 h-4" />
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-400 text-[#0e0d0b] flex items-center justify-center">
                    <Clock className="w-2.5 h-2.5 stroke-[2.5]" />
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-[#f7eedc] truncate">
                    {addedToast.dishName === 'Added to your order'
                      ? `Added to your order (${addedToast.quantity} item${addedToast.quantity > 1 ? 's' : ''})`
                      : `${addedToast.quantity}x ${addedToast.dishName} added to Cart`}
                  </p>
                  <p className="text-[11px] text-amber-300/90 mt-0.5 leading-tight">
                    Not sent yet — open Cart to submit order
                  </p>
                </div>

                <button
                  onClick={() => {
                    setAddedToast(null);
                    setCurrentTab('cart');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#e5be52] hover:bg-[#f3cc5e] active:scale-95 text-[#0e0d0b] text-[11px] font-bold flex items-center gap-1 shrink-0 transition-all shadow-sm"
                >
                  <span>Cart</span>
                  <ArrowRight className="w-3 h-3 stroke-[2.5]" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <main
          ref={mainScrollRef}
          aria-hidden={isAnyModalOpen}
          className={`flex-1 w-full relative ${
            isAnyModalOpen
              ? 'overflow-hidden touch-none pointer-events-none'
              : 'overflow-y-auto overscroll-y-contain touch-pan-y'
          }`}
        >
          {paymentCallbackTxRef ? (
            <PaymentCallbackView
              txRef={paymentCallbackTxRef}
              onPaymentVerified={handlePaymentVerified}
              onTrackOrder={() => {
                setPaymentCallbackTxRef(null);
                window.history.replaceState({}, '', '/');
                setCurrentTab('orders');
              }}
              onBackToCart={() => {
                setPaymentCallbackTxRef(null);
                window.history.replaceState({}, '', '/');
                setCurrentTab('cart');
              }}
              onRetryPayment={handleRetryChapaPayment}
            />
          ) : (
            <>
              {currentTab === 'landing' && (
                <LandingView onViewMenu={() => setCurrentTab('explore')} />
              )}

              {currentTab === 'explore' && (
                <ExploreView
                  dishes={filteredMenuItems}
                  categories={menuCategories}
                  onSelectDish={handleOpenDish}
                  onOpenFilters={() => setIsFilterModalOpen(true)}
                  activeFilterCount={
                    selectedDietaryTags.length + (hasScannedQr && priceSort !== 'all' ? 1 : 0)
                  }
                  hasScannedQr={hasScannedQr}
                  onRequestScanQr={() => setIsTableModalOpen(true)}
                />
              )}

              {currentTab === 'cart' && (
                <CartView
                  cart={cart}
                  onUpdateQuantity={handleUpdateCartQuantity}
                  onRemoveItem={handleRemoveCartItem}
                  onClearCart={() => setCart([])}
                  onSubmitOrder={handleSubmitOrder}
                  onBackToMenu={() => setCurrentTab('explore')}
                  tableNumber={tableNumber}
                  hasScannedQr={hasScannedQr}
                  onRequestScanQr={() => setIsTableModalOpen(true)}
                  familyPlan={familyPlan}
                  onApplyFamilyPlan={handleApplyFamilyPlan}
                  onClearFamilyPlan={handleClearFamilyPlan}
                  familyPlanError={familyPlanError}
                  paymentError={paymentError}
                />
              )}

              {currentTab === 'orders' && (
                <OrdersView
                  order={currentOrder}
                  onOrderMore={() => setCurrentTab('explore')}
                  onAdvanceStatus={handleAdvanceOrderStatus}
                />
              )}

              {currentTab === 'concierge' && (
                <ConciergeView
                  tableNumber={tableNumber}
                  suiteNumber={suiteNumber}
                  requests={conciergeRequests}
                  onSendRequest={handleSendConcierge}
                />
              )}
            </>
          )}
        </main>

        {(currentTab !== 'landing' || paymentCallbackTxRef) && (
          <BottomNav
            activeTab={paymentCallbackTxRef ? 'orders' : currentTab}
            onSelectTab={(tab) => {
              if (paymentCallbackTxRef) {
                setPaymentCallbackTxRef(null);
                window.history.replaceState({}, '', '/');
              }
              setCurrentTab(tab);
            }}
            cartCount={cartCount}
            cartPulseKey={cartPulseKey}
            hasActiveOrder={currentOrder !== null}
          />
        )}

        <DishDetailModal
          dish={selectedDish}
          isOpen={isDetailModalOpen}
          onClose={() => setIsDetailModalOpen(false)}
          onAddToCart={handleAddToCart}
          hasScannedQr={hasScannedQr}
          onRequestScanQr={() => setIsTableModalOpen(true)}
        />

        <FilterModal
          isOpen={isFilterModalOpen}
          onClose={() => setIsFilterModalOpen(false)}
          selectedTags={selectedDietaryTags}
          onToggleTag={toggleDietaryTag}
          onResetFilters={handleResetFilters}
          priceSort={priceSort}
          onSelectPriceSort={setPriceSort}
          showPrices={hasScannedQr}
        />

        <SidebarDrawer
          isOpen={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          onNavigate={(tab) => setCurrentTab(tab)}
          scannedLocation={scannedLocation}
          onOpenTableModal={() => setIsTableModalOpen(true)}
        />

        <TableModal
          isOpen={isTableModalOpen}
          onClose={() => setIsTableModalOpen(false)}
          scannedLocation={scannedLocation}
          onLocationResolved={handleLocationResolved}
        />

        <AgentConciergeDrawer
          hotelName={scannedLocation?.hotelName || 'Adama Grand Hotel'}
          currentTab={currentTab}
          scannedLocation={scannedLocation}
          cart={cart}
          dishes={menuDishes}
          hasScannedQr={hasScannedQr}
          onRequestScanQr={() => setIsTableModalOpen(true)}
          onAddToCart={handleAddToCart}
          onSyncCart={handleSyncCartFromAgent}
          onNavigateTab={(tab) => setCurrentTab(tab)}
          onOrderCreated={handleAgentOrderCreated}
        />
      </div>
    </div>
  );
}
