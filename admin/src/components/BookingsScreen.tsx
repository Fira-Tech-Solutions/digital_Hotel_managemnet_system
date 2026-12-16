import React, { useState } from 'react';
import {
  CalendarCheck,
  Users,
  Search,
  Plus,
  ChevronDown,
  ChevronUp,
  X,
  CheckCircle,
  XCircle,
  AlertCircle,
  Edit3,
  Check,
  Crown,
} from 'lucide-react';
import { Booking, BookingStatus, Guest, RoomOption } from '../types';

interface BookingsScreenProps {
  bookings: Booking[];
  guests: Guest[];
  rooms: RoomOption[];
  onUpdateBookingStatus: (id: string, status: BookingStatus) => void;
  onAddBooking: (data: {
    guestId: string;
    roomId: string;
    roomTypeId: string;
    totalPrice: number;
    checkIn: string;
    checkOut: string;
    specialRequests: string;
  }) => void;
  onAddGuest: (data: Omit<Guest, 'id' | 'bookingsCount' | 'createdAt' | 'bookings'>) => void;
  onEditGuest: (id: string, data: Partial<Guest>) => void;
}

type DomainView = 'bookings' | 'guests';

const statusTabs: { key: string; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'CHECKED_IN', label: 'Checked In' },
  { key: 'CHECKED_OUT', label: 'Checked Out' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

const statusStyles: Record<BookingStatus, string> = {
  PENDING: 'bg-[#C26D1F]/15 text-[#C26D1F] border-[#C26D1F]/35',
  CONFIRMED: 'bg-blue-500/10 text-blue-700 border-blue-500/30',
  CHECKED_IN: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/30',
  CHECKED_OUT: 'bg-[#162436]/10 text-[#475569] border-[#162436]/25',
  CANCELLED: 'bg-red-500/10 text-red-700 border-red-500/30',
};

const statusLabels: Record<BookingStatus, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  CHECKED_IN: 'Checked In',
  CHECKED_OUT: 'Checked Out',
  CANCELLED: 'Cancelled',
};

