import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Hotel,
  BedDouble,
  Users,
  CalendarCheck,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  Search,
  CheckCircle,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Phone,
  Mail,
  Key,
  CreditCard,
  ChevronRight,
  Eye,
  Filter,
  DoorOpen,
  DoorClosed,
  MessageSquare,
  Send,
  ExternalLink,
  X,
  Loader2,
  User,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';
import { getSocket } from '../lib/socket';
import { CheckInModal, FrontDeskBooking } from './CheckInModal';
import { CheckOutModal } from './CheckOutModal';
import { ContactInquiryMeta } from '../types';

interface Room {
  id: string;
  number: string;
  status: string;
  floor: number | null;
  roomType: { id: string; name: string; basePrice: string };
}

interface ServiceInquiry {
  id: string;
  serviceType: string;
  description?: string | null;
  status: string;
  priority: string;
  notes?: string | null;
  createdAt: string;
  guest?: { firstName: string; lastName: string; email?: string | null; phone?: string | null } | null;
  contactInquiry?: ContactInquiryMeta | null;
}

type ViewMode = 'arrivals' | 'departures' | 'rooms' | 'inquiries';

const ROOM_STATUS_CONFIG: Record<string, { label: string; color: string; bgColor: string; icon: React.ElementType }> = {
  READY: { label: 'Vacant', color: 'text-[#274060]', bgColor: 'bg-emerald-500/10 border-emerald-500/30', icon: DoorOpen },
  OCCUPIED: { label: 'Occupied', color: 'text-[#C26D1F]', bgColor: 'bg-[#C26D1F]/15 border-[#C26D1F]/35', icon: DoorClosed },
  DIRTY: { label: 'Dirty', color: 'text-red-600', bgColor: 'bg-red-500/10 border-red-500/30', icon: AlertTriangle },
  CLEANING: { label: 'Cleaning', color: 'text-blue-700', bgColor: 'bg-blue-500/10 border-blue-500/30', icon: RefreshCw },
  INSPECTED: { label: 'Inspected', color: 'text-[#274060]', bgColor: 'bg-emerald-500/10 border-emerald-500/30', icon: CheckCircle },
  MAINTENANCE: { label: 'Maintenance', color: 'text-orange-400', bgColor: 'bg-orange-500/10 border-orange-500/30', icon: AlertTriangle },
  OUT_OF_ORDER: { label: 'Out of Order', color: 'text-[#475569]', bgColor: 'bg-slate-500/10 border-slate-500/30', icon: XCircle },
};

const BOOKING_STATUS_CONFIG: Record<string, { label: string; color: string; bgColor: string }> = {
  PENDING: { label: 'Pending', color: 'text-[#162436]', bgColor: 'bg-slate-500/15 border-slate-500/30' },
  CONFIRMED: { label: 'Confirmed', color: 'text-blue-700', bgColor: 'bg-blue-500/15 border-blue-500/30' },
  CHECKED_IN: { label: 'Checked In', color: 'text-[#274060]', bgColor: 'bg-emerald-500/15 border-emerald-500/30' },
  CHECKED_OUT: { label: 'Checked Out', color: 'text-[#475569]', bgColor: 'bg-slate-500/15 border-slate-500/30' },
  CANCELLED: { label: 'Cancelled', color: 'text-red-600', bgColor: 'bg-red-500/15 border-red-500/30' },
};

