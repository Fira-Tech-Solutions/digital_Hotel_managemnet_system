import { useEffect, useState, useCallback, useMemo, useRef, FormEvent } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  Download,
  CalendarPlus,
  CreditCard,
  ShieldCheck,
  Receipt,
  Search,
  Save,
  UserCheck,
} from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { FaydaVerifyButton } from '../components/FaydaVerifyButton';
import { useHotel } from '../context/HotelContext';
import {
  getPublicBookingByToken,
  getPublicBookingPdfUrl,
  initializeBookingPayment,
  updatePublicBookingPreferences,
  submitPublicPreCheckIn,
  formatBookingMoney,
  PublicBookingConfirmation,
  FaydaVerifiedProfile,
} from '../lib/api';
import { clearBookingDraft } from '../store/bookingDraftStore';

function formatDisplayDate(dateStr?: string | null) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function toIcsUtcDate(dateStr: string, defaultHourUtc = 11) {
  const d = new Date(dateStr);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(defaultHourUtc).padStart(2, '0');
  return `${year}${month}${day}T${hh}0000Z`;
}

function downloadCalendarIcs(booking: PublicBookingConfirmation, hotelName: string) {
  const dtStart = toIcsUtcDate(booking.checkInDate, 11); // 14:00 EAT
  const dtEnd = toIcsUtcDate(booking.checkOutDate, 8); // 11:00 EAT
  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const roomName = booking.roomType?.name || 'Hotel Suite';
  const address = booking.hotel?.address || booking.hotel?.city || 'Adama, Ethiopia';

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Dembel View International Hotel//Reservation Ticket//EN',
    'BEGIN:VEVENT',
    `UID:${booking.confirmationCode}@dembelview`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${hotelName} — ${roomName} (${booking.confirmationCode})`,
    `DESCRIPTION:Reservation Reference: ${booking.confirmationCode}\\nGuest: ${
      booking.guest?.fullName || booking.guest?.firstName || 'Guest'
    }\\nStatus: ${booking.status}`,
    `LOCATION:${address}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsLines], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${booking.confirmationCode}-stay.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const FALLBACK_BOOKING_HERO_IMG =
  'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=1200&q=80';