const formatCurrency = (amount: number) =>
  `ETB ${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const BookingsScreen: React.FC<BookingsScreenProps> = ({
  bookings,
  guests,
  rooms,
  onUpdateBookingStatus,
  onAddBooking,
  onAddGuest,
  onEditGuest,
}) => {
  const [domainView, setDomainView] = useState<DomainView>('bookings');

  // Bookings state
  const [activeStatusTab, setActiveStatusTab] = useState('all');
  const [bookingSearch, setBookingSearch] = useState('');
  const [expandedBookingId, setExpandedBookingId] = useState<string | null>(null);
  const [isAddBookingOpen, setIsAddBookingOpen] = useState(false);
  const [newGuestId, setNewGuestId] = useState('');
  const [newRoomId, setNewRoomId] = useState('');
  const [newCheckIn, setNewCheckIn] = useState('');
  const [newCheckOut, setNewCheckOut] = useState('');
  const [newRequests, setNewRequests] = useState('');

  // Guests state
  const [guestSearch, setGuestSearch] = useState('');
  const [expandedGuestId, setExpandedGuestId] = useState<string | null>(null);
  const [isAddGuestOpen, setIsAddGuestOpen] = useState(false);
  const [editingGuestId, setEditingGuestId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newIsVip, setNewIsVip] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editIsVip, setEditIsVip] = useState(false);

  const filteredBookings = bookings.filter((b) => {
    const matchesTab = activeStatusTab === 'all' || b.status === activeStatusTab;
    const q = bookingSearch.toLowerCase();
    const matchesSearch =
      b.guestName.toLowerCase().includes(q) || b.roomNumber.toLowerCase().includes(q);
    return matchesTab && matchesSearch;
  });

  const filteredGuests = guests.filter((g) => {
    const q = guestSearch.toLowerCase();
    return (
      g.name.toLowerCase().includes(q) ||
      g.email.toLowerCase().includes(q) ||
      g.phone.toLowerCase().includes(q)
    );
  });

  const handleAddBookingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const room = rooms.find((r) => r.id === newRoomId);
    if (newGuestId && room && newCheckIn && newCheckOut) {
      const start = new Date(newCheckIn).getTime();
      const end = new Date(newCheckOut).getTime();
      const nights = Math.max(1, Math.round((end - start) / 86400000));
      onAddBooking({
        guestId: newGuestId,
        roomId: room.id,
        roomTypeId: room.roomTypeId,
        totalPrice: Number((nights * room.basePrice).toFixed(2)),
        checkIn: newCheckIn,
        checkOut: newCheckOut,
        specialRequests: newRequests,
      });
      setNewGuestId('');
      setNewRoomId('');
      setNewCheckIn('');
      setNewCheckOut('');
      setNewRequests('');
      setIsAddBookingOpen(false);
    }
  };

  const handleAddGuestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newName && newEmail) {
      onAddGuest({ name: newName, email: newEmail, phone: newPhone, isVip: newIsVip });
      setNewName('');
      setNewEmail('');
      setNewPhone('');
      setNewIsVip(false);
      setIsAddGuestOpen(false);
    }
  };

  const startEditGuest = (guest: Guest) => {
    setEditingGuestId(guest.id);
    setEditName(guest.name);
    setEditEmail(guest.email);
    setEditPhone(guest.phone);
    setEditIsVip(guest.isVip);
  };

  const saveEditGuest = (id: string) => {
    onEditGuest(id, {
      name: editName,
      email: editEmail,
      phone: editPhone,
      isVip: editIsVip,
    });
    setEditingGuestId(null);
  };

  const openBookStayForGuest = (guestId: string) => {
    setNewGuestId(guestId);
    setIsAddBookingOpen(true);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#F4F6F9] text-[#0F172A] p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#162436]/15">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A] tracking-tight">Bookings &amp; Guests</h2>
          <p className="text-xs text-[#475569] mt-0.5">
            Manage room reservations, check-ins, guest profiles, VIP status, and stay history in one place.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsAddGuestOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#F4F6F9] hover:bg-[#162436]/10 text-[#0F172A] border border-[#162436]/20 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#C26D1F]" />
            <span>Add Guest</span>
          </button>
          <button
            type="button"
            onClick={() => setIsAddBookingOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#C26D1F] hover:bg-[#162436] hover:text-white text-[#0F172A] shadow-md shadow-amber-500/20 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Booking</span>
          </button>
        </div>
      </div>

      {/* Unified Domain Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#162436]/15 rounded-2xl">
          <button
            type="button"
            onClick={() => setDomainView('bookings')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              domainView === 'bookings'
                ? 'bg-[#C26D1F] text-white shadow'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>Reservations</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                domainView === 'bookings' ? 'bg-[#F4F6F9] text-[#0F172A]' : 'bg-[#F4F6F9] text-[#162436]'
              }`}
            >
              {bookings.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setDomainView('guests')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              domainView === 'guests'
                ? 'bg-[#C26D1F] text-white shadow'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Guest Directory</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                domainView === 'guests' ? 'bg-[#F4F6F9] text-[#0F172A]' : 'bg-[#F4F6F9] text-[#162436]'
              }`}
            >
              {guests.length}
            </span>
          </button>
        </div>

        {/* Contextual Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#475569]" />
          <input
            type="text"
            value={domainView === 'bookings' ? bookingSearch : guestSearch}
            onChange={(e) =>
              domainView === 'bookings'
                ? setBookingSearch(e.target.value)
                : setGuestSearch(e.target.value)
            }
            placeholder={
              domainView === 'bookings'
                ? 'Search by guest or room...'
                : 'Search by name, email, or phone...'
            }
            className="w-full pl-10 pr-3.5 py-2 bg-white border border-[#162436]/15 rounded-xl text-xs text-[#0F172A] placeholder-[#475569]/60 focus:outline-none focus:border-[#162436]"
          />
        </div>
      </div>

      {/* RESERVATIONS VIEW */}
      {domainView === 'bookings' && (
        <>
          <div className="flex flex-wrap gap-2 p-1 bg-white border border-[#162436]/15 rounded-2xl">
            {statusTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveStatusTab(tab.key)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeStatusTab === tab.key
                    ? 'bg-[#C26D1F]/15 text-[#C26D1F] border border-[#C26D1F]/35 shadow-sm'
                    : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F4F6F9]'
                }`}
              >
                {tab.label}
                {tab.key !== 'all' && (
                  <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-[#F4F6F9] text-[10px] font-mono">
                    {bookings.filter((b) => b.status === tab.key).length}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-white border border-[#162436]/15 shadow-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-white text-[#475569] uppercase tracking-wider font-semibold border-b border-[#162436]/15">
                  <tr>
                    <th className="py-3.5 px-6"></th>
                    <th className="py-3.5 px-6">Guest</th>
                    <th className="py-3.5 px-6">Room</th>
                    <th className="py-3.5 px-6">Check-in</th>
                    <th className="py-3.5 px-6">Check-out</th>
                    <th className="py-3.5 px-6 text-center">Status</th>
                    <th className="py-3.5 px-6 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#162436]/10 text-[#0F172A]">
                  {filteredBookings.map((booking) => {
                    const isExpanded = expandedBookingId === booking.id;
                    return (
                      <React.Fragment key={booking.id}>
                        <tr
                          className="hover:bg-[#F4F6F9] transition-colors cursor-pointer"
                          onClick={() => setExpandedBookingId(isExpanded ? null : booking.id)}
                        >
                          <td className="py-4 px-3 text-center">
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-[#475569] inline" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-[#475569] inline" />
                            )}
                          </td>
                          <td className="py-4 px-6">
                            <span className="font-bold text-sm text-[#0F172A]">{booking.guestName}</span>
                          </td>
                          <td className="py-4 px-6">
                            <span className="px-2 py-0.5 rounded-md bg-[#F4F6F9] text-[#162436] text-[11px] font-semibold">
                              {booking.roomNumber}
                            </span>
                            <span className="ml-1.5 text-[11px] text-[#475569]">{booking.roomType}</span>
                          </td>
                          <td className="py-4 px-6 text-[11px] font-mono text-[#162436]">{booking.checkIn}</td>
                          <td className="py-4 px-6 text-[11px] font-mono text-[#162436]">{booking.checkOut}</td>
                          <td className="py-4 px-6 text-center">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusStyles[booking.status]}`}>
                              {statusLabels[booking.status]}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-right font-bold text-sm text-[#0F172A]">
                            {formatCurrency(booking.total)}
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-white">
                            <td colSpan={7} className="px-6 py-4">
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                                <div className="space-y-2">
                                  <h4 className="text-[11px] font-bold uppercase text-[#475569] tracking-wider">Details</h4>
                                  <div className="flex justify-between">
                                    <span className="text-[#475569]">Booking ID</span>
                                    <span className="text-[#0F172A] font-mono text-[10px]">{booking.id.slice(-8)}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-[#475569]">Created</span>
                                    <span className="text-[#0F172A]">{booking.createdAt}</span>
                                  </div>
                                </div>
                                <div className="space-y-2">
                                  <h4 className="text-[11px] font-bold uppercase text-[#475569] tracking-wider">Actions</h4>
                                  <div className="flex flex-wrap gap-2">
                                    {booking.status === 'PENDING' && (
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onUpdateBookingStatus(booking.id, 'CONFIRMED');
                                        }}
                                        className="px-3 py-1.5 bg-blue-500/20 text-blue-700 text-[11px] font-bold rounded-lg border border-blue-500/30 hover:bg-blue-500/30 cursor-pointer"
                                      >
                                        <CheckCircle className="w-3 h-3 inline mr-1" />Confirm
                                      </button>
                                    )}
                                    {booking.status === 'CONFIRMED' && (
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onUpdateBookingStatus(booking.id, 'CHECKED_IN');
                                        }}
                                        className="px-3 py-1.5 bg-emerald-500/20 text-emerald-700 text-[11px] font-bold rounded-lg border border-emerald-500/30 hover:bg-emerald-500/30 cursor-pointer"
                                      >
                                        Check In
                                      </button>
                                    )}
                                    {booking.status === 'CHECKED_IN' && (
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onUpdateBookingStatus(booking.id, 'CHECKED_OUT');
                                        }}
                                        className="px-3 py-1.5 bg-[#162436]/10 text-[#162436] text-[11px] font-bold rounded-lg border border-[#162436]/25 hover:bg-slate-600 cursor-pointer"
                                      >
                                        Check Out
                                      </button>
                                    )}
                                    {(booking.status === 'PENDING' || booking.status === 'CONFIRMED') && (
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onUpdateBookingStatus(booking.id, 'CANCELLED');
                                        }}
                                        className="px-3 py-1.5 bg-red-500/20 text-red-700 text-[11px] font-bold rounded-lg border border-red-500/30 hover:bg-red-500/30 cursor-pointer"
                                      >
                                        <XCircle className="w-3 h-3 inline mr-1" />Cancel
                                      </button>
                                    )}
                                  </div>
                                </div>
                                {booking.specialRequests && (
                                  <div className="space-y-2">
                                    <h4 className="text-[11px] font-bold uppercase text-[#475569] tracking-wider">Special Requests</h4>
                                    <p className="text-[#162436] flex items-start gap-1.5">
                                      <AlertCircle className="w-3 h-3 text-[#C26D1F] flex-shrink-0 mt-0.5" />
                                      {booking.specialRequests}
                                    </p>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                  {filteredBookings.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-[#475569] text-xs">
                        <CalendarCheck className="w-8 h-8 mx-auto mb-2 text-[#475569]" />
                        No bookings found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* GUEST DIRECTORY VIEW */}
      {domainView === 'guests' && (
        <div className="rounded-2xl bg-white border border-[#162436]/15 shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white text-[#475569] uppercase tracking-wider font-semibold border-b border-[#162436]/15">
                <tr>
                  <th className="py-3.5 px-6"></th>
                  <th className="py-3.5 px-6">Name</th>
                  <th className="py-3.5 px-6">Email</th>
                  <th className="py-3.5 px-6">Phone</th>
                  <th className="py-3.5 px-6 text-center">VIP</th>
                  <th className="py-3.5 px-6 text-center">Bookings</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#162436]/10 text-[#0F172A]">
                {filteredGuests.map((guest) => {
                  const isExpanded = expandedGuestId === guest.id;
                  return (
                    <React.Fragment key={guest.id}>
                      <tr
                        className="hover:bg-[#F4F6F9] transition-colors cursor-pointer"
                        onClick={() => setExpandedGuestId(isExpanded ? null : guest.id)}
                      >
                        <td className="py-4 px-3 text-center">
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 text-[#475569] inline" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-[#475569] inline" />
                          )}
                        </td>
                        <td className="py-4 px-6">
                          {editingGuestId === guest.id ? (
                            <input
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              onClick={(e) => e.stopPropagation()}
                              className="w-full px-2.5 py-1.5 bg-white border border-[#162436]/20 rounded-lg text-xs text-[#0F172A] focus:outline-none focus:border-[#162436]"
                            />
                          ) : (
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-full bg-[#F4F6F9] text-[#C26D1F] font-bold text-xs flex items-center justify-center border border-[#162436]/20 flex-shrink-0">
                                {guest.name
                                  .split(' ')
                                  .map((n) => n[0])
                                  .join('')
                                  .toUpperCase()
                                  .slice(0, 2)}
                              </div>
                              <span className="font-bold text-sm text-[#0F172A]">{guest.name}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-4 px-6">
                          {editingGuestId === guest.id ? (
                            <input
                              value={editEmail}
                              onChange={(e) => setEditEmail(e.target.value)}
                              onClick={(e) => e.stopPropagation()}
                              className="w-full px-2.5 py-1.5 bg-white border border-[#162436]/20 rounded-lg text-xs text-[#0F172A] focus:outline-none focus:border-[#162436]"
                            />
                          ) : (
                            <span className="text-[#162436] text-[11px]">{guest.email}</span>
                          )}
                        </td>
                        <td className="py-4 px-6">
                          {editingGuestId === guest.id ? (
                            <input
                              value={editPhone}
                              onChange={(e) => setEditPhone(e.target.value)}
                              onClick={(e) => e.stopPropagation()}
                              className="w-full px-2.5 py-1.5 bg-white border border-[#162436]/20 rounded-lg text-xs text-[#0F172A] focus:outline-none focus:border-[#162436]"
                            />
                          ) : (
                            <span className="text-[#162436] text-[11px] font-mono">{guest.phone}</span>
                          )}
                        </td>
                        <td className="py-4 px-6 text-center" onClick={(e) => e.stopPropagation()}>
                          {editingGuestId === guest.id ? (
                            <button
                              type="button"
                              onClick={() => setEditIsVip(!editIsVip)}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold border cursor-pointer ${
                                editIsVip
                                  ? 'bg-[#C26D1F]/15 border-[#C26D1F]/35 text-[#C26D1F]'
                                  : 'bg-[#F4F6F9] border-[#162436]/20 text-[#475569]'
                              }`}
                            >
                              {editIsVip ? 'VIP' : 'Standard'}
                            </button>
                          ) : (
                            guest.isVip && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#C26D1F]/15 border border-[#C26D1F]/35 text-[#C26D1F] text-[10px] font-bold">
                                <Crown className="w-2.5 h-2.5" />
                                VIP
                              </span>
                            )
                          )}
                        </td>
                        <td className="py-4 px-6 text-center">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#F4F6F9] text-[#162436] text-[11px] font-bold border border-[#162436]/20">
                            {guest.bookingsCount}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right" onClick={(e) => e.stopPropagation()}>
                          {editingGuestId === guest.id ? (
                            <div className="flex justify-end gap-1">
                              <button
                                onClick={() => saveEditGuest(guest.id)}
                                className="p-1.5 rounded-lg bg-emerald-500/20 text-[#274060] hover:bg-emerald-500/30 transition-colors cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setEditingGuestId(null)}
                                className="p-1.5 rounded-lg bg-[#F4F6F9] text-[#475569] hover:text-[#0F172A] transition-colors cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openBookStayForGuest(guest.id)}
                                className="px-2.5 py-1 rounded-lg bg-[#C26D1F]/15 hover:bg-[#162436] hover:text-white hover:border-[#162436] border border-[#C26D1F]/35 text-[#C26D1F] text-[11px] font-semibold transition-colors cursor-pointer"
                              >
                                Book Stay
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditGuest(guest)}
                                className="p-1.5 rounded-lg bg-[#F4F6F9] hover:bg-[#162436] text-[#162436] hover:text-white transition-colors cursor-pointer"
                                title="Edit Guest"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-white">
                          <td colSpan={7} className="px-6 py-4">
                            <div className="space-y-3">
                              <h4 className="text-[11px] font-bold uppercase text-[#475569] tracking-wider">
                                Booking History
                              </h4>
                              {guest.bookings && guest.bookings.length > 0 ? (
                                <div className="space-y-2">
                                  {guest.bookings.map((b) => (
                                    <div
                                      key={b.id}
                                      className="flex items-center justify-between p-3 rounded-xl bg-[#F4F6F9] border border-[#162436]/15 text-xs"
                                    >
                                      <div className="flex items-center gap-4">
                                        <div className="text-[11px] text-[#162436]">
                                          <span className="font-semibold">{b.roomNumber}</span> | {b.roomType}
                                        </div>
                                        <div className="text-[11px] text-[#475569] font-mono">
                                          {b.checkIn} → {b.checkOut}
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-3">
                                        <span
                                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                            statusStyles[b.status] || 'bg-[#F4F6F9] text-[#162436] border-[#162436]/20'
                                          }`}
                                        >
                                          {b.status.replace('_', ' ')}
                                        </span>
                                        <span className="font-bold text-[#0F172A]">{formatCurrency(b.total)}</span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-xs text-[#475569]">No booking history</p>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
                {filteredGuests.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-[#475569] text-xs">
                      <Users className="w-8 h-8 mx-auto mb-2 text-[#475569]" />
                      No guests found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Booking Modal */}
      {isAddBookingOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-lg bg-[#151921] border border-[#162436]/20 rounded-2xl p-6 text-[#0F172A] shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#162436]/15 mb-4">
              <h3 className="text-base font-bold text-[#0F172A]">New Booking</h3>
              <button onClick={() => setIsAddBookingOpen(false)} className="text-[#475569] hover:text-[#0F172A] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddBookingSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[#162436]">Guest</label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddBookingOpen(false);
                      setIsAddGuestOpen(true);
                    }}
                    className="text-[11px] text-[#C26D1F] hover:underline cursor-pointer"
                  >
                    + New Guest Profile
                  </button>
                </div>
                <select
                  required
                  value={newGuestId}
                  onChange={(e) => setNewGuestId(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#162436]/20 rounded-xl text-sm text-[#0F172A] focus:outline-none focus:border-[#162436]"
                >
                  <option value="">Select guest...</option>
                  {guests.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.email || g.phone})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#162436] mb-1">Room</label>
                <select
                  required
                  value={newRoomId}
                  onChange={(e) => setNewRoomId(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#162436]/20 rounded-xl text-sm text-[#0F172A] focus:outline-none focus:border-[#162436]"
                >
                  <option value="">Select room...</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      Room {r.number} ({r.roomTypeName} | ETB {r.basePrice.toLocaleString()}/night)
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#162436] mb-1">Check-in Date</label>
                  <input
                    type="date"
                    required
                    value={newCheckIn}
                    onChange={(e) => setNewCheckIn(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white border border-[#162436]/20 rounded-xl text-sm text-[#0F172A] focus:outline-none focus:border-[#162436]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#162436] mb-1">Check-out Date</label>
                  <input
                    type="date"
                    required
                    value={newCheckOut}
                    onChange={(e) => setNewCheckOut(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white border border-[#162436]/20 rounded-xl text-sm text-[#0F172A] focus:outline-none focus:border-[#162436]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#162436] mb-1">Special Requests</label>
                <textarea
                  placeholder="Any special requests or notes..."
                  value={newRequests}
                  onChange={(e) => setNewRequests(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#162436]/20 rounded-xl text-sm text-[#0F172A] focus:outline-none focus:border-[#162436] resize-none h-20"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2 border-t border-[#162436]/15">
                <button
                  type="button"
                  onClick={() => setIsAddBookingOpen(false)}
                  className="px-3 py-1.5 text-xs text-[#475569] hover:text-[#0F172A] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#C26D1F] hover:bg-[#162436] hover:text-white text-[#0F172A] font-bold text-xs rounded-xl shadow-md cursor-pointer"
                >
                  Create Booking
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Guest Modal */}
      {isAddGuestOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md bg-[#151921] border border-[#162436]/20 rounded-2xl p-6 text-[#0F172A] shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#162436]/15 mb-4">
              <h3 className="text-base font-bold text-[#0F172A]">Add Guest</h3>
              <button onClick={() => setIsAddGuestOpen(false)} className="text-[#475569] hover:text-[#0F172A] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddGuestSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#162436] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Abebe Kebede"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#162436]/20 rounded-xl text-sm text-[#0F172A] focus:outline-none focus:border-[#162436]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#162436] mb-1">Email</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. abebe@example.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#162436]/20 rounded-xl text-sm text-[#0F172A] focus:outline-none focus:border-[#162436]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#162436] mb-1">Phone</label>
                <input
                  type="tel"
                  placeholder="e.g. +251 91 100 0000"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#162436]/20 rounded-xl text-sm text-[#0F172A] focus:outline-none focus:border-[#162436]"
                />
              </div>
              <div className="flex items-center gap-3">
                <label className="text-xs font-semibold text-[#162436]">VIP Status</label>
                <button
                  type="button"
                  onClick={() => setNewIsVip(!newIsVip)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                    newIsVip
                      ? 'bg-[#C26D1F]/15 text-[#C26D1F] border-[#C26D1F]/35'
                      : 'bg-[#F4F6F9] text-[#475569] border-[#162436]/20'
                  }`}
                >
                  <Crown className="w-3 h-3 inline mr-1" />
                  {newIsVip ? 'VIP' : 'Standard'}
                </button>
              </div>
              <div className="pt-2 flex justify-end gap-2 border-t border-[#162436]/15">
                <button
                  type="button"
                  onClick={() => setIsAddGuestOpen(false)}
                  className="px-3 py-1.5 text-xs text-[#475569] hover:text-[#0F172A] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#C26D1F] hover:bg-[#162436] hover:text-white text-[#0F172A] font-bold text-xs rounded-xl shadow-md cursor-pointer"
                >
                  Add Guest
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
