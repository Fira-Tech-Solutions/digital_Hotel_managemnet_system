import { useState, useEffect, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Check,
  ChevronRight,
  ChevronLeft,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Building2,
  Globe2,
  Receipt,
  CreditCard,
} from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { Button } from '../components/ui/Button';
import { useHotel } from '../context/HotelContext';
import {
  createPublicBooking,
  quotePublicBooking,
  initializeBookingPayment,
  getBookingPaymentStatus,
  formatBookingMoney,
  BookingPricingQuote,
  BookingGatewayMethod,
  GuestResidencyType,
  PublicBookingConfirmation,
} from '../lib/api';

const steps = ['Stay & Residency', 'Room', 'Primary Booker', 'Review & Pay'];

const RESIDENCY_OPTIONS: {
  id: GuestResidencyType;
  label: string;
  currency: 'ETB' | 'USD';
  desc: string;
}[] = [
  {
    id: 'DOMESTIC',
    label: 'Ethiopian Citizen (Domestic)',
    currency: 'ETB',
    desc: 'Priced & settled in ETB via Chapa, Telebirr, CBE Birr, or local bank transfer.',
  },
  {
    id: 'FOREIGN_RESIDENT',
    label: 'Foreign Resident / Diplomatic ID',
    currency: 'ETB',
    desc: 'Eligible Ethiopian residence permit / diplomatic ID holders settled in ETB.',
  },
  {
    id: 'INTERNATIONAL_TOURIST',
    label: 'International Tourist',
    currency: 'USD',
    desc: 'Non-resident foreign visitors priced & settled in USD per NBE Directive FXD/01/2024.',
  },
];

const GATEWAYS_BY_RESIDENCY: Record<GuestResidencyType, { id: BookingGatewayMethod; label: string }[]> = {
  DOMESTIC: [
    { id: 'CHAPA', label: 'Chapa Online (Telebirr / CBE / Cards)' },
    { id: 'TELEBIRR', label: 'Telebirr Direct' },
    { id: 'CBE_BIRR', label: 'CBE Birr' },
    { id: 'BANK_TRANSFER', label: 'Local Bank Transfer (Settle at Front Desk)' },
  ],
  FOREIGN_RESIDENT: [
    { id: 'CHAPA', label: 'Chapa Online (Local ETB Channels)' },
    { id: 'TELEBIRR', label: 'Telebirr Direct' },
    { id: 'CBE_BIRR', label: 'CBE Birr' },
    { id: 'BANK_TRANSFER', label: 'Local Bank Transfer (Settle at Front Desk)' },
  ],
  INTERNATIONAL_TOURIST: [
    { id: 'CHAPA_USD', label: 'Chapa International (USD)' },
    { id: 'INTERNATIONAL_CARD', label: 'International Visa / Mastercard (USD)' },
    { id: 'WIRE_TRANSFER', label: 'FX Wire Transfer / Front Desk FX Settlement' },
  ],
};

function getDefaultDates() {
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86400000);
  const toIsoDate = (d: Date) => d.toISOString().slice(0, 10);
  return { checkIn: toIsoDate(today), checkOut: toIsoDate(tomorrow) };
}

function getAgeYears(dateStr: string): number {
  const dob = new Date(dateStr);
  if (Number.isNaN(dob.getTime())) return -1;
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < dob.getUTCDate())) {
    age--;
  }
  return age;
}

