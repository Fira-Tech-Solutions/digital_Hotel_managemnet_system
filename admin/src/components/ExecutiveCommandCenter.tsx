import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Hotel,
  BedDouble,
  CalendarCheck,
  AlertTriangle,
  CheckCircle2,
  UtensilsCrossed,
  Wrench,
  Activity,
  RefreshCw,
  Bell,
  Search,
  Banknote,
  Monitor,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';

interface DailyPoint {
  date: string;
  day: string;
  count: number;
  revenue: number;
}

interface TopDishStat {
  id: string;
  name: string;
  category: string;
  price: number;
  ordersCount: number;
  revenue: number;
}

interface DashboardData {
  occupancy: {
    totalRooms: number;
    occupiedRooms: number;
    occupancyRate: number;
  };
  tables?: {
    total: number;
    active: number;
  };
  todayOrders: {
    total: number;
    revenue: number;
    active: number;
  };
  avgPrepMinutes?: number | null;
  onTimeRate?: number | null;
  dailySeries?: DailyPoint[];
  topItems?: TopDishStat[];
  activeServiceRequests: number;
  roomStatusSummary: Record<string, number>;
}

interface Room {
  id: string;
  number: string;
  status: string;
  roomType: { name: string; basePrice: string };
  floor: number | null;
}

interface Station {
  id: string;
  name: string;
  code: string;
  status: string;
  lastSeenAt: string | null;
  department: { name: string; code: string };
}

interface Booking {
  id: string;
  guest?: { firstName: string; lastName: string };
  room?: { number: string } | null;
  checkInDate: string;
  checkOutDate: string;
  status: string;
  totalPrice: number;
}

interface ServiceRequest {
  id: string;
  serviceType: string;
  description: string;
  priority: string;
  status: string;
  createdAt: string;
  location: { name: string } | null;
  department: { name: string } | null;
}

function niceAxisMax(val: number): number {
  if (val <= 0) return 100;
  const magnitude = Math.pow(10, Math.floor(Math.log10(val)));
  const normalized = val / magnitude;
  if (normalized <= 1) return magnitude;
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 5) return 5 * magnitude;
  return 10 * magnitude;
}