export default function BookingConfirmationPage() {
  const [searchParams] = useSearchParams();
  const { hotel, rooms, refreshRooms } = useHotel();

  const ref = searchParams.get('ref') || '';
  const token = searchParams.get('token') || '';
  const txRef = searchParams.get('tx_ref') || searchParams.get('trx_ref');

  const [booking, setBooking] = useState<PublicBookingConfirmation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryingPayment, setRetryingPayment] = useState(false);

  const [specialRequests, setSpecialRequests] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSavedMsg, setNotesSavedMsg] = useState<string | null>(null);
  const [holdRemainingSecs, setHoldRemainingSecs] = useState<number | null>(null);

  // Pre-Check-In KYC registration state
  const [kycFullName, setKycFullName] = useState('');
  const [kycIdType, setKycIdType] = useState<'FAYDA_ID' | 'KEBELE_ID' | 'PASSPORT' | 'RESIDENCE_PERMIT'>('FAYDA_ID');
  const [kycIdNumber, setKycIdNumber] = useState('');
  const [kycIdExpiry, setKycIdExpiry] = useState('');
  const [kycPhone, setKycPhone] = useState('');
  const [kycEmail, setKycEmail] = useState('');
  const [savingKyc, setSavingKyc] = useState(false);
  const [kycSavedMsg, setKycSavedMsg] = useState<string | null>(null);
  const [kycHighlight, setKycHighlight] = useState(false);
  const kycNameRef = useRef<HTMLInputElement | null>(null);

  const loadBooking = useCallback(async () => {
    if (!ref || !token) {
      setError('Missing booking reference or secure magic token.');
      setLoading(false);
      return;
    }

    try {
      const res = await getPublicBookingByToken(ref, token, txRef);
      if (res.success && res.data) {
        setBooking(res.data);
        setSpecialRequests((prev) => (prev === '' ? res.data.specialRequests || '' : prev));
        setKycFullName((prev) =>
          prev === ''
            ? res.data.guest?.fullName ||
              `${res.data.guest?.firstName || ''} ${res.data.guest?.lastName || ''}`.trim()
            : prev
        );
        setKycPhone((prev) => (prev === '' ? res.data.guest?.phone || '+251' : prev));
        setKycEmail((prev) => (prev === '' ? res.data.guest?.email || '' : prev));
        if (res.data.guestType === 'INTERNATIONAL_TOURIST') {
          setKycIdType('PASSPORT');
        } else if (res.data.guestType === 'FOREIGN_RESIDENT') {
          setKycIdType('RESIDENCE_PERMIT');
        }
        if (res.data.status === 'CONFIRMED' || res.data.paymentStatus === 'COMPLETED') {
          clearBookingDraft();
          refreshRooms().catch(() => {});
        }
        setError(null);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load booking details.');
    } finally {
      setLoading(false);
    }
  }, [ref, token, txRef, refreshRooms]);

  useEffect(() => {
    loadBooking();
  }, [loadBooking]);

  // Poll every 2.5s while status is PENDING_PAYMENT (so webhook / gateway return finalizes cleanly)
  useEffect(() => {
    if (!booking || booking.status !== 'PENDING_PAYMENT') return;
    let attempts = 0;
    const timer = setInterval(() => {
      attempts += 1;
      if (attempts > 24) {
        clearInterval(timer);
        return;
      }
      loadBooking();
    }, 2500);
    return () => clearInterval(timer);
  }, [booking, loadBooking]);

  // Live countdown for 20-minute room hold
  useEffect(() => {
    if (!booking?.expiresAt || booking.status !== 'PENDING_PAYMENT') {
      setHoldRemainingSecs(null);
      return;
    }
    const updateCountdown = () => {
      const secs = Math.max(0, Math.floor((new Date(booking.expiresAt!).getTime() - Date.now()) / 1000));
      setHoldRemainingSecs(secs);
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [booking?.expiresAt, booking?.status]);

  const verificationQrUrl = useMemo(() => {
    if (typeof window === 'undefined' || !ref || !token) return ref || 'HOTEL-TICKET';
    return `${window.location.origin}/booking/confirmation?ref=${encodeURIComponent(ref)}&token=${encodeURIComponent(token)}`;
  }, [ref, token]);

  const handleCompletePayment = async () => {
    if (!booking) return;
    setRetryingPayment(true);
    setError(null);
    try {
      const res = await initializeBookingPayment({
        orderId: booking.id,
        customerEmail: booking.guest?.email || undefined,
        customerName:
          booking.guest?.fullName ||
          `${booking.guest?.firstName || ''} ${booking.guest?.lastName || ''}`.trim() ||
          undefined,
      });
      if (res.success && res.data?.checkoutUrl) {
        window.location.href = res.data.checkoutUrl;
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to open payment gateway.');
    } finally {
      setRetryingPayment(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!ref || !token) return;
    setSavingNotes(true);
    setNotesSavedMsg(null);
    try {
      const res = await updatePublicBookingPreferences(ref, token, { specialRequests });
      if (res.success) {
        setBooking((prev) => (prev ? { ...prev, specialRequests: res.data.specialRequests } : prev));
        setNotesSavedMsg('Arrival notes updated for Front Desk.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to update notes');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleFaydaPreCheckInVerified = useCallback(
    (profile: FaydaVerifiedProfile) => {
      setKycFullName(profile.fullName || kycFullName);
      setKycPhone(profile.phoneNumber || kycPhone);
      setKycEmail(profile.email || kycEmail);
      setKycIdType('FAYDA_ID');
      loadBooking();
    },
    [kycFullName, kycPhone, kycEmail, loadBooking]
  );

  const handleFocusManualKyc = useCallback(() => {
    setKycHighlight(true);
    setTimeout(() => {
      kycNameRef.current?.focus();
    }, 150);
  }, []);

  const handleSavePreCheckInKyc = async (e: FormEvent) => {
    e.preventDefault();
    if (!ref || !token) return;
    setSavingKyc(true);
    setKycSavedMsg(null);
    setError(null);
    try {
      const res = await submitPublicPreCheckIn(ref, token, {
        fullName: kycFullName.trim(),
        idType: kycIdType,
        idNumber: kycIdNumber.trim(),
        idExpiryDate: kycIdExpiry || undefined,
        phoneNumber: kycPhone.trim(),
        email: kycEmail.trim() || undefined,
      });
      if (res.success && res.data) {
        setBooking(res.data);
        setKycIdNumber('');
        setKycSavedMsg('Pre-check-in identity details encrypted and registered with Front Desk.');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to save pre-check-in details.');
    } finally {
      setSavingKyc(false);
    }
  };

  const hotelName = booking?.hotel?.name || hotel?.name || 'Dembel View International Hotel';
  const heroImage =
    (booking?.roomType?.id
      ? rooms.find((r) => r.id === booking.roomType.id)?.images?.[0]
      : undefined) ||
    rooms[0]?.images?.[0] ||
    FALLBACK_BOOKING_HERO_IMG;

  if (loading) {
    return (
      <div>
        <PageHero
          eyebrow="Digital Pass & Receipt"
          title="Loading Reservation..."
          subtitle="Retrieving your encrypted booking ticket and Ethiopian fiscal summary."
          image={heroImage}
        />
        <div className="py-24 flex flex-col items-center justify-center gap-4 text-ivory/60">
          <Loader2 className="w-8 h-8 animate-spin text-gold" />
          <p className="text-sm">Checking payment & reservation status...</p>
        </div>
      </div>
    );
  }

  if (error && !booking) {
    return (
      <div>
        <PageHero
          eyebrow="Reservation Lookup"
          title="Reservation Access Required"
          subtitle="Access your booking without an account using your magic link or OTP verification."
          image={heroImage}
        />
        <section className="py-20 px-6">
          <div className="max-w-lg mx-auto bg-surface border border-[#162436]/15 p-8 text-center space-y-5">
            <AlertCircle className="w-10 h-10 text-amber-400 mx-auto" />
            <p className="text-sm text-ivory/75">{error}</p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                to="/booking/lookup"
                className="inline-flex items-center gap-2 px-6 py-3 bg-gold text-primary font-semibold text-xs uppercase tracking-[0.15em]"
              >
                <Search className="w-4 h-4" />
                <span>Find My Booking (OTP)</span>
              </Link>
              <Link
                to="/booking"
                className="px-6 py-3 border border-[#162436]/25 text-ivory/75 text-xs uppercase tracking-[0.15em]"
              >
                New Reservation
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (!booking) return null;

  const isConfirmed = booking.status === 'CONFIRMED' || booking.status === 'CHECKED_IN' || booking.paymentStatus === 'COMPLETED';
  const isPendingPayment = booking.status === 'PENDING_PAYMENT';
  const isExpired = booking.status === 'EXPIRED';
  const cur = booking.currency || 'ETB';
  const pdfUrl = getPublicBookingPdfUrl(booking.confirmationCode, token);
  const paymentRef =
    booking.latestTransaction?.chapaReference ||
    booking.paymentGatewayRef ||
    booking.latestTransaction?.txRef ||
    txRef ||
    'Pending';

  const holdMins = holdRemainingSecs != null ? Math.floor(holdRemainingSecs / 60) : null;
  const holdSecs = holdRemainingSecs != null ? String(holdRemainingSecs % 60).padStart(2, '0') : null;

  return (
    <div>
      <PageHero
        eyebrow={isConfirmed ? 'Confirmed Reservation' : 'Reservation Portal'}
        title={isConfirmed ? 'Your Digital Booking Pass' : 'Complete Your Reservation'}
        subtitle={`${hotelName} | No account needed — bookmark or save this private pass for instant check-in.`}
        image={heroImage}
      />

      <section className="py-14 sm:py-20 px-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Status Banner */}
          {isPendingPayment && (
            <div className="p-5 bg-amber-500/10 border border-amber-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                {txRef ? (
                  <Loader2 className="w-5 h-5 text-amber-700 animate-spin shrink-0 mt-0.5" />
                ) : (
                  <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                )}
                <div className="text-xs space-y-1">
                  <p className="font-semibold text-amber-800 uppercase tracking-wider">
                    {txRef ? 'Verifying your payment...' : '20-Minute Room Hold Active (Awaiting Payment)'}
                  </p>
                  <p className="text-ivory/70">
                    {holdMins !== null
                      ? `Your room inventory is held for ${holdMins}:${holdSecs}. Complete payment below to lock your booking & receive your PDF ticket.`
                      : 'Complete your payment to confirm your stay.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCompletePayment}
                disabled={retryingPayment}
                className="shrink-0 inline-flex items-center gap-2 px-5 py-2.5 bg-gold text-primary font-semibold text-xs uppercase tracking-[0.15em] hover:bg-[#162436] hover:text-[#F4F6F9] cursor-pointer"
              >
                {retryingPayment ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
                <span>Pay Now ({cur})</span>
              </button>
            </div>
          )}

          {isExpired && (
            <div className="p-5 bg-red-500/10 border border-red-400/30 flex items-center justify-between gap-4">
              <div className="text-xs text-red-700">
                <strong className="uppercase tracking-wider block mb-1">Hold Expired</strong>
                The 20-minute payment hold for this booking expired and the room returned to availability.
              </div>
              <Link
                to="/booking"
                className="px-4 py-2 bg-gold text-primary text-xs font-semibold uppercase tracking-wider shrink-0"
              >
                Book Again
              </Link>
            </div>
          )}

          {error && (
            <div className="p-4 bg-red-500/10 border border-red-400/30 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Main Pass Card: QR + Stay Info + Receipt */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left/Top: QR E-Ticket Card */}
            <div className="bg-surface border border-gold/30 p-6 flex flex-col items-center text-center justify-between space-y-5">
              <div className="w-full flex items-center justify-between text-xs">
                <span className="text-ivory/40 uppercase tracking-widest">E-Ticket QR</span>
                <span
                  className={`px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider border ${
                    isConfirmed
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-700'
                      : isExpired
                      ? 'bg-red-500/15 border-red-400/40 text-red-700'
                      : 'bg-amber-500/15 border-amber-400/40 text-amber-700'
                  }`}
                >
                  {booking.status}
                </span>
              </div>

              <div className="p-4 bg-white rounded-sm shadow-lg">
                <QRCodeSVG value={verificationQrUrl} size={172} level="M" includeMargin={false} />
              </div>

              <div className="space-y-1">
                <p className="text-[10px] uppercase tracking-[0.25em] text-gold font-semibold">
                  Booking Reference
                </p>
                <p className="font-mono text-2xl font-bold text-ivory tracking-wide">
                  {booking.confirmationCode}
                </p>
                <p className="text-[11px] text-ivory/45">
                  Present this QR code at {hotelName} Front Desk for fast check-in.
                </p>
              </div>

              <div className="w-full space-y-2.5 pt-2">
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-gold text-primary font-semibold text-xs uppercase tracking-[0.15em] hover:bg-[#162436] hover:text-[#F4F6F9] transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Download PDF Ticket & Receipt</span>
                </a>
                <button
                  type="button"
                  onClick={() => downloadCalendarIcs(booking, hotelName)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#162436]/25 text-ivory/80 hover:text-[#162436] hover:border-[#162436]/50 text-xs uppercase tracking-[0.15em] transition-colors cursor-pointer"
                >
                  <CalendarPlus className="w-4 h-4" />
                  <span>Add to Calendar (.ics)</span>
                </button>
              </div>
            </div>

            {/* Right 2 Cols: Stay Details & Ethiopian Tax Receipt */}
            <div className="lg:col-span-2 bg-surface border border-[#162436]/15 p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#162436]/15">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className={`w-5 h-5 ${isConfirmed ? 'text-emerald-600' : 'text-gold'}`} />
                  <h2 className="font-display text-2xl text-ivory font-semibold">
                    {booking.roomType?.name || 'Reservation'}
                    {(booking.roomCount || 1) > 1 ? ` (${booking.roomCount} Rooms)` : ''}
                  </h2>
                </div>
                {booking.assignedRooms && booking.assignedRooms.length > 0 ? (
                  <span className="px-3 py-1 bg-gold/10 border border-gold/30 text-gold text-xs font-mono">
                    Room{booking.assignedRooms.length > 1 ? 's' : ''} #{booking.assignedRooms.map((r) => r.number).join(', #')}
                  </span>
                ) : (
                  booking.room?.number && (
                    <span className="px-3 py-1 bg-gold/10 border border-gold/30 text-gold text-xs font-mono">
                      Room #{booking.room.number}
                    </span>
                  )
                )}
              </div>

              {/* Stay Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div className="p-3 bg-primary/50 border border-[#162436]/15">
                  <p className="text-ivory/40 mb-1">Check-in</p>
                  <p className="text-ivory font-medium">{formatDisplayDate(booking.checkInDate)}</p>
                </div>
                <div className="p-3 bg-primary/50 border border-[#162436]/15">
                  <p className="text-ivory/40 mb-1">Check-out</p>
                  <p className="text-ivory font-medium">{formatDisplayDate(booking.checkOutDate)}</p>
                </div>
                <div className="p-3 bg-primary/50 border border-[#162436]/15">
                  <p className="text-ivory/40 mb-1">Duration</p>
                  <p className="text-ivory font-medium">
                    {booking.nights} Night{booking.nights > 1 ? 's' : ''} | {booking.adults} Adults
                    {booking.children > 0 ? `, ${booking.children} Child` : ''}
                  </p>
                </div>
                <div className="p-3 bg-primary/50 border border-[#162436]/15">
                  <p className="text-ivory/40 mb-1">Primary Booker</p>
                  <p className="text-ivory font-medium truncate">
                    {booking.guest?.fullName || `${booking.guest?.firstName} ${booking.guest?.lastName}`}
                  </p>
                </div>
              </div>

              {/* Itemized Ethiopian Fiscal Receipt */}
              <div className="bg-primary/60 border border-[#162436]/15 p-5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-[#162436]/15">
                  <span className="flex items-center gap-2 text-gold font-semibold uppercase tracking-wider">
                    <Receipt className="w-4 h-4" />
                    Itemized Ethiopian Tax Receipt ({cur})
                  </span>
                  {booking.fsNumber && (
                    <span className="font-mono text-emerald-700">FS #{booking.fsNumber}</span>
                  )}
                </div>

                <div className="flex justify-between py-1">
                  <span className="text-ivory/50">
                    Base Room Rate ({booking.nights} {booking.nights === 1 ? 'night' : 'nights'}
                    {(booking.roomCount || 1) > 1 ? ` × ${booking.roomCount} rooms` : ''})
                  </span>
                  <span className="font-mono text-ivory">{formatBookingMoney(booking.baseRoomRate, cur)}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-ivory/50">Service Charge (10%)</span>
                  <span className="font-mono text-ivory">{formatBookingMoney(booking.serviceCharge, cur)}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-ivory/50">VAT (15% on Room + Service Charge)</span>
                  <span className="font-mono text-ivory">{formatBookingMoney(booking.vatAmount, cur)}</span>
                </div>
                {Number(booking.withholdingTaxAmount) > 0 && (
                  <div className="flex justify-between py-1 text-amber-700">
                    <span>Corporate Withholding Tax (2%)</span>
                    <span className="font-mono">-{formatBookingMoney(booking.withholdingTaxAmount, cur)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2.5 border-t border-[#162436]/15 items-baseline">
                  <span className="text-ivory font-semibold">
                    {isConfirmed ? `Total Paid (${cur})` : `Total Payable (${cur})`}
                  </span>
                  <span className="font-display text-2xl text-gold font-semibold">
                    {formatBookingMoney(booking.netPayableAmount || booking.totalPayable, cur)}
                  </span>
                </div>

                <div className="pt-2 border-t border-[#162436]/15 flex flex-wrap justify-between gap-2 text-[11px] text-ivory/50">
                  <span>Payment Ref: <strong className="font-mono text-ivory/80">{paymentRef}</strong></span>
                  <span>
                    Channel:{' '}
                    <strong className="text-ivory/80">
                      {booking.latestTransaction?.paymentMethod || booking.paymentGatewayMethod || 'Chapa'}
                    </strong>
                  </span>
                </div>

                {booking.isCorporate && (
                  <div className="pt-2 border-t border-[#162436]/15 text-[11px] text-ivory/60">
                    Corporate Billing: <strong className="text-ivory">{booking.companyName}</strong> | TIN:{' '}
                    <span className="font-mono">{booking.companyTin}</span>
                  </div>
                )}
              </div>

              {/* Pre-Check-In Notes & Cancellation Snapshot */}
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="block text-[11px] uppercase tracking-wider text-ivory/50">
                    Pre-Check-In Arrival Time & Special Requests
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={specialRequests}
                      onChange={(e) => {
                        setNotesSavedMsg(null);
                        setSpecialRequests(e.target.value);
                      }}
                      placeholder="e.g. Late arrival at 21:00, quiet high floor room..."
                      className="flex-1 rounded-xl bg-[#F4F6F9] border border-[#162436]/15 px-3.5 py-2.5 text-xs text-ivory focus:outline-none focus:border-[#162436]"
                    />
                    <button
                      type="button"
                      onClick={handleSaveNotes}
                      disabled={savingNotes}
                      className="px-4 py-2.5 border border-gold/40 text-gold hover:bg-[#162436]/10 text-xs uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {savingNotes ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      <span>Save</span>
                    </button>
                  </div>
                  {notesSavedMsg && <p className="text-[11px] text-emerald-600">{notesSavedMsg}</p>}
                </div>

                {booking.cancellationPolicySnapshot && (
                  <div className="p-3.5 bg-primary/40 border border-[#162436]/15 text-[11px] text-ivory/55 leading-relaxed flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-gold shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-ivory/80 uppercase tracking-wider block mb-0.5">
                        Snapshotted Cancellation Policy
                      </strong>
                      {booking.cancellationPolicySnapshot}
                    </div>
                  </div>
                )}

                {/* Pre-Check-In Digital KYC Registration (VeriFayda 2.0 + Manual Fallback) */}
                <div className="pt-4 border-t border-[#162436]/15 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-xs font-semibold text-gold uppercase tracking-wider">
                      <UserCheck className="w-4 h-4" />
                      <span>Pre-Check-In Guest ID Registration</span>
                    </h3>
                    {(booking.guest?.kycVerified || booking.occupyingGuests?.[0]?.kycVerified) && (
                      <span className="px-2.5 py-0.5 bg-emerald-500/15 border border-emerald-400/30 text-emerald-700 text-[10px] font-semibold uppercase tracking-wider">
                        VeriFayda Verified
                      </span>
                    )}
                    {!booking.guest?.kycVerified && booking.occupyingGuests?.[0]?.idNumberMasked && (
                      <span className="px-2.5 py-0.5 bg-gold/10 border border-gold/30 text-gold text-[10px] font-mono">
                        ID On File: {booking.occupyingGuests[0].idNumberMasked}
                      </span>
                    )}
                  </div>

                  {booking.guestType === 'DOMESTIC' && (
                    <FaydaVerifyButton
                      targetType="PRE_CHECKIN"
                      bookingId={booking.id}
                      onVerified={handleFaydaPreCheckInVerified}
                      onFocusManual={handleFocusManualKyc}
                      alreadyVerified={Boolean(
                        booking.guest?.kycVerified || booking.occupyingGuests?.[0]?.kycVerified
                      )}
                      verifiedMaskedId={
                        booking.guest?.faydaSubTokenMasked ||
                        booking.occupyingGuests?.[0]?.idNumberMasked
                      }
                    />
                  )}

                  <form
                    onSubmit={handleSavePreCheckInKyc}
                    className={`p-4 bg-primary/50 border space-y-3 transition-colors ${
                      kycHighlight ? 'border-gold/50' : 'border-[#162436]/15'
                    }`}
                  >
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider text-ivory/50 mb-1">
                          Full Name (Matching Official ID) *
                        </label>
                        <input
                          ref={kycNameRef}
                          type="text"
                          required
                          value={kycFullName}
                          onChange={(e) => setKycFullName(e.target.value)}
                          placeholder="Full legal name"
                          className="w-full rounded-xl bg-[#F4F6F9] border border-[#162436]/15 px-3 py-2 text-xs text-ivory focus:outline-none focus:border-[#162436]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider text-ivory/50 mb-1">
                          ID Document Type *
                        </label>
                        <select
                          value={kycIdType}
                          onChange={(e) => setKycIdType(e.target.value as any)}
                          className="w-full rounded-xl bg-[#F4F6F9] border border-[#162436]/15 px-3 py-2 text-xs text-ivory focus:outline-none focus:border-[#162436]"
                        >
                          {booking.guestType === 'DOMESTIC' && (
                            <>
                              <option value="FAYDA_ID">Fayda National ID (FAN / FIN)</option>
                              <option value="KEBELE_ID">Kebele ID</option>
                              <option value="PASSPORT">Ethiopian Passport</option>
                            </>
                          )}
                          {booking.guestType === 'FOREIGN_RESIDENT' && (
                            <>
                              <option value="RESIDENCE_PERMIT">Residence / Diplomatic Permit</option>
                              <option value="PASSPORT">Passport</option>
                            </>
                          )}
                          {booking.guestType === 'INTERNATIONAL_TOURIST' && (
                            <option value="PASSPORT">Passport</option>
                          )}
                        </select>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider text-ivory/50 mb-1">
                          ID / Passport Number *
                        </label>
                        <input
                          type="text"
                          required
                          value={kycIdNumber}
                          onChange={(e) => setKycIdNumber(e.target.value)}
                          placeholder="Encrypted on submit"
                          className="w-full rounded-xl bg-[#F4F6F9] border border-[#162436]/15 px-3 py-2 text-xs font-mono text-ivory focus:outline-none focus:border-[#162436]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider text-ivory/50 mb-1">
                          Phone Number *
                        </label>
                        <input
                          type="tel"
                          required
                          value={kycPhone}
                          onChange={(e) => setKycPhone(e.target.value)}
                          placeholder="+251911000000"
                          className="w-full rounded-xl bg-[#F4F6F9] border border-[#162436]/15 px-3 py-2 text-xs font-mono text-ivory focus:outline-none focus:border-[#162436]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider text-ivory/50 mb-1">
                          Email
                        </label>
                        <input
                          type="email"
                          value={kycEmail}
                          onChange={(e) => setKycEmail(e.target.value)}
                          placeholder="guest@example.com"
                          className="w-full rounded-xl bg-[#F4F6F9] border border-[#162436]/15 px-3 py-2 text-xs text-ivory focus:outline-none focus:border-[#162436]"
                        />
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3 items-end">
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider text-ivory/50 mb-1">
                          ID Expiry Date (Optional)
                        </label>
                        <input
                          type="date"
                          value={kycIdExpiry}
                          onChange={(e) => setKycIdExpiry(e.target.value)}
                          className="w-full rounded-xl bg-[#F4F6F9] border border-[#162436]/15 px-3 py-2 text-xs text-ivory focus:outline-none focus:border-[#162436]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={savingKyc}
                        className="px-4 py-2.5 bg-gold/15 border border-gold/40 text-gold hover:bg-[#162436]/15 text-xs uppercase tracking-wider font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {savingKyc ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                        <span>Save Pre-Check-In ID</span>
                      </button>
                    </div>
                    {kycSavedMsg && <p className="text-[11px] text-emerald-600">{kycSavedMsg}</p>}
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