export const FrontDeskScreen: React.FC = () => {
  const { user } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<FrontDeskBooking[]>([]);
  const [inquiries, setInquiries] = useState<ServiceInquiry[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('arrivals');
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [checkInTarget, setCheckInTarget] = useState<FrontDeskBooking | null>(null);
  const [checkOutTarget, setCheckOutTarget] = useState<FrontDeskBooking | null>(null);
  const [replyTarget, setReplyTarget] = useState<ServiceInquiry | null>(null);
  const [replySubject, setReplySubject] = useState('');
  const [replyMessage, setReplyMessage] = useState('');
  const [replySending, setReplySending] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const [roomsRes, bookingsRes, inquiriesRes] = await Promise.allSettled([
        apiRequest<Room[]>('/api/admin/rooms'),
        apiRequest<FrontDeskBooking[]>('/api/admin/bookings'),
        apiRequest<ServiceInquiry[]>('/api/admin/service-requests').catch(() => []),
      ]);
      if (roomsRes.status === 'fulfilled') setRooms(roomsRes.value);
      if (bookingsRes.status === 'fulfilled') setBookings(bookingsRes.value);
      if (inquiriesRes.status === 'fulfilled' && Array.isArray(inquiriesRes.value)) {
        setInquiries(inquiriesRes.value);
      }
    } catch { /* partial */ }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 15000);
    return () => clearInterval(interval);
  }, [fetchData]);

  useEffect(() => {
    const sock = getSocket();
    const handleSync = () => fetchData();
    sock.on('booking:updated', handleSync);
    sock.on('service_request:new', handleSync);
    sock.on('service_request:updated', handleSync);
    sock.on('room:status_changed', handleSync);
    return () => {
      sock.off('booking:updated', handleSync);
      sock.off('service_request:new', handleSync);
      sock.off('service_request:updated', handleSync);
      sock.off('room:status_changed', handleSync);
    };
  }, [fetchData]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchData();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  // Upcoming & today's arrivals (PENDING or CONFIRMED)
  const todayArrivals = useMemo(() => {
    return bookings
      .filter((b) => ['CONFIRMED', 'PENDING'].includes(b.status))
      .sort((a, b) => new Date(a.checkInDate).getTime() - new Date(b.checkInDate).getTime());
  }, [bookings]);

  // Active in-house & recent departures (CHECKED_IN or CHECKED_OUT)
  const todayDepartures = useMemo(() => {
    return bookings
      .filter((b) => b.status === 'CHECKED_IN' || b.status === 'CHECKED_OUT')
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'CHECKED_IN' ? -1 : 1;
        return new Date(a.checkOutDate).getTime() - new Date(b.checkOutDate).getTime();
      });
  }, [bookings]);

  // Room stats
  const roomStats = useMemo(() => {
    const stats = { total: rooms.length, ready: 0, occupied: 0, dirty: 0, cleaning: 0, maintenance: 0 };
    rooms.forEach((r) => {
      if (r.status === 'READY') stats.ready++;
      else if (r.status === 'OCCUPIED') stats.occupied++;
      else if (r.status === 'DIRTY') stats.dirty++;
      else if (r.status === 'CLEANING') stats.cleaning++;
      else if (['MAINTENANCE', 'OUT_OF_ORDER'].includes(r.status)) stats.maintenance++;
    });
    return stats;
  }, [rooms]);

  const handleBookingStatusUpdate = async (bookingId: string, status: 'CONFIRMED' | 'CHECKED_IN' | 'CHECKED_OUT') => {
    try {
      await apiRequest(`/api/admin/bookings/${bookingId}/status`, {
        method: 'PATCH',
        body: { status },
      });
      await fetchData();
    } catch {
      // handled silently or by refresh
    }
  };

  const handleInquiryStatusUpdate = async (
    requestId: string,
    status: 'ACCEPTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
  ) => {
    try {
      await apiRequest(`/api/admin/service-requests/${requestId}/status`, {
        method: 'PATCH',
        body: { status },
      });
      await fetchData();
    } catch {
      // ignore
    }
  };

  const openEmailReplyModal = (inq: ServiceInquiry) => {
    const senderName =
      inq.contactInquiry?.name ||
      (inq.guest ? `${inq.guest.firstName} ${inq.guest.lastName}`.trim() : 'Guest');
    const subject = inq.contactInquiry?.subject || 'Your Inquiry';
    setReplyTarget(inq);
    setReplySubject(`Re: ${subject}`);
    setReplyMessage(`Dear ${senderName},\n\nThank you for contacting us. `);
    setReplyError(null);
  };

  const handleSendInquiryReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTarget || !replySubject.trim() || !replyMessage.trim()) return;
    setReplySending(true);
    setReplyError(null);
    try {
      await apiRequest(`/api/admin/service-requests/${replyTarget.id}/reply-email`, {
        method: 'POST',
        body: {
          subject: replySubject.trim(),
          message: replyMessage.trim(),
          recipientEmail: replyTarget.contactInquiry?.email || replyTarget.guest?.email || undefined,
        },
      });
      setReplyTarget(null);
      await fetchData();
    } catch (err: any) {
      setReplyError(err?.message || 'Unable to send email reply');
    } finally {
      setReplySending(false);
    }
  };

  // Filtered bookings
  const filteredBookings = useMemo(() => {
    let list = viewMode === 'arrivals' ? todayArrivals : todayDepartures;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter((b) =>
        `${b.guest.firstName} ${b.guest.lastName}`.toLowerCase().includes(q) ||
        (b.room?.number || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [viewMode, todayArrivals, todayDepartures, searchQuery]);

  const formatTime = (date: Date) => date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  const formatDate = (date: Date) => date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#F4F6F9] text-[#0F172A]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-[#DCE2EA]">
        <div>
          <h1 className="text-sm font-bold text-[#0F172A]">{getGreeting()}, {user?.name?.split(' ')[0] || 'Agent'}</h1>
          <p className="text-[11px] text-[#475569] mt-0.5 tabular-nums">{formatDate(currentTime)} {formatTime(currentTime)}</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="text-xs font-semibold text-[#274060]">Front Desk Active</span>
          </div>
          <button
            onClick={handleRefresh}
            className={`p-2 rounded-lg bg-[#F4F6F9] border border-[#162436]/20 hover:bg-[#162436]/10 transition-all ${isRefreshing ? 'animate-spin' : ''}`}
          >
            <RefreshCw className="w-4 h-4 text-[#475569]" />
          </button>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 px-4 py-3 bg-[#F4F6F9] border-b border-[#162436]/15">
        <div className="p-3 rounded-xl bg-white border border-[#162436]/15">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#475569]">Rooms</span>
          <div className="text-xl font-extrabold text-[#0F172A] font-mono mt-1">{roomStats.total}</div>
        </div>
        <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#274060]">Available</span>
          <div className="text-xl font-extrabold text-[#274060] font-mono mt-1">{roomStats.ready}</div>
        </div>
        <div className="p-3 rounded-xl bg-amber-500/5 border border-[#C26D1F]/35">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#C26D1F]">Occupied</span>
          <div className="text-xl font-extrabold text-[#C26D1F] font-mono mt-1">{roomStats.occupied}</div>
        </div>
        <div className="p-3 rounded-xl bg-red-500/5 border border-red-500/20">
          <span className="text-[10px] font-bold uppercase tracking-wider text-red-600">Dirty</span>
          <div className="text-xl font-extrabold text-red-600 font-mono mt-1">{roomStats.dirty}</div>
        </div>
        <div className="p-3 rounded-xl bg-purple-500/5 border border-purple-500/20">
          <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700">Today</span>
          <div className="flex items-center gap-3 mt-1">
            <span className="text-sm font-bold text-[#274060] font-mono">{todayArrivals.length} in</span>
            <span className="text-sm font-bold text-blue-700 font-mono">{todayDepartures.length} out</span>
          </div>
        </div>
      </div>

      {/* View Mode Tabs + Search */}
      <div className="flex items-center justify-between px-4 py-3 bg-[#F4F6F9]">
        <div className="flex items-center gap-1 bg-white rounded-lg p-1">
          {[
            { mode: 'arrivals' as ViewMode, label: 'Arrivals', icon: ArrowUpRight, count: todayArrivals.length, color: 'text-[#274060]' },
            { mode: 'departures' as ViewMode, label: 'Departures', icon: ArrowDownRight, count: todayDepartures.length, color: 'text-blue-700' },
            { mode: 'rooms' as ViewMode, label: 'All Rooms', icon: BedDouble, count: rooms.length, color: 'text-[#162436]' },
            {
              mode: 'inquiries' as ViewMode,
              label: 'Inquiries',
              icon: MessageSquare,
              count: inquiries.filter((i) => i.status === 'PENDING').length,
              color: 'text-[#C26D1F]',
            },
          ].map(({ mode, label, icon: Icon, count, color }) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                viewMode === mode
                  ? 'bg-[#162436] text-white shadow'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${viewMode === mode ? color : ''}`} />
              {label}
              <span className={`text-[10px] font-mono ${viewMode === mode ? color : 'text-[#475569]'}`}>{count}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#162436]/15 text-xs">
          <Search className="w-3.5 h-3.5 text-[#475569]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Guest or room..."
            className="bg-transparent text-[#0F172A] placeholder-[#475569]/60 focus:outline-none text-xs w-32"
          />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 pb-4">
        {viewMode === 'rooms' ? (
          /* Room Grid View */
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {rooms.map((room) => {
              const config = ROOM_STATUS_CONFIG[room.status] || ROOM_STATUS_CONFIG.OUT_OF_ORDER;
              const Icon = config.icon;
              return (
                <div
                  key={room.id}
                  className={`p-3 rounded-xl border ${config.bgColor} transition-all hover:scale-[1.02] cursor-pointer`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-lg font-extrabold text-[#0F172A] font-mono">{room.number}</span>
                    <Icon className={`w-4 h-4 ${config.color}`} />
                  </div>
                  <span className="text-[10px] font-semibold text-[#475569] block">{room.roomType.name}</span>
                  <span className={`text-[10px] font-bold ${config.color}`}>{config.label}</span>
                  {room.floor && (
                    <span className="text-[9px] text-[#475569] block mt-1">F{room.floor}</span>
                  )}
                </div>
              );
            })}
          </div>
        ) : viewMode === 'inquiries' ? (
          /* Guest Inquiries & Website Requests */
          <div className="space-y-2.5">
            {inquiries.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <MessageSquare className="w-10 h-10 text-[#475569] mb-2" />
                <p className="text-sm text-[#475569]">No guest inquiries or service requests yet</p>
              </div>
            ) : (
              inquiries
                .filter((inq) => {
                  if (!searchQuery.trim()) return true;
                  const q = searchQuery.toLowerCase();
                  return (
                    (inq.description || '').toLowerCase().includes(q) ||
                    inq.serviceType.toLowerCase().includes(q) ||
                    `${inq.guest?.firstName || ''} ${inq.guest?.lastName || ''}`
                      .toLowerCase()
                      .includes(q)
                  );
                })
                .map((inq) => {
                  const ci = inq.contactInquiry;
                  const guestName =
                    ci?.name ||
                    (inq.guest ? `${inq.guest.firstName} ${inq.guest.lastName}`.trim() : 'Website Guest');
                  const guestEmail = ci?.email || inq.guest?.email || null;
                  const guestPhone = ci?.phone || inq.guest?.phone || null;
                  const subject = ci?.subject || null;
                  const messageBody = ci?.message || inq.description || 'No details provided';

                  return (
                    <div
                      key={inq.id}
                      className="flex flex-wrap items-start justify-between gap-4 p-4 rounded-xl bg-white border border-[#162436]/15"
                    >
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded bg-[#C26D1F]/15 text-[#C26D1F] border border-amber-500/25 text-[10px] font-bold uppercase">
                            {inq.serviceType.replace(/_/g, ' ')}
                          </span>
                          {subject && (
                            <span className="px-2 py-0.5 rounded bg-[#F4F6F9] text-[#0F172A] text-[10px] font-medium">
                              {subject}
                            </span>
                          )}
                          <span className="text-[11px] px-2 py-0.5 rounded bg-[#F4F6F9] text-[#162436] font-semibold">
                            {inq.status}
                          </span>
                          <span className="text-[11px] text-[#475569] font-mono">
                            {new Date(inq.createdAt).toLocaleString()}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                          <span className="inline-flex items-center gap-1.5 text-[#0F172A] font-semibold">
                            <User className="w-3.5 h-3.5 text-[#C26D1F]" />
                            {guestName}
                          </span>
                          {guestEmail && (
                            <span className="inline-flex items-center gap-1.5 text-[#C26D1F] font-mono">
                              <Mail className="w-3.5 h-3.5 text-[#C26D1F]" />
                              {guestEmail}
                            </span>
                          )}
                          {guestPhone && (
                            <a
                              href={`tel:${guestPhone}`}
                              className="inline-flex items-center gap-1.5 text-[#162436] hover:text-[#C26D1F] font-mono"
                            >
                              <Phone className="w-3.5 h-3.5 text-[#C26D1F]" />
                              {guestPhone}
                            </a>
                          )}
                        </div>

                        <p className="text-xs text-[#162436] leading-relaxed whitespace-pre-line">
                          {messageBody}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {guestEmail && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEmailReplyModal(inq)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C26D1F] hover:bg-[#162436] hover:text-white text-[#0F172A] text-xs font-bold cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>Reply Email</span>
                            </button>
                            <a
                              href={`mailto:${encodeURIComponent(guestEmail)}?subject=${encodeURIComponent(`Re: ${subject || 'Your Inquiry'}`)}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F4F6F9] hover:bg-[#162436]/10 border border-[#162436]/20 text-[#0F172A] text-xs font-semibold"
                            >
                              <ExternalLink className="w-3.5 h-3.5 text-[#C26D1F]" />
                              <span>Mail App</span>
                            </a>
                          </>
                        )}
                        {inq.status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => handleInquiryStatusUpdate(inq.id, 'ACCEPTED')}
                            className="px-3 py-1.5 rounded-lg bg-[#C26D1F]/15 border border-[#C26D1F]/35 hover:bg-[#162436] hover:text-white hover:border-[#162436] text-[#C26D1F] text-xs font-bold cursor-pointer transition-colors"
                          >
                            Accept
                          </button>
                        )}
                        {['ACCEPTED', 'ASSIGNED'].includes(inq.status) && (
                          <button
                            type="button"
                            onClick={() => handleInquiryStatusUpdate(inq.id, 'IN_PROGRESS')}
                            className="px-3 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-400 text-white text-xs font-bold cursor-pointer"
                          >
                            Start
                          </button>
                        )}
                        {['ACCEPTED', 'ASSIGNED', 'IN_PROGRESS'].includes(inq.status) && (
                          <button
                            type="button"
                            onClick={() => handleInquiryStatusUpdate(inq.id, 'COMPLETED')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-colors"
                          >
                            Complete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        ) : (
          /* Arrivals / Departures List */
          <div className="space-y-2.5">
            {filteredBookings.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                {viewMode === 'arrivals' ? (
                  <CalendarCheck className="w-10 h-10 text-[#475569] mb-2" />
                ) : (
                  <DoorClosed className="w-10 h-10 text-[#475569] mb-2" />
                )}
                <p className="text-sm text-[#475569]">
                  {viewMode === 'arrivals' ? 'No arrivals expected today' : 'No departures expected today'}
                </p>
              </div>
            ) : (
              filteredBookings.map((booking) => {
                const statusConfig = BOOKING_STATUS_CONFIG[booking.status] || BOOKING_STATUS_CONFIG.PENDING;
                return (
                  <div
                    key={booking.id}
                    className="flex items-center gap-4 p-4 rounded-xl bg-white border border-[#162436]/15 hover:border-[#162436]/20 transition-all"
                  >
                    {/* Guest Info */}
                    <div className="w-10 h-10 rounded-full bg-[#F4F6F9] flex items-center justify-center flex-shrink-0">
                      <Users className="w-4 h-4 text-[#475569]" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-[#0F172A] truncate">
                          {booking.guest.fullName || `${booking.guest.firstName} ${booking.guest.lastName}`}
                        </span>
                        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${statusConfig.bgColor} ${statusConfig.color}`}>
                          {statusConfig.label}
                        </span>
                        {booking.currency && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C26D1F]/15 text-[#C26D1F] border border-[#C26D1F]/35">
                            {booking.currency} | {booking.guestType?.replace(/_/g, ' ') || 'DOMESTIC'}
                          </span>
                        )}
                        {booking.isCorporate && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-700 border border-purple-500/20">
                            B2B TIN {booking.companyTin}
                          </span>
                        )}
                        {booking.occupyingGuests && booking.occupyingGuests[0] && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F4F6F9] text-[#162436] border border-[#162436]/20">
                            KYC ID: {booking.occupyingGuests[0].idNumberMasked}
                          </span>
                        )}
                        {booking.fsNumber && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 border border-emerald-500/20">
                            {booking.fsNumber}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-[11px] text-[#475569] flex-wrap">
                        {(() => {
                          const assignedNums = booking.assignedRooms?.length
                            ? booking.assignedRooms.map((r) => r.number)
                            : booking.bookingRooms?.length
                              ? booking.bookingRooms.map((br) => br.room?.number).filter(Boolean)
                              : booking.room?.number
                                ? [booking.room.number]
                                : [];
                          if (assignedNums.length === 0) return null;
                          return (
                            <span className="flex items-center gap-1">
                              <BedDouble className="w-3 h-3" />
                              {assignedNums.length > 1
                                ? `Rooms ${assignedNums.join(', ')} (${assignedNums.length})`
                                : `Room ${assignedNums[0]}`}
                            </span>
                          );
                        })()}
                        <span className="flex items-center gap-1">
                          <CalendarCheck className="w-3 h-3" />
                          {formatDate(new Date(booking.checkInDate))} — {formatDate(new Date(booking.checkOutDate))}
                        </span>
                        {booking.guest.phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3" />
                            {booking.guest.phone}
                          </span>
                        )}
                        <span className="font-mono text-[#162436]">
                          {booking.currency || 'ETB'} {Number(booking.netPayableAmount || booking.totalPayable || booking.totalPrice).toLocaleString()}
                        </span>
                      </div>
                      {booking.specialRequests && (
                        <p className="text-[10px] text-[#C26D1F] mt-1 truncate">
                          Note: {booking.specialRequests}
                        </p>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {viewMode === 'arrivals' && booking.status === 'PENDING' && (
                        <button
                          onClick={() => handleBookingStatusUpdate(booking.id, 'CONFIRMED')}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F4F6F9] hover:bg-[#162436]/10 text-blue-700 text-xs font-semibold cursor-pointer"
                        >
                          Confirm
                        </button>
                      )}
                      {viewMode === 'arrivals' && ['PENDING', 'CONFIRMED'].includes(booking.status) && (
                        <button
                          onClick={() => setCheckInTarget(booking)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Key className="w-3.5 h-3.5" />
                          Check In (KYC)
                        </button>
                      )}
                      {viewMode === 'departures' && booking.status === 'CHECKED_IN' && (
                        <button
                          onClick={() => setCheckOutTarget(booking)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-400 text-white text-xs font-bold transition-all active:scale-95 cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          Fiscal Check Out
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {checkInTarget && (
        <CheckInModal
          booking={checkInTarget}
          availableRooms={rooms}
          onClose={() => setCheckInTarget(null)}
          onSuccess={() => {
            setCheckInTarget(null);
            fetchData();
          }}
        />
      )}

      {checkOutTarget && (
        <CheckOutModal
          booking={checkOutTarget}
          onClose={() => setCheckOutTarget(null)}
          onSuccess={() => {
            setCheckOutTarget(null);
            fetchData();
          }}
        />
      )}

      {replyTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReplyTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#151921] border border-[#162436]/20 rounded-2xl p-6 text-[#0F172A] shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#162436]/15">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Reply via Email</h3>
                <p className="text-xs text-[#475569] mt-0.5">
                  To:{' '}
                  <span className="text-[#C26D1F] font-mono">
                    {replyTarget.contactInquiry?.email || replyTarget.guest?.email}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="text-[#475569] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendInquiryReply} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#162436] mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={replySubject}
                  onChange={(e) => setReplySubject(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#162436]/20 rounded-xl text-sm text-[#0F172A] focus:outline-none focus:border-[#162436]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#162436] mb-1">Message</label>
                <textarea
                  rows={5}
                  required
                  value={replyMessage}
                  onChange={(e) => setReplyMessage(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#162436]/20 rounded-xl text-sm text-[#0F172A] focus:outline-none focus:border-[#162436] resize-none"
                />
              </div>
              {replyError && <p className="text-xs text-red-600">{replyError}</p>}
              <div className="pt-2 flex justify-end gap-2 border-t border-[#162436]/15">
                <button
                  type="button"
                  onClick={() => setReplyTarget(null)}
                  className="px-4 py-2 text-xs text-[#475569] hover:text-[#0F172A] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={replySending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#C26D1F] hover:bg-[#162436] hover:text-white disabled:opacity-60 text-[#0F172A] font-bold text-xs rounded-xl cursor-pointer"
                >
                  {replySending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Email Reply</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