export default function BookingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { rooms, hotel, loading: roomsLoading, refreshRooms } = useHotel();

  const initialDates = useMemo(() => getDefaultDates(), []);
  const preselectedRoomTypeId = searchParams.get('roomTypeId');
  const callbackTxRef = searchParams.get('tx_ref') || searchParams.get('trx_ref');

  const [step, setStep] = useState(0);
  const [selectedRoom, setSelectedRoom] = useState<string | null>(preselectedRoomTypeId);

  const [guestType, setGuestType] = useState<GuestResidencyType>('DOMESTIC');
  const [isCorporate, setIsCorporate] = useState(false);
  const [withholdingTaxApplicable, setWithholdingTaxApplicable] = useState(false);

  const [formData, setFormData] = useState({
    checkIn: initialDates.checkIn,
    checkOut: initialDates.checkOut,
    adults: '2',
    children: '0',
    firstName: '',
    lastName: '',
    dateOfBirth: '1992-01-01',
    nationality: 'Ethiopian',
    email: '',
    phone: '+251',
    companyName: '',
    companyTin: '',
    vatRegistrationNumber: '',
    authorizationLetterUrl: '',
    paymentGatewayMethod: 'CHAPA' as BookingGatewayMethod,
    notes: '',
  });

  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [quote, setQuote] = useState<BookingPricingQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [payingOnline, setPayingOnline] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<PublicBookingConfirmation | null>(null);
  const [paymentReceiptMsg, setPaymentReceiptMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedRoom && rooms.length > 0) {
      setSelectedRoom(preselectedRoomTypeId || rooms[0].id);
    }
  }, [rooms, selectedRoom, preselectedRoomTypeId]);

  // Keep payment method aligned with NBE residency routing
  useEffect(() => {
    const allowed = GATEWAYS_BY_RESIDENCY[guestType];
    if (!allowed.some((g) => g.id === formData.paymentGatewayMethod)) {
      setFormData((prev) => ({ ...prev, paymentGatewayMethod: allowed[0].id }));
    }
    if (guestType === 'INTERNATIONAL_TOURIST' && formData.nationality === 'Ethiopian') {
      setFormData((prev) => ({ ...prev, nationality: '' }));
    } else if (guestType === 'DOMESTIC' && !formData.nationality) {
      setFormData((prev) => ({ ...prev, nationality: 'Ethiopian' }));
    }
  }, [guestType, formData.paymentGatewayMethod, formData.nationality]);

  // Verify Chapa payment return callback (?tx_ref=...)
  useEffect(() => {
    if (!callbackTxRef) return;
    let active = true;
    getBookingPaymentStatus(callbackTxRef)
      .then((res) => {
        if (!active) return;
        if (res.success && res.data.order) {
          setConfirmation(res.data.order);
          if (res.data.status === 'PAID') {
            setPaymentReceiptMsg(
              `Payment verified (${res.data.chapaReference || res.data.txRef}) • Fiscal Receipt ${
                res.data.order.fsNumber || 'Issued'
              }`
            );
          } else if (res.data.status === 'FAILED') {
            setSubmitError('Online payment was cancelled or failed. You may retry below.');
          } else {
            setPaymentReceiptMsg('Payment verification is still processing...');
          }
          setSearchParams({});
        }
      })
      .catch((err: any) => {
        if (active) setSubmitError(err?.message || 'Unable to verify payment status');
      });
    return () => {
      active = false;
    };
  }, [callbackTxRef, setSearchParams]);

  const selectedRoomData = rooms.find((r) => r.id === selectedRoom) || null;
  const fxUsdRate = Number(hotel?.fxUsdRate || 125) || 125;

  const nights = useMemo(() => {
    if (!formData.checkIn || !formData.checkOut) return 1;
    const diff =
      new Date(`${formData.checkOut}T11:00:00Z`).getTime() -
      new Date(`${formData.checkIn}T14:00:00Z`).getTime();
    return Math.max(1, Math.round(diff / 86400000));
  }, [formData.checkIn, formData.checkOut]);

  // Fetch authoritative server-side fiscal + NBE FX quote whenever inputs change
  useEffect(() => {
    if (!selectedRoomData || !formData.checkIn || !formData.checkOut) return;
    if (new Date(formData.checkOut) <= new Date(formData.checkIn)) return;

    let cancelled = false;
    setQuoteLoading(true);
    quotePublicBooking({
      roomTypeId: selectedRoomData.id,
      checkInDate: `${formData.checkIn}T14:00:00.000Z`,
      checkOutDate: `${formData.checkOut}T11:00:00.000Z`,
      guestType,
      isCorporate,
      withholdingTaxApplicable: isCorporate && withholdingTaxApplicable,
    })
      .then((res) => {
        if (!cancelled && res.success) {
          setQuote(res.data);
        }
      })
      .catch(() => {
        // fallback computed client-side preview silently
      })
      .finally(() => {
        if (!cancelled) setQuoteLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedRoomData, formData.checkIn, formData.checkOut, guestType, isCorporate, withholdingTaxApplicable]);

  const getRoomDisplayNightly = (room: typeof selectedRoomData) => {
    if (!room) return 0;
    if (guestType === 'INTERNATIONAL_TOURIST') {
      return room.usdBasePrice && Number(room.usdBasePrice) > 0
        ? Number(room.usdBasePrice)
        : Math.round((Number(room.basePrice) / fxUsdRate) * 100) / 100;
    }
    return Number(room.basePrice);
  };

  const activeCurrency: 'ETB' | 'USD' = guestType === 'INTERNATIONAL_TOURIST' ? 'USD' : 'ETB';
  const hotelName = hotel?.name || 'Adama Hotel';
  const hotelPhone = hotel?.contactPhone || '+251-22-111-0000';
  const cancellationText =
    quote?.cancellationPolicySnapshot ||
    hotel?.defaultCancellationPolicy ||
    'Free cancellation up to 48 hours before check-in. Late cancellations incur 1 night + 10% service charge + 15% VAT.';

  const updateForm = (field: string, value: string) => {
    setSubmitError(null);
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const canAdvanceFromStep = () => {
    setSubmitError(null);
    if (step === 0) {
      if (!formData.checkIn || !formData.checkOut) {
        setSubmitError('Please select both check-in and check-out dates.');
        return false;
      }
      if (new Date(formData.checkOut) <= new Date(formData.checkIn)) {
        setSubmitError('Check-out date must be after check-in date.');
        return false;
      }
      if (isCorporate) {
        if (!formData.companyName.trim() || formData.companyName.trim().length < 2) {
          setSubmitError('Company name is required for Corporate / B2B bookings.');
          return false;
        }
        if (!/^\d{10}$/.test(formData.companyTin.trim())) {
          setSubmitError('Corporate bookings require a valid 10-digit Ethiopian TIN.');
          return false;
        }
        if (withholdingTaxApplicable && !formData.authorizationLetterUrl.trim()) {
          setSubmitError('2% corporate withholding tax requires an authorization letter URL or reference.');
          return false;
        }
      }
    }
    if (step === 1 && !selectedRoomData) {
      setSubmitError('Please select a room or suite.');
      return false;
    }
    if (step === 2) {
      if (!formData.firstName.trim() || !formData.lastName.trim()) {
        setSubmitError('Please enter the primary booker first and last name matching official ID.');
        return false;
      }
      if (getAgeYears(formData.dateOfBirth) < 18) {
        setSubmitError('Primary booker must be at least 18 years old.');
        return false;
      }
      if (!formData.nationality.trim()) {
        setSubmitError('Please enter primary booker nationality.');
        return false;
      }
      if (!formData.email.trim() || !formData.email.includes('@')) {
        setSubmitError('Please enter a valid email address.');
        return false;
      }
      const cleanPhone = formData.phone.replace(/[\s-]/g, '');
      if (!/^\+[1-9]\d{6,14}$/.test(cleanPhone)) {
        setSubmitError('Phone number must include country code (e.g. +251911000000).');
        return false;
      }
      if (!privacyAccepted || !termsAccepted) {
        setSubmitError(
          'Explicit acceptance of the Data Protection Notice (Proclamation No. 1321/2024) and Cancellation Policy is required.'
        );
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (canAdvanceFromStep()) {
      setStep((s) => Math.min(steps.length - 1, s + 1));
    }
  };

  const handleConfirmBooking = async () => {
    if (!selectedRoomData) {
      setSubmitError('Please choose a room before confirming.');
      return;
    }
    if (!privacyAccepted || !termsAccepted) {
      setSubmitError('Privacy Policy and Booking Terms acceptance is required.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await createPublicBooking({
        roomTypeId: selectedRoomData.id,
        checkInDate: `${formData.checkIn}T14:00:00.000Z`,
        checkOutDate: `${formData.checkOut}T11:00:00.000Z`,
        adults: Number(formData.adults) || 1,
        children: Number(formData.children) || 0,
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        fullName: `${formData.firstName.trim()} ${formData.lastName.trim()}`,
        dateOfBirth: formData.dateOfBirth,
        nationality: formData.nationality.trim(),
        email: formData.email.trim(),
        phone: formData.phone.replace(/[\s-]/g, ''),
        guestType,
        isCorporate,
        companyName: isCorporate ? formData.companyName.trim() : undefined,
        companyTin: isCorporate ? formData.companyTin.trim() : undefined,
        vatRegistrationNumber: isCorporate ? formData.vatRegistrationNumber.trim() || undefined : undefined,
        withholdingTaxApplicable: isCorporate && withholdingTaxApplicable,
        authorizationLetterUrl:
          isCorporate && withholdingTaxApplicable ? formData.authorizationLetterUrl.trim() : undefined,
        paymentGatewayMethod: formData.paymentGatewayMethod,
        privacyPolicyAccepted: true,
        termsAccepted: true,
        specialRequests: formData.notes.trim() || undefined,
      });
      if (res.success && res.data) {
        setConfirmation(res.data);
        await refreshRooms();
      }
    } catch (err: any) {
      setSubmitError(err?.message || 'Unable to complete booking. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayWithChapa = async () => {
    if (!confirmation) return;
    setPayingOnline(true);
    setSubmitError(null);
    try {
      const init = await initializeBookingPayment({
        orderId: confirmation.id,
        customerEmail: confirmation.guest.email || formData.email,
        customerName:
          confirmation.guest.fullName ||
          `${confirmation.guest.firstName} ${confirmation.guest.lastName}`,
      });
      if (init.success && init.data?.checkoutUrl) {
        window.location.href = init.data.checkoutUrl;
      }
    } catch (err: any) {
      setSubmitError(err?.message || 'Failed to launch Chapa checkout');
    } finally {
      setPayingOnline(false);
    }
  };

  if (confirmation) {
    const cur = confirmation.currency || 'ETB';
    return (
      <div>
        <PageHero
          eyebrow="Reservation Registered"
          title="Booking & Fiscal Summary"
          subtitle={`Your reservation has been registered directly with ${hotelName} Front Desk in compliance with NBE & Ministry of Revenues standards.`}
        />
        <section className="py-16 sm:py-24 px-6">
          <div className="max-w-2xl mx-auto bg-surface border border-gold/30 p-8 sm:p-10 space-y-6">
            <div className="flex items-center gap-3 text-emerald-400">
              <CheckCircle2 className="w-7 h-7 shrink-0" />
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-gold font-semibold">
                  Confirmation Code
                </p>
                <p className="font-mono text-2xl font-bold text-ivory">
                  {confirmation.confirmationCode}
                </p>
              </div>
            </div>

            {paymentReceiptMsg && (
              <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
                {paymentReceiptMsg}
              </div>
            )}

            {submitError && (
              <div className="p-3.5 bg-red-950/60 border border-red-500/40 text-red-200 text-xs">
                {submitError}
              </div>
            )}

            <div className="divide-y divide-white/5 text-sm">
              <div className="flex justify-between py-3">
                <span className="text-ivory/40">Primary Booker</span>
                <span className="text-ivory font-medium">
                  {confirmation.guest.fullName ||
                    `${confirmation.guest.firstName} ${confirmation.guest.lastName}`}
                </span>
              </div>
              <div className="flex justify-between py-3">
                <span className="text-ivory/40">Residency &amp; FX Policy</span>
                <span className="text-ivory font-mono text-xs">
                  {confirmation.guestType.replace(/_/g, ' ')} • {cur}
                </span>
              </div>
              <div className="flex justify-between py-3">
                <span className="text-ivory/40">Accommodation</span>
                <span className="text-ivory font-medium">
                  {confirmation.roomType.name}
                  {confirmation.room?.number ? ` (Room ${confirmation.room.number})` : ''}
                </span>
              </div>
              <div className="flex justify-between py-3">
                <span className="text-ivory/40">Stay Dates</span>
                <span className="text-ivory">
                  {new Date(confirmation.checkInDate).toLocaleDateString()} –{' '}
                  {new Date(confirmation.checkOutDate).toLocaleDateString()} ({confirmation.nights}{' '}
                  night{confirmation.nights > 1 ? 's' : ''})
                </span>
              </div>
              {confirmation.isCorporate && (
                <div className="flex justify-between py-3">
                  <span className="text-ivory/40">Corporate / TIN</span>
                  <span className="text-ivory text-right">
                    {confirmation.companyName} (TIN {confirmation.companyTin})
                  </span>
                </div>
              )}
              <div className="flex justify-between py-3">
                <span className="text-ivory/40">Base Room Rate</span>
                <span className="text-ivory font-mono">
                  {formatBookingMoney(confirmation.baseRoomRate, cur)}
                </span>
              </div>
              <div className="flex justify-between py-3">
                <span className="text-ivory/40">Service Charge (10%)</span>
                <span className="text-ivory font-mono">
                  {formatBookingMoney(confirmation.serviceCharge, cur)}
                </span>
              </div>
              <div className="flex justify-between py-3">
                <span className="text-ivory/40">VAT (15% on Room + Service)</span>
                <span className="text-ivory font-mono">
                  {formatBookingMoney(confirmation.vatAmount, cur)}
                </span>
              </div>
              {confirmation.withholdingTaxAmount > 0 && (
                <div className="flex justify-between py-3">
                  <span className="text-ivory/40">Corporate Withholding (2%)</span>
                  <span className="text-amber-300 font-mono">
                    -{formatBookingMoney(confirmation.withholdingTaxAmount, cur)}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-3">
                <span className="text-ivory/60 font-medium">Net Payable ({cur})</span>
                <span className="text-gold font-display text-2xl font-semibold">
                  {formatBookingMoney(confirmation.netPayableAmount || confirmation.totalPayable, cur)}
                </span>
              </div>
              <div className="flex justify-between py-3">
                <span className="text-ivory/40">Payment Status</span>
                <span className="text-gold font-semibold uppercase tracking-wider text-xs">
                  {confirmation.paymentStatus}
                  {confirmation.fsNumber ? ` • FS #${confirmation.fsNumber}` : ''}
                </span>
              </div>
            </div>

            {confirmation.cancellationPolicySnapshot && (
              <div className="p-3.5 bg-primary/60 border border-white/10 text-[11px] text-ivory/50 leading-relaxed">
                <strong className="text-ivory/80 block mb-1 uppercase tracking-wider">
                  Snapshotted Cancellation Policy
                </strong>
                {confirmation.cancellationPolicySnapshot}
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-4">
              {confirmation.paymentStatus !== 'COMPLETED' && (
                <button
                  type="button"
                  onClick={handlePayWithChapa}
                  disabled={payingOnline}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-gold text-primary font-semibold text-xs uppercase tracking-[0.15em] hover:bg-gold-light cursor-pointer"
                >
                  {payingOnline ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
                  <span>Pay Now via Chapa ({cur})</span>
                </button>
              )}
              <Link
                to="/rooms"
                className="px-6 py-3 border border-white/15 text-ivory/70 hover:text-ivory text-xs uppercase tracking-[0.15em]"
              >
                Explore Rooms
              </Link>
              <Link
                to="/"
                className="px-6 py-3 border border-gold/40 text-gold text-xs uppercase tracking-[0.15em] hover:bg-gold/10"
              >
                Return Home
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div>
      <PageHero
        eyebrow="Reservations"
        title="Book Your Stay"
        subtitle={`Begin your journey at ${hotelName}. Dual-currency NBE FX & Ministry of Revenues compliant booking.`}
      />

      <section className="py-16 sm:py-24 px-6">
        <div className="max-w-4xl mx-auto">
          {/* Progress */}
          <div className="flex items-center justify-center gap-2 sm:gap-4 mb-12">
            {steps.map((s, i) => (
              <div key={s} className="flex items-center gap-2 sm:gap-4">
                <div className={`flex items-center gap-2 ${i <= step ? 'text-gold' : 'text-ivory/20'}`}>
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium border ${
                      i < step
                        ? 'bg-gold text-primary border-gold'
                        : i === step
                          ? 'border-gold text-gold'
                          : 'border-white/10 text-ivory/20'
                    }`}
                  >
                    {i < step ? <Check className="w-3 h-3" /> : i + 1}
                  </div>
                  <span className="text-xs font-medium tracking-wider uppercase hidden sm:block">
                    {s}
                  </span>
                </div>
                {i < steps.length - 1 && (
                  <div className={`w-6 sm:w-12 h-[1px] ${i < step ? 'bg-gold' : 'bg-white/10'}`} />
                )}
              </div>
            ))}
          </div>

          {submitError && (
            <div className="mb-6 p-4 bg-red-950/60 border border-red-500/40 text-red-200 text-xs flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Step content */}
          <div className="bg-surface border border-white/5 p-6 sm:p-10">
            {step === 0 && (
              <div className="space-y-6">
                <h3 className="font-display text-xl text-ivory font-semibold">
                  Dates, Residency Classification &amp; Billing Type
                </h3>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                      Check-in Date
                    </label>
                    <input
                      type="date"
                      value={formData.checkIn}
                      min={initialDates.checkIn}
                      onChange={(e) => updateForm('checkIn', e.target.value)}
                      className="w-full bg-primary border border-white/10 px-4 py-3 text-sm text-ivory focus:outline-none focus:border-gold/50 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                      Check-out Date
                    </label>
                    <input
                      type="date"
                      value={formData.checkOut}
                      min={formData.checkIn || initialDates.checkIn}
                      onChange={(e) => updateForm('checkOut', e.target.value)}
                      className="w-full bg-primary border border-white/10 px-4 py-3 text-sm text-ivory focus:outline-none focus:border-gold/50 transition-colors"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                      Adults (18+ Primary Booker Required)
                    </label>
                    <select
                      value={formData.adults}
                      onChange={(e) => updateForm('adults', e.target.value)}
                      className="w-full bg-primary border border-white/10 px-4 py-3 text-sm text-ivory focus:outline-none focus:border-gold/50 transition-colors"
                    >
                      {[1, 2, 3, 4].map((n) => (
                        <option key={n} value={n}>
                          {n} Adult{n > 1 ? 's' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                      Children
                    </label>
                    <select
                      value={formData.children}
                      onChange={(e) => updateForm('children', e.target.value)}
                      className="w-full bg-primary border border-white/10 px-4 py-3 text-sm text-ivory focus:outline-none focus:border-gold/50 transition-colors"
                    >
                      {[0, 1, 2, 3].map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? 'Child' : 'Children'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Guest Residency Classification (NBE Directive FXD/01/2024) */}
                <div>
                  <label className="flex items-center gap-1.5 text-[10px] text-gold tracking-wider uppercase mb-3 font-semibold">
                    <Globe2 className="w-3.5 h-3.5" />
                    Guest Classification (NBE Directive FXD/01/2024 Currency Routing)
                  </label>
                  <div className="grid sm:grid-cols-3 gap-3">
                    {RESIDENCY_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setGuestType(opt.id)}
                        className={`p-3.5 border text-left transition-all cursor-pointer ${
                          guestType === opt.id
                            ? 'border-gold bg-gold/10'
                            : 'border-white/10 bg-primary hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-semibold text-ivory">{opt.label}</span>
                          <span className="px-1.5 py-0.5 text-[10px] font-mono bg-gold/15 text-gold">
                            {opt.currency}
                          </span>
                        </div>
                        <p className="text-[11px] text-ivory/45 leading-relaxed">{opt.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Corporate / B2B Status */}
                <div className="pt-2 border-t border-white/10">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isCorporate}
                      onChange={(e) => setIsCorporate(e.target.checked)}
                      className="w-4 h-4 accent-[#c9a24b]"
                    />
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-ivory">
                      <Building2 className="w-4 h-4 text-gold" />
                      Corporate / B2B Invoicing (Ethiopian TIN &amp; VAT Invoice)
                    </span>
                  </label>

                  {isCorporate && (
                    <div className="mt-4 p-4 bg-primary/70 border border-gold/20 space-y-4">
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[10px] text-ivory/50 uppercase tracking-wider mb-1.5">
                            Organization / Company Name *
                          </label>
                          <input
                            type="text"
                            value={formData.companyName}
                            onChange={(e) => updateForm('companyName', e.target.value)}
                            placeholder="Ethio Telecom / NGO Name"
                            className="w-full bg-surface border border-white/10 px-3 py-2.5 text-sm text-ivory focus:outline-none focus:border-gold/50"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-ivory/50 uppercase tracking-wider mb-1.5">
                            10-Digit Ethiopian TIN *
                          </label>
                          <input
                            type="text"
                            maxLength={10}
                            value={formData.companyTin}
                            onChange={(e) => updateForm('companyTin', e.target.value.replace(/\D/g, ''))}
                            placeholder="0012345678"
                            className="w-full bg-surface border border-white/10 px-3 py-2.5 text-sm text-ivory font-mono focus:outline-none focus:border-gold/50"
                          />
                        </div>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[10px] text-ivory/50 uppercase tracking-wider mb-1.5">
                            VAT Registration Number
                          </label>
                          <input
                            type="text"
                            value={formData.vatRegistrationNumber}
                            onChange={(e) => updateForm('vatRegistrationNumber', e.target.value)}
                            placeholder="VAT-REG-..."
                            className="w-full bg-surface border border-white/10 px-3 py-2.5 text-sm text-ivory focus:outline-none focus:border-gold/50"
                          />
                        </div>
                        <div className="flex items-end pb-2">
                          <label className="flex items-center gap-2.5 cursor-pointer text-xs text-ivory/80">
                            <input
                              type="checkbox"
                              checked={withholdingTaxApplicable}
                              onChange={(e) => setWithholdingTaxApplicable(e.target.checked)}
                              className="w-4 h-4 accent-[#c9a24b]"
                            />
                            <span>Apply 2% Withholding Tax Deduction</span>
                          </label>
                        </div>
                      </div>
                      {withholdingTaxApplicable && (
                        <div>
                          <label className="block text-[10px] text-ivory/50 uppercase tracking-wider mb-1.5">
                            Authorization Letter URL / Reference *
                          </label>
                          <input
                            type="url"
                            value={formData.authorizationLetterUrl}
                            onChange={(e) => updateForm('authorizationLetterUrl', e.target.value)}
                            placeholder="https://company.et/docs/booking-auth.pdf"
                            className="w-full bg-surface border border-white/10 px-3 py-2.5 text-sm text-ivory focus:outline-none focus:border-gold/50"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {step === 1 && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
                  <h3 className="font-display text-xl text-ivory font-semibold">
                    Choose Your Room ({activeCurrency})
                  </h3>
                  <span className="text-[11px] font-mono text-gold">
                    NBE FX Routing: {activeCurrency}
                  </span>
                </div>
                {roomsLoading && rooms.length === 0 ? (
                  <div className="flex items-center justify-center py-10 text-ivory/50 gap-2 text-xs">
                    <Loader2 className="w-4 h-4 animate-spin text-gold" />
                    <span>Loading live rooms...</span>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {rooms.map((room) => (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => {
                          setSelectedRoom(room.id);
                          setSubmitError(null);
                        }}
                        className={`w-full flex items-center gap-4 sm:gap-6 p-4 border text-left transition-all duration-300 cursor-pointer ${
                          selectedRoom === room.id
                            ? 'border-gold bg-gold/5'
                            : 'border-white/5 bg-primary hover:border-white/20'
                        }`}
                      >
                        <img
                          src={
                            room.images?.[0] ||
                            'https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=800&q=80'
                          }
                          alt={room.name}
                          className="w-20 h-16 object-cover shrink-0"
                          loading="lazy"
                        />
                        <div className="flex-1 min-w-0">
                          <h4 className="text-ivory text-sm font-medium">{room.name}</h4>
                          <p className="text-ivory/40 text-xs mt-0.5">
                            {room.bedType || 'King'} · {room.sizeSqm ? `${room.sizeSqm}m² · ` : ''}
                            Up to {room.maxCapacity} guests ·{' '}
                            <span className="text-emerald-400">
                              {room.availableRoomsCount} available
                            </span>
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-gold font-display text-lg">
                            {formatBookingMoney(getRoomDisplayNightly(room), activeCurrency)}
                          </p>
                          <p className="text-ivory/30 text-xs">/night (excl. SC &amp; VAT)</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <h3 className="font-display text-xl text-ivory font-semibold">
                    Primary Booker Details (Must be 18+)
                  </h3>
                  <p className="text-xs text-ivory/45 mt-1">
                    Occupying guest IDs/passports and travel log registration cards will be completed upon check-in at Front Desk.
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                      First Name (matching ID) *
                    </label>
                    <input
                      type="text"
                      value={formData.firstName}
                      onChange={(e) => updateForm('firstName', e.target.value)}
                      className="w-full bg-primary border border-white/10 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-gold/50 transition-colors"
                      placeholder="First name"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                      Last Name (matching ID) *
                    </label>
                    <input
                      type="text"
                      value={formData.lastName}
                      onChange={(e) => updateForm('lastName', e.target.value)}
                      className="w-full bg-primary border border-white/10 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-gold/50 transition-colors"
                      placeholder="Last name"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                      Date of Birth (Age &ge; 18 Verified) *
                    </label>
                    <input
                      type="date"
                      value={formData.dateOfBirth}
                      onChange={(e) => updateForm('dateOfBirth', e.target.value)}
                      className="w-full bg-primary border border-white/10 px-4 py-3 text-sm text-ivory focus:outline-none focus:border-gold/50 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                      Nationality *
                    </label>
                    <input
                      type="text"
                      value={formData.nationality}
                      onChange={(e) => updateForm('nationality', e.target.value)}
                      placeholder="e.g. Ethiopian, British, American"
                      className="w-full bg-primary border border-white/10 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-gold/50 transition-colors"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                      Email *
                    </label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => updateForm('email', e.target.value)}
                      className="w-full bg-primary border border-white/10 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-gold/50 transition-colors"
                      placeholder="guest@example.com"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                      Phone (with country code) *
                    </label>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => updateForm('phone', e.target.value)}
                      className="w-full bg-primary border border-white/10 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-gold/50 transition-colors"
                      placeholder="+251911000000"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                    Preferred Payment Channel ({activeCurrency})
                  </label>
                  <select
                    value={formData.paymentGatewayMethod}
                    onChange={(e) => updateForm('paymentGatewayMethod', e.target.value)}
                    className="w-full bg-primary border border-white/10 px-4 py-3 text-sm text-ivory focus:outline-none focus:border-gold/50 transition-colors"
                  >
                    {GATEWAYS_BY_RESIDENCY[guestType].map((gw) => (
                      <option key={gw.id} value={gw.id}>
                        {gw.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                    Special Requests
                  </label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => updateForm('notes', e.target.value)}
                    rows={2}
                    className="w-full bg-primary border border-white/10 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-gold/50 transition-colors resize-none"
                    placeholder="Airport pickup, high floor, dietary preferences..."
                  />
                </div>

                {/* Data Protection Proclamation No. 1321/2024 Consent */}
                <div className="p-4 bg-primary/70 border border-white/10 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-gold uppercase tracking-wider">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Data Protection &amp; Policy Consent (Proclamation No. 1321/2024)</span>
                  </div>
                  <p className="text-[11px] text-ivory/50 leading-relaxed">
                    <strong>Cancellation Policy Snapshot:</strong> {cancellationText}
                  </p>
                  <label className="flex items-start gap-2.5 text-xs text-ivory/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={privacyAccepted}
                      onChange={(e) => setPrivacyAccepted(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#c9a24b]"
                    />
                    <span>
                      I explicitly consent to the collection and encrypted storage of my booking and check-in KYC records in accordance with Ethiopia&apos;s Personal Data Protection Proclamation No. 1321/2024.
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5 text-xs text-ivory/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(e) => setTermsAccepted(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#c9a24b]"
                    />
                    <span>
                      I accept the hotel reservation terms and the cancellation policy snapshot displayed above.
                    </span>
                  </label>
                </div>
              </div>
            )}

            {step === 3 && (
              <div>
                <h3 className="font-display text-xl text-ivory font-semibold mb-6 flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-gold" />
                  <span>Ethiopian Fiscal Breakdown &amp; Review</span>
                </h3>

                {quoteLoading && !quote ? (
                  <div className="flex items-center justify-center py-8 gap-2 text-xs text-ivory/50">
                    <Loader2 className="w-4 h-4 animate-spin text-gold" />
                    <span>Calculating authoritative tax &amp; FX quote...</span>
                  </div>
                ) : (
                  <div className="space-y-3 mb-6 text-sm">
                    <div className="flex justify-between py-2.5 border-b border-white/5">
                      <span className="text-ivory/40">Stay Dates</span>
                      <span className="text-ivory">
                        {formData.checkIn} → {formData.checkOut} ({quote?.nights || nights} night
                        {(quote?.nights || nights) > 1 ? 's' : ''})
                      </span>
                    </div>
                    <div className="flex justify-between py-2.5 border-b border-white/5">
                      <span className="text-ivory/40">Room &amp; Classification</span>
                      <span className="text-ivory">
                        {selectedRoomData?.name} · {guestType.replace(/_/g, ' ')} ({quote?.currency || activeCurrency})
                      </span>
                    </div>
                    <div className="flex justify-between py-2.5 border-b border-white/5">
                      <span className="text-ivory/40">Primary Booker</span>
                      <span className="text-ivory">
                        {formData.firstName} {formData.lastName} ({formData.phone})
                      </span>
                    </div>
                    {isCorporate && (
                      <div className="flex justify-between py-2.5 border-b border-white/5">
                        <span className="text-ivory/40">Corporate / TIN</span>
                        <span className="text-ivory">
                          {formData.companyName} · TIN {formData.companyTin}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between py-2.5 border-b border-white/5">
                      <span className="text-ivory/40">
                        Base Room Rate ({formatBookingMoney(quote?.nightlyRate ?? getRoomDisplayNightly(selectedRoomData), quote?.currency || activeCurrency)} × {quote?.nights || nights})
                      </span>
                      <span className="text-ivory font-mono">
                        {formatBookingMoney(quote?.baseRoomRate ?? getRoomDisplayNightly(selectedRoomData) * nights, quote?.currency || activeCurrency)}
                      </span>
                    </div>
                    <div className="flex justify-between py-2.5 border-b border-white/5">
                      <span className="text-ivory/40">Service Charge (10%)</span>
                      <span className="text-ivory font-mono">
                        {formatBookingMoney(quote?.serviceCharge ?? 0, quote?.currency || activeCurrency)}
                      </span>
                    </div>
                    <div className="flex justify-between py-2.5 border-b border-white/5">
                      <span className="text-ivory/40">
                        VAT ({quote?.isVatRegistered ? '15% on Room + Service Charge' : 'Exempt / Non-VAT'})
                      </span>
                      <span className="text-ivory font-mono">
                        {formatBookingMoney(quote?.vatAmount ?? 0, quote?.currency || activeCurrency)}
                      </span>
                    </div>
                    <div className="flex justify-between py-2.5 border-b border-white/5">
                      <span className="text-ivory/60">Gross Fiscal Invoice Total</span>
                      <span className="text-ivory font-mono font-semibold">
                        {formatBookingMoney(quote?.totalPayable ?? 0, quote?.currency || activeCurrency)}
                      </span>
                    </div>
                    {quote && quote.withholdingTaxAmount > 0 && (
                      <div className="flex justify-between py-2.5 border-b border-white/5">
                        <span className="text-amber-300">Corporate Withholding Tax (2%)</span>
                        <span className="text-amber-300 font-mono">
                          -{formatBookingMoney(quote.withholdingTaxAmount, quote.currency)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between pt-3 items-baseline">
                      <span className="text-ivory font-medium">Net Payable Total</span>
                      <span className="text-gold font-display text-2xl font-semibold">
                        {formatBookingMoney(quote?.netPayableAmount ?? quote?.totalPayable ?? 0, quote?.currency || activeCurrency)}
                      </span>
                    </div>
                  </div>
                )}

                {quote?.nbeDirective && (
                  <p className="text-[11px] text-ivory/40 font-mono border-t border-white/5 pt-3">
                    {quote.nbeDirective}
                  </p>
                )}
              </div>
            )}

            {/* Navigation */}
            <div className="flex justify-between mt-8 pt-6 border-t border-white/5">
              {step > 0 ? (
                <Button variant="ghost" onClick={() => setStep(step - 1)}>
                  <ChevronLeft className="w-4 h-4 mr-1" /> Back
                </Button>
              ) : (
                <div />
              )}
              {step < steps.length - 1 ? (
                <Button variant="primary" onClick={handleNext}>
                  Continue <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              ) : (
                <Button variant="primary" onClick={handleConfirmBooking} disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      Confirming Reservation...
                    </>
                  ) : (
                    'Confirm & Generate Fiscal Booking'
                  )}
                </Button>
              )}
            </div>
          </div>

          <p className="text-center text-ivory/25 text-xs mt-8">
            For immediate assistance, call{' '}
            <a href={`tel:${hotelPhone}`} className="text-gold hover:text-gold-light transition-colors">
              {hotelPhone}
            </a>
          </p>
        </div>
      </section>
    </div>
  );
}