function formatAxisLabel(val: number): string {
  if (val >= 1000000) return `${(val / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (val >= 1000) return `${(val / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.round(val));
}

export const ExecutiveCommandCenter: React.FC = () => {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  const [chartMetric, setChartMetric] = useState<'revenue' | 'orders'>('revenue');
  const [tableTab, setTableTab] = useState<'dishes' | 'stations' | 'requests'>('dishes');
  const [tableSearch, setTableSearch] = useState('');

  const fetchData = useCallback(async () => {
    try {
      const [dashRes, roomsRes, stationsRes, bookingsRes, srRes] = await Promise.allSettled([
        apiRequest<DashboardData>('/api/admin/reports/dashboard'),
        apiRequest<Room[]>('/api/admin/rooms'),
        apiRequest<Station[]>('/api/admin/stations'),
        apiRequest<Booking[]>('/api/admin/bookings'),
        apiRequest<ServiceRequest[]>('/api/admin/service-requests'),
      ]);
      if (dashRes.status === 'fulfilled') setDashboard(dashRes.value);
      if (roomsRes.status === 'fulfilled') setRooms(roomsRes.value);
      if (stationsRes.status === 'fulfilled') setStations(stationsRes.value);
      if (bookingsRes.status === 'fulfilled') setBookings(bookingsRes.value);
      if (srRes.status === 'fulfilled') setServiceRequests(srRes.value);
    } catch {
      // partial failures handled by Promise.allSettled
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [fetchData]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchData();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  // Derived operational metrics from real DB state
  const totalRooms = dashboard?.occupancy.totalRooms ?? rooms.length;
  const occupiedRooms =
    dashboard?.occupancy.occupiedRooms ?? rooms.filter((r) => r.status === 'OCCUPIED').length;
  const occupancyRate =
    dashboard?.occupancy.occupancyRate ??
    (totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0);

  const todayRevenue = dashboard?.todayOrders.revenue ?? 0;
  const todayTotalOrders = dashboard?.todayOrders.total ?? 0;
  const activeOrders = dashboard?.todayOrders.active ?? 0;

  const openRequests = useMemo(
    () => serviceRequests.filter((sr) => sr.status !== 'COMPLETED'),
    [serviceRequests]
  );
  const pendingSRs = serviceRequests.filter((sr) => sr.status === 'PENDING').length;
  const urgentSRs = openRequests.filter((sr) => sr.priority === 'URGENT').length;

  const arrivals = useMemo(() => {
    const today = new Date().toDateString();
    return bookings.filter(
      (b) =>
        new Date(b.checkInDate).toDateString() === today &&
        (b.status === 'CONFIRMED' || b.status === 'PENDING')
    ).length;
  }, [bookings]);

  const departures = useMemo(() => {
    const today = new Date().toDateString();
    return bookings.filter(
      (b) => new Date(b.checkOutDate).toDateString() === today && b.status === 'CHECKED_IN'
    ).length;
  }, [bookings]);

  const roomStatusCounts = useMemo(() => {
    if (rooms.length === 0 && dashboard?.roomStatusSummary) {
      return dashboard.roomStatusSummary;
    }
    return rooms.reduce((acc, r) => {
      acc[r.status] = (acc[r.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
  }, [rooms, dashboard]);

  const onlineStations = stations.filter((s) => s.status === 'ONLINE').length;
  const offlineStations = stations.filter((s) => s.status !== 'ONLINE').length;

  // 7-day SVG Area Chart calculations
  const dailySeries: DailyPoint[] = dashboard?.dailySeries || [];
  const areaValues = dailySeries.map((d) => (chartMetric === 'revenue' ? d.revenue : d.count));
  const areaMax = niceAxisMax(Math.max(...areaValues, chartMetric === 'revenue' ? 100 : 10));
  const areaPoints = dailySeries.map((d, idx) => {
    const x =
      dailySeries.length <= 1
        ? 352
        : 64 + (idx * (640 - 64)) / (dailySeries.length - 1);
    const val = chartMetric === 'revenue' ? d.revenue : d.count;
    const ratio = areaMax > 0 ? Math.min(1, val / areaMax) : 0;
    const y = 184 - ratio * 160;
    return {
      ...d,
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      value: val,
    };
  });

  const linePath =
    areaPoints.length > 0
      ? areaPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
      : '';
  const areaFillPath =
    areaPoints.length > 0
      ? `${linePath} L ${areaPoints[areaPoints.length - 1].x} 184 L ${areaPoints[0].x} 184 Z`
      : '';

  // Weekly Bar Chart calculations (last 5-7 days of order counts)
  const barSeries = dailySeries.slice(-7);
  const barMax = niceAxisMax(Math.max(...barSeries.map((d) => d.count), 5));

  // Room Status Donut Chart calculations (circumference = 2 * pi * 60 = 377)
  const CIRCUMFERENCE = 377;
  const roomSegments = [
    { key: 'READY', label: 'Ready', color: '#10B981', dotClass: 'bg-emerald-500' },
    { key: 'OCCUPIED', label: 'Occupied', color: '#F59E0B', dotClass: 'bg-amber-500' },
    { key: 'DIRTY', label: 'Dirty', color: '#EF4444', dotClass: 'bg-red-500' },
    { key: 'CLEANING', label: 'Cleaning', color: '#3B82F6', dotClass: 'bg-blue-500' },
    { key: 'MAINTENANCE', label: 'Maintenance', color: '#F97316', dotClass: 'bg-orange-500' },
  ].map((seg) => {
    const count = roomStatusCounts[seg.key] || 0;
    const pct = totalRooms > 0 ? Math.round((count / totalRooms) * 100) : 0;
    return { ...seg, count, pct };
  });

  let cumulativeLen = 0;
  const donutArcs = roomSegments.map((seg) => {
    const len = totalRooms > 0 ? (seg.count / totalRooms) * CIRCUMFERENCE : 0;
    const offset = -cumulativeLen;
    cumulativeLen += len;
    return { ...seg, dashArray: `${len.toFixed(2)} ${CIRCUMFERENCE}`, dashOffset: offset.toFixed(2) };
  });

  // Department Load Progress Bars
  const dirtyRooms = (roomStatusCounts['DIRTY'] || 0) + (roomStatusCounts['CLEANING'] || 0);
  const departmentLoad = [
    {
      name: 'Kitchen Orders',
      icon: UtensilsCrossed,
      metricText: `${activeOrders} active`,
      pct: Math.min(100, Math.round((activeOrders / Math.max(10, todayTotalOrders || 10)) * 100)),
      barClass: activeOrders > 8 ? 'bg-amber-500' : 'bg-emerald-500',
    },
    {
      name: 'Housekeeping',
      icon: BedDouble,
      metricText: `${dirtyRooms}/${totalRooms} rooms`,
      pct: totalRooms > 0 ? Math.round((dirtyRooms / totalRooms) * 100) : 0,
      barClass: dirtyRooms > 3 ? 'bg-amber-500' : 'bg-blue-500',
    },
    {
      name: 'Service Requests',
      icon: Wrench,
      metricText: `${openRequests.length} open`,
      pct: Math.min(100, Math.round((openRequests.length / Math.max(10, serviceRequests.length || 10)) * 100)),
      barClass: urgentSRs > 0 ? 'bg-red-500' : 'bg-purple-500',
    },
    {
      name: 'Terminal Health',
      icon: Monitor,
      metricText: `${onlineStations}/${stations.length} online`,
      pct: stations.length > 0 ? Math.round((onlineStations / stations.length) * 100) : 0,
      barClass: offlineStations > 0 ? 'bg-amber-500' : 'bg-emerald-500',
    },
  ];

  // Filtered Table Data for Row 3 Column 3
  const searchLower = tableSearch.trim().toLowerCase();
  const topDishes = (dashboard?.topItems || []).filter(
    (d) =>
      !searchLower ||
      d.name.toLowerCase().includes(searchLower) ||
      d.category.toLowerCase().includes(searchLower)
  );
  const filteredStations = stations.filter(
    (s) =>
      !searchLower ||
      s.name.toLowerCase().includes(searchLower) ||
      s.department.name.toLowerCase().includes(searchLower)
  );
  const filteredRequests = openRequests.filter(
    (sr) =>
      !searchLower ||
      sr.serviceType.toLowerCase().includes(searchLower) ||
      (sr.description || '').toLowerCase().includes(searchLower) ||
      (sr.location?.name || '').toLowerCase().includes(searchLower)
  );

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#121417] text-slate-100 p-4 sm:p-6 space-y-5">
      {/* Compact Workspace Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            {getGreeting()}, {user?.name?.split(' ')[0] || 'Manager'}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-2.5">
            <span>
              {currentTime.toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              })}
            </span>
            <span className="text-slate-600">•</span>
            <span className="font-mono text-slate-300">
              {currentTime.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: true,
              })}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search filter (mirrors reference header searchbar) */}
          <div className="relative hidden sm:flex items-center w-56">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="Filter dishes, stations..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#16191F] border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors"
            />
          </div>

          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold ${
              urgentSRs > 0 || offlineStations > 0
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full animate-pulse ${
                urgentSRs > 0 || offlineStations > 0 ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
            />
            <span>
              {urgentSRs > 0
                ? `${urgentSRs} Urgent Alert${urgentSRs > 1 ? 's' : ''}`
                : offlineStations > 0
                  ? `${offlineStations} Station Offline`
                  : 'All Systems Operational'}
            </span>
          </div>

          <button
            onClick={handleRefresh}
            aria-label="Refresh metrics"
            className="p-2 rounded-lg bg-[#16191F] border border-slate-800 hover:border-slate-700 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 text-slate-400 ${isRefreshing ? 'animate-spin text-amber-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Row 1: 4 Equal-Height KPI Summary Cards */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
        {/* KPI 1: Today's Revenue (ETB) */}
        <article className="h-full bg-[#16191F] border border-slate-800/90 rounded-xl p-4 shadow-sm flex items-start justify-between gap-2">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
              <Banknote className="w-5 h-5" />
            </div>
            <div className="flex flex-col gap-1 min-w-0 flex-1">
              <span className="text-xs font-medium text-slate-400">Today&apos;s Revenue</span>
              <span className="text-xl font-bold text-white font-mono tabular-nums truncate">
                ETB {todayRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-emerald-400 font-semibold tabular-nums">{todayTotalOrders} paid</span>
                <span className="text-slate-500">orders today</span>
              </div>
            </div>
          </div>
        </article>

        {/* KPI 2: Room Occupancy */}
        <article className="h-full bg-[#16191F] border border-slate-800/90 rounded-xl p-4 shadow-sm flex items-start justify-between gap-2">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
              <BedDouble className="w-5 h-5" />
            </div>
            <div className="flex flex-col gap-1 min-w-0 flex-1">
              <span className="text-xs font-medium text-slate-400">Room Occupancy</span>
              <span className="text-xl font-bold text-white font-mono tabular-nums">
                {occupancyRate}%
              </span>
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-emerald-400 font-semibold tabular-nums">
                  {occupiedRooms}/{totalRooms}
                </span>
                <span className="text-slate-500">rooms occupied</span>
              </div>
            </div>
          </div>
        </article>

        {/* KPI 3: Guest Flow (Arrivals & Departures) */}
        <article className="h-full bg-[#16191F] border border-slate-800/90 rounded-xl p-4 shadow-sm flex items-start justify-between gap-2">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-400 flex items-center justify-center shrink-0">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div className="flex flex-col gap-1 min-w-0 flex-1">
              <span className="text-xs font-medium text-slate-400">Today&apos;s Guest Flow</span>
              <span className="text-xl font-bold text-white font-mono tabular-nums">
                {arrivals} In / {departures} Out
              </span>
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-blue-400 font-semibold tabular-nums">{bookings.length}</span>
                <span className="text-slate-500">total reservations</span>
              </div>
            </div>
          </div>
        </article>

        {/* KPI 4: Active Kitchen & Service */}
        <article className="h-full bg-[#16191F] border border-slate-800/90 rounded-xl p-4 shadow-sm flex items-start justify-between gap-2">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-lg bg-purple-500/15 border border-purple-500/30 text-purple-400 flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <div className="flex flex-col gap-1 min-w-0 flex-1">
              <span className="text-xs font-medium text-slate-400">Kitchen & Service</span>
              <span className="text-xl font-bold text-white font-mono tabular-nums">
                {activeOrders} Active
              </span>
              <div className="flex items-center gap-1.5 text-xs">
                <span className={`${pendingSRs > 0 ? 'text-amber-400' : 'text-emerald-400'} font-semibold tabular-nums`}>
                  {pendingSRs} requests
                </span>
                <span className="text-slate-500">• {onlineStations}/{stations.length} online</span>
              </div>
            </div>
          </div>
        </article>
      </section>

      {/* Row 2: Primary Analytics — Area Chart (8 cols) + Room Status Donut (4 cols) */}
      <section aria-label="Primary Analytics" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left 8 Columns: Revenue & Order Area Chart */}
        <article className="lg:col-span-8 h-full bg-[#16191F] border border-slate-800/90 rounded-xl p-5 shadow-sm flex flex-col justify-between gap-4">
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white">Dining & Room-Service Analytics</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Verified Chapa ETB order activity over the last 7 days
              </p>
            </div>
            <button
              type="button"
              onClick={() => setChartMetric((m) => (m === 'revenue' ? 'orders' : 'revenue'))}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900/80 text-xs font-semibold text-slate-200 hover:border-amber-500/40 transition-colors cursor-pointer"
            >
              <span>{chartMetric === 'revenue' ? 'Revenue (ETB)' : 'Order Volume'}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </header>

          <div className="w-full overflow-x-auto">
            {areaPoints.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-xs text-slate-500">
                Loading 7-day analytics...
              </div>
            ) : (
              <svg
                viewBox="0 0 680 220"
                className="w-full h-56 min-w-[480px]"
                role="img"
                aria-label="7-day dining revenue and order area chart"
              >
                <defs>
                  <linearGradient id="cmdAreaGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Horizontal Grid Lines */}
                <g stroke="#282E3A" strokeWidth="1" strokeDasharray="3 3">
                  <line x1="48" y1="24" x2="656" y2="24" />
                  <line x1="48" y1="64" x2="656" y2="64" />
                  <line x1="48" y1="104" x2="656" y2="104" />
                  <line x1="48" y1="144" x2="656" y2="144" />
                  <line x1="48" y1="184" x2="656" y2="184" strokeDasharray="0" />
                </g>

                {/* Y-Axis Labels */}
                <g fill="#94A3B8" fontSize="11" textAnchor="end">
                  <text x="40" y="28">{formatAxisLabel(areaMax)}</text>
                  <text x="40" y="68">{formatAxisLabel(areaMax * 0.75)}</text>
                  <text x="40" y="108">{formatAxisLabel(areaMax * 0.5)}</text>
                  <text x="40" y="148">{formatAxisLabel(areaMax * 0.25)}</text>
                  <text x="40" y="188">0</text>
                </g>

                {/* Area Fill */}
                <path d={areaFillPath} fill="url(#cmdAreaGradient)" />

                {/* Line Stroke */}
                <path
                  d={linePath}
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Data Points */}
                <g fill="#F59E0B" stroke="#16191F" strokeWidth="2">
                  {areaPoints.map((p) => (
                    <circle key={p.date} cx={p.x} cy={p.y} r="4.5" />
                  ))}
                </g>

                {/* Point Value Labels */}
                <g fill="#F8FAFC" fontSize="10.5" fontWeight="600" textAnchor="middle">
                  {areaPoints.map((p) => (
                    <text key={`val-${p.date}`} x={p.x} y={Math.max(14, p.y - 11)}>
                      {chartMetric === 'revenue' ? formatAxisLabel(p.value) : p.value}
                    </text>
                  ))}
                </g>

                {/* X-Axis Labels */}
                <g fill="#94A3B8" fontSize="11" textAnchor="middle">
                  {areaPoints.map((p) => (
                    <text key={`lbl-${p.date}`} x={p.x} y="206">
                      {p.day} ({p.date.slice(5)})
                    </text>
                  ))}
                </g>
              </svg>
            )}
          </div>
        </article>

        {/* Right 4 Columns: Room Status Donut Chart */}
        <article className="lg:col-span-4 h-full bg-[#16191F] border border-slate-800/90 rounded-xl p-5 shadow-sm flex flex-col justify-between gap-4">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">Rooms by Status</h3>
              <p className="text-xs text-slate-400 mt-0.5">Live inventory distribution</p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-semibold text-slate-300">
              Live
            </span>
          </header>

          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center justify-center gap-6 my-auto py-2">
            {/* SVG Donut Chart */}
            <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90" role="img" aria-label="Room status distribution chart">
                <circle cx="80" cy="80" r="60" fill="none" stroke="#1E293B" strokeWidth="22" />
                {donutArcs.map(
                  (arc) =>
                    arc.count > 0 && (
                      <circle
                        key={arc.key}
                        cx="80"
                        cy="80"
                        r="60"
                        fill="none"
                        stroke={arc.color}
                        strokeWidth="22"
                        strokeDasharray={arc.dashArray}
                        strokeDashoffset={arc.dashOffset}
                      />
                    )
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-[11px] text-slate-400">Rooms</span>
                <span className="text-lg font-bold text-white font-mono tabular-nums">
                  {totalRooms}
                </span>
              </div>
            </div>

            {/* Legend */}
            <ul className="flex flex-col gap-3 w-full max-w-[175px]">
              {roomSegments.map((seg) => (
                <li key={seg.key} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-full ${seg.dotClass} shrink-0`} />
                    <span className="text-slate-300 truncate">{seg.label}</span>
                  </div>
                  <span className="text-slate-400 font-mono tabular-nums shrink-0">
                    {seg.count} ({seg.pct}%)
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </article>
      </section>

      {/* Row 3: Weekly Performance Bars, Department Load, Live Operations Table */}
      <section aria-label="Secondary Breakdown" className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Col 1: Weekly Orders Bar Chart */}
        <article className="h-full bg-[#16191F] border border-slate-800/90 rounded-xl p-5 shadow-sm flex flex-col justify-between gap-4">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">Weekly Order Volume</h3>
              <p className="text-xs text-slate-400 mt-0.5">Daily completed checkouts</p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-semibold text-amber-400 font-mono">
              {barSeries.reduce((s, d) => s + d.count, 0)} total
            </span>
          </header>

          <div className="w-full">
            {barSeries.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-xs text-slate-500">
                No order series loaded
              </div>
            ) : (
              <svg viewBox="0 0 340 190" className="w-full h-48" role="img" aria-label="Weekly order count bar chart">
                <g stroke="#282E3A" strokeWidth="1" strokeDasharray="3 3">
                  <line x1="36" y1="22" x2="328" y2="22" />
                  <line x1="36" y1="56" x2="328" y2="56" />
                  <line x1="36" y1="90" x2="328" y2="90" />
                  <line x1="36" y1="124" x2="328" y2="124" />
                  <line x1="36" y1="158" x2="328" y2="158" strokeDasharray="0" />
                </g>

                <g fill="#94A3B8" fontSize="10" textAnchor="end">
                  <text x="30" y="25">{formatAxisLabel(barMax)}</text>
                  <text x="30" y="59">{formatAxisLabel(barMax * 0.75)}</text>
                  <text x="30" y="93">{formatAxisLabel(barMax * 0.5)}</text>
                  <text x="30" y="127">{formatAxisLabel(barMax * 0.25)}</text>
                  <text x="30" y="161">0</text>
                </g>

                {barSeries.map((d, idx) => {
                  const slotW = (328 - 44) / barSeries.length;
                  const barW = Math.min(24, slotW * 0.55);
                  const x = 44 + idx * slotW + (slotW - barW) / 2;
                  const h = barMax > 0 ? Math.max(d.count > 0 ? 6 : 2, (d.count / barMax) * 136) : 2;
                  const y = 158 - h;
                  const isToday = idx === barSeries.length - 1;
                  return (
                    <g key={d.date}>
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={h}
                        rx="3"
                        fill={isToday ? '#FBBF24' : '#F59E0B'}
                        fillOpacity={isToday ? '1' : '0.65'}
                      />
                      <text
                        x={x + barW / 2}
                        y={Math.max(12, y - 6)}
                        fill="#F8FAFC"
                        fontSize="10"
                        fontWeight="600"
                        textAnchor="middle"
                      >
                        {d.count}
                      </text>
                      <text
                        x={x + barW / 2}
                        y="176"
                        fill={isToday ? '#FBBF24' : '#94A3B8'}
                        fontSize="10"
                        textAnchor="middle"
                      >
                        {d.day}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
        </article>

        {/* Col 2: Department & Terminal Load (Horizontal Progress Bars) */}
        <article className="h-full bg-[#16191F] border border-slate-800/90 rounded-xl p-5 shadow-sm flex flex-col justify-between gap-4">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">Department Load</h3>
              <p className="text-xs text-slate-400 mt-0.5">Live operational capacity</p>
            </div>
            <Activity className="w-4 h-4 text-amber-400" />
          </header>

          <div className="flex flex-col gap-4 my-auto py-1">
            {departmentLoad.map((dept) => {
              const Icon = dept.icon;
              return (
                <div key={dept.name} className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-amber-400 shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 flex flex-col gap-1.5 min-w-0">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200 truncate">{dept.name}</span>
                      <span className="text-slate-400 font-mono tabular-nums shrink-0">{dept.metricText}</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${dept.barClass}`}
                        style={{ width: `${dept.pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        {/* Col 3: Top Performing Dishes / Stations / Requests Table */}
        <article className="h-full bg-[#16191F] border border-slate-800/90 rounded-xl p-5 shadow-sm flex flex-col gap-4">
          <header className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">Live Operations</h3>
            <div className="flex items-center p-0.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px]">
              <button
                type="button"
                onClick={() => setTableTab('dishes')}
                className={`px-2 py-1 rounded-md font-semibold transition-colors ${
                  tableTab === 'dishes' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                Dishes
              </button>
              <button
                type="button"
                onClick={() => setTableTab('stations')}
                className={`px-2 py-1 rounded-md font-semibold transition-colors ${
                  tableTab === 'stations' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                Stations
              </button>
              <button
                type="button"
                onClick={() => setTableTab('requests')}
                className={`px-2 py-1 rounded-md font-semibold transition-colors ${
                  tableTab === 'requests' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                Alerts ({openRequests.length})
              </button>
            </div>
          </header>

          <div className="w-full overflow-x-auto rounded-xl border border-slate-800 flex-1">
            {tableTab === 'dishes' && (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-900/80 border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 px-3 font-semibold">Dish</th>
                    <th className="py-2 px-3 text-right font-semibold">Sold</th>
                    <th className="py-2 px-3 text-right font-semibold">ETB</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {topDishes.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-slate-500">
                        No completed dish sales yet
                      </td>
                    </tr>
                  ) : (
                    topDishes.map((dish) => (
                      <tr key={dish.id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-2.5 px-3 text-slate-200 font-medium truncate max-w-[140px]">
                          {dish.name}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-300 font-mono tabular-nums">
                          {dish.ordersCount}
                        </td>
                        <td className="py-2.5 px-3 text-right text-amber-400 font-mono font-semibold tabular-nums">
                          {dish.revenue.toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {tableTab === 'stations' && (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-900/80 border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 px-3 font-semibold">Station</th>
                    <th className="py-2 px-3 font-semibold">Dept</th>
                    <th className="py-2 px-3 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredStations.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-slate-500">
                        No stations found
                      </td>
                    </tr>
                  ) : (
                    filteredStations.map((st) => (
                      <tr key={st.id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-2.5 px-3 text-slate-200 font-medium">{st.name}</td>
                        <td className="py-2.5 px-3 text-slate-400">{st.department.name}</td>
                        <td className="py-2.5 px-3 text-right">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              st.status === 'ONLINE'
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : 'bg-red-500/15 text-red-400'
                            }`}
                          >
                            {st.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {tableTab === 'requests' && (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-900/80 border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 px-3 font-semibold">Request</th>
                    <th className="py-2 px-3 font-semibold">Spot</th>
                    <th className="py-2 px-3 text-right font-semibold">Priority</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredRequests.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-slate-500">
                        <CheckCircle2 className="w-5 h-5 text-emerald-500/50 mx-auto mb-1" />
                        All requests handled
                      </td>
                    </tr>
                  ) : (
                    filteredRequests.slice(0, 6).map((sr) => (
                      <tr key={sr.id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-2.5 px-3 text-slate-200 font-medium truncate max-w-[120px]">
                          {sr.serviceType.replace(/_/g, ' ')}
                        </td>
                        <td className="py-2.5 px-3 text-slate-400 truncate max-w-[90px]">
                          {sr.location?.name || '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              sr.priority === 'URGENT'
                                ? 'bg-red-500/20 text-red-400'
                                : sr.priority === 'HIGH'
                                  ? 'bg-amber-500/20 text-amber-400'
                                  : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {sr.priority}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </article>
      </section>
    </div>
  );
};
