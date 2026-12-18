import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  Check,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Building2,
  Globe2,
  Receipt,
  CreditCard,
  Search,
  RotateCcw,
  Eye,
  Minus,
  Plus,
  DoorOpen,
} from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { Button } from '../components/ui/Button';
import { FaydaVerifyButton } from '../components/FaydaVerifyButton';
import { RoomDetailModal } from '../components/RoomDetailModal';
import { useHotel } from '../context/HotelContext';
import {
  getPublicRooms,
  initiatePublicBooking,
  quotePublicBooking,
  initializeBookingPayment,
  getBookingPaymentStatus,
  formatBookingMoney,
  BookingPricingQuote,
  BookingGatewayMethod,
  GuestResidencyType,
  PublicBookingConfirmation,
  PublicRoomType,
  FaydaVerifiedProfile,
} from '../lib/api';
import {
  loadBookingDraft,
  saveBookingDraft,
  clearBookingDraft,
  createEmptyBookingDraft,
  getDefaultDraftDates,
} from '../store/bookingDraftStore';

const FALLBACK_BOOKING_HERO_IMG =
  'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=1200&q=80';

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
  const navigate = useNavigate();
  const { rooms, hotel, loading: roomsLoading, refreshRooms } = useHotel();

  const initialDates = useMemo(() => getDefaultDraftDates(), []);
  const preselectedRoomTypeId = searchParams.get('roomTypeId');
  const queryCheckIn = searchParams.get('checkIn');
  const queryCheckOut = searchParams.get('checkOut');
  const queryAdults = searchParams.get('adults');
  const queryGuestType = searchParams.get('guestType') as GuestResidencyType | null;
  const queryStep = searchParams.get('step');
  const callbackTxRef = searchParams.get('tx_ref') || searchParams.get('trx_ref');

  const initialDraftBundle = useMemo(
    () => loadBookingDraft(preselectedRoomTypeId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const restored = initialDraftBundle.draft;

  const [draftRestoredNotice, setDraftRestoredNotice] = useState(initialDraftBundle.wasRestored);
  const [step, setStep] = useState(
    queryStep === 'review' ? 3 : queryCheckIn && queryCheckOut ? 1 : restored.currentCheckoutStep || 0
  );
  const [selectedRoom, setSelectedRoom] = useState<string | null>(
    preselectedRoomTypeId || restored.selectedRoomTypeId
  );
  const [roomCount, setRoomCount] = useState<number>(
    Math.max(1, restored.roomCount || 1)
  );
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>(
    Array.isArray(restored.selectedRoomIds) ? restored.selectedRoomIds : []
  );
  const [datedRooms, setDatedRooms] = useState<PublicRoomType[] | null>(null);
  const [datedRoomsLoading, setDatedRoomsLoading] = useState(false);

  const validQueryGuestType =
    queryGuestType && ['DOMESTIC', 'FOREIGN_RESIDENT', 'INTERNATIONAL_TOURIST'].includes(queryGuestType)
      ? queryGuestType
      : null;

  const [guestType, setGuestType] = useState<GuestResidencyType>(
    validQueryGuestType || restored.guestType
  );
  const [isCorporate, setIsCorporate] = useState(restored.corporateDetails.isCorporate);
  const [withholdingTaxApplicable, setWithholdingTaxApplicable] = useState(
    restored.corporateDetails.withholdingTaxApplicable
  );

  const [formData, setFormData] = useState({
    checkIn: queryCheckIn || restored.checkInDate || initialDates.checkIn,
    checkOut: queryCheckOut || restored.checkOutDate || initialDates.checkOut,
    adults: queryAdults || String(restored.adults || 2),
    children: String(restored.children || 0),
    firstName: restored.primaryBooker.firstName,
    lastName: restored.primaryBooker.lastName,
    dateOfBirth: restored.primaryBooker.dateOfBirth || '1992-01-01',
    nationality: restored.primaryBooker.nationality || 'Ethiopian',
    email: restored.primaryBooker.email,
    phone: restored.primaryBooker.phoneNumber || '+251',
    companyName: restored.corporateDetails.companyName,
    companyTin: restored.corporateDetails.companyTin,
    vatRegistrationNumber: restored.corporateDetails.vatRegistrationNumber,
    authorizationLetterUrl: restored.corporateDetails.authorizationLetterUrl,
    paymentGatewayMethod: restored.primaryBooker.paymentGatewayMethod || ('CHAPA' as BookingGatewayMethod),
    notes: restored.primaryBooker.specialRequests,
  });

  const [privacyAccepted, setPrivacyAccepted] = useState(restored.consentAccepted.privacyAccepted);
  const [termsAccepted, setTermsAccepted] = useState(restored.consentAccepted.termsAccepted);

  // Sensitive manual ID & VeriFayda session stay strictly in React memory (never persisted to localStorage)
  const [manualIdType, setManualIdType] = useState<'FAYDA_ID' | 'KEBELE_ID'>('FAYDA_ID');
  const [manualIdNumber, setManualIdNumber] = useState('');
  const [faydaSessionId, setFaydaSessionId] = useState<string | null>(null);
  const [faydaVerifiedMask, setFaydaVerifiedMask] = useState<string | null>(null);
  const [manualFocusHighlight, setManualFocusHighlight] = useState(false);

  const manualSectionRef = useRef<HTMLDivElement | null>(null);
  const firstNameInputRef = useRef<HTMLInputElement | null>(null);

  const [quote, setQuote] = useState<BookingPricingQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [payingOnline, setPayingOnline] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<PublicBookingConfirmation | null>(null);
  const [paymentReceiptMsg, setPaymentReceiptMsg] = useState<string | null>(null);
  const [detailRoom, setDetailRoom] = useState<PublicRoomType | null>(null);

  // Auto-persist booking draft across reloads for 24h (never storing sensitive card/government ID fields)
  useEffect(() => {
    if (confirmation && (confirmation.status === 'CONFIRMED' || confirmation.paymentStatus === 'COMPLETED')) {
      clearBookingDraft();
      return;
    }
    saveBookingDraft({
      checkInDate: formData.checkIn,
      checkOutDate: formData.checkOut,
      adults: Number(formData.adults) || 1,
      children: Number(formData.children) || 0,
      selectedRoomTypeId: selectedRoom,
      roomCount,
      selectedRoomIds,
      selectedRatePlanId: 'STANDARD_FLEXIBLE',
      guestType,
      primaryBooker: {
        firstName: formData.firstName,
        lastName: formData.lastName,
        fullName: `${formData.firstName} ${formData.lastName}`.trim(),
        dateOfBirth: formData.dateOfBirth,
        nationality: formData.nationality,
        phoneNumber: formData.phone,
        email: formData.email,
        isAdult: getAgeYears(formData.dateOfBirth) >= 18,
        specialRequests: formData.notes,
        paymentGatewayMethod: formData.paymentGatewayMethod,
      },
      corporateDetails: {
        isCorporate,
        companyName: formData.companyName,
        companyTin: formData.companyTin,
        vatRegistrationNumber: formData.vatRegistrationNumber,
        withholdingTaxApplicable,
        authorizationLetterUrl: formData.authorizationLetterUrl,
      },
      consentAccepted: {
        privacyAccepted,
        termsAccepted,
      },
      currentCheckoutStep: step,
      lastUpdatedAt: Date.now(),
    });
  }, [step, selectedRoom, roomCount, selectedRoomIds, guestType, isCorporate, withholdingTaxApplicable, formData, privacyAccepted, termsAccepted, confirmation]);

  // Sync live updates when the AI Concierge executes PREFILL_BOOKING while on /booking
  useEffect(() => {
    const handleDraftSync = () => {
      const { draft } = loadBookingDraft();
      setFormData((prev) => ({
        ...prev,
        checkIn: draft.checkInDate || prev.checkIn,
        checkOut: draft.checkOutDate || prev.checkOut,
        adults: String(draft.adults || 1),
        children: String(draft.children || 0),
        firstName: draft.primaryBooker.firstName || prev.firstName,
        lastName: draft.primaryBooker.lastName || prev.lastName,
        phone: draft.primaryBooker.phoneNumber || prev.phone,
        email: draft.primaryBooker.email || prev.email,
        nationality: draft.primaryBooker.nationality || prev.nationality,
        dateOfBirth: draft.primaryBooker.dateOfBirth || prev.dateOfBirth,
        paymentGatewayMethod: draft.primaryBooker.paymentGatewayMethod || prev.paymentGatewayMethod,
        notes: draft.primaryBooker.specialRequests || prev.notes,
      }));
      if (draft.selectedRoomTypeId) setSelectedRoom(draft.selectedRoomTypeId);
      setRoomCount(Math.max(1, draft.roomCount || 1));
      setSelectedRoomIds(Array.isArray(draft.selectedRoomIds) ? draft.selectedRoomIds : []);
      if (draft.guestType) setGuestType(draft.guestType);
      if (typeof draft.currentCheckoutStep === 'number') {
        setStep(draft.currentCheckoutStep);
      }
      setDraftRestoredNotice(true);
    };
    window.addEventListener('hms:booking-draft-updated', handleDraftSync);
    return () => window.removeEventListener('hms:booking-draft-updated', handleDraftSync);
  }, []);

  useEffect(() => {
    if (queryStep === 'review') {
      setStep(3);
    }
  }, [queryStep]);

  const handleResetDraft = () => {
    clearBookingDraft();
    const fresh = createEmptyBookingDraft(rooms[0]?.id || null);
    setStep(0);
    setSelectedRoom(fresh.selectedRoomTypeId);
    setRoomCount(1);
    setSelectedRoomIds([]);
    setGuestType(fresh.guestType);
    setIsCorporate(false);
    setWithholdingTaxApplicable(false);
    setPrivacyAccepted(false);
    setTermsAccepted(false);
    setDraftRestoredNotice(false);
    setSubmitError(null);
    setFormData({
      checkIn: fresh.checkInDate,
      checkOut: fresh.checkOutDate,
      adults: String(fresh.adults),
      children: String(fresh.children),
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
      paymentGatewayMethod: 'CHAPA',
      notes: '',
    });
  };

  // Fetch live date-filtered available room numbers whenever stay dates change
  useEffect(() => {
    if (!formData.checkIn || !formData.checkOut) return;
    if (new Date(formData.checkOut) <= new Date(formData.checkIn)) return;

    let cancelled = false;
    setDatedRoomsLoading(true);
    getPublicRooms({ checkIn: formData.checkIn, checkOut: formData.checkOut })
      .then((res) => {
        if (!cancelled && res.success && Array.isArray(res.data)) {
          setDatedRooms(res.data);
        }
      })
      .catch(() => {
        if (!cancelled) setDatedRooms(null);
      })
      .finally(() => {
        if (!cancelled) setDatedRoomsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [formData.checkIn, formData.checkOut]);

  const activeRoomsList = datedRooms ?? rooms;

  useEffect(() => {
    if (activeRoomsList.length === 0) return;
    if (!selectedRoom || !activeRoomsList.some((r) => r.id === selectedRoom)) {
      const validPreselected =
        preselectedRoomTypeId && activeRoomsList.some((r) => r.id === preselectedRoomTypeId)
          ? preselectedRoomTypeId
          : null;
      setSelectedRoom(validPreselected || activeRoomsList[0].id);
    }
  }, [activeRoomsList, selectedRoom, preselectedRoomTypeId]);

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
              `Payment verified (${res.data.chapaReference || res.data.txRef}) | Fiscal Receipt ${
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

  const selectedRoomData = activeRoomsList.find((r) => r.id === selectedRoom) || null;
  const availableRoomsForSelected = useMemo(
    () => selectedRoomData?.availableRooms || [],
    [selectedRoomData]
  );

  // Keep selectedRoomIds and roomCount synchronized with available rooms for the selected tier & dates
  useEffect(() => {
    if (!selectedRoomData) return;
    const avail = selectedRoomData.availableRooms || [];
    if (avail.length === 0) {
      setSelectedRoomIds([]);
      return;
    }
    const availSet = new Set(avail.map((r) => r.id));
    const validExisting = selectedRoomIds.filter((id) => availSet.has(id));
    const clampedCount = Math.min(Math.max(1, roomCount), avail.length);
    if (clampedCount !== roomCount) {
      setRoomCount(clampedCount);
    }
    if (validExisting.length === 0) {
      setSelectedRoomIds(avail.slice(0, clampedCount).map((r) => r.id));
    } else if (validExisting.length > clampedCount) {
      setSelectedRoomIds(validExisting.slice(0, clampedCount));
    } else if (validExisting.length !== selectedRoomIds.length) {
      setSelectedRoomIds(validExisting);
    }
  }, [selectedRoomData, roomCount, selectedRoomIds]);

  const handleSelectRoomCategory = useCallback(
    (roomTypeId: string) => {
      setSelectedRoom(roomTypeId);
      setSubmitError(null);
      const targetTier = activeRoomsList.find((r) => r.id === roomTypeId);
      const avail = targetTier?.availableRooms || [];
      const nextCount = avail.length > 0 ? Math.min(Math.max(1, roomCount), avail.length) : 1;
      setRoomCount(nextCount);
      setSelectedRoomIds(avail.slice(0, nextCount).map((r) => r.id));
    },
    [activeRoomsList, roomCount]
  );

  const handleChangeRoomCount = useCallback(
    (nextCountRaw: number) => {
      const maxAvail = Math.max(1, availableRoomsForSelected.length);
      const nextCount = Math.min(maxAvail, Math.max(1, nextCountRaw));
      setRoomCount(nextCount);
      setSubmitError(null);

      if (availableRoomsForSelected.length === 0) return;
      const availSet = new Set(availableRoomsForSelected.map((r) => r.id));
      const kept = selectedRoomIds.filter((id) => availSet.has(id)).slice(0, nextCount);
      if (kept.length < nextCount) {
        for (const r of availableRoomsForSelected) {
          if (kept.length >= nextCount) break;
          if (!kept.includes(r.id)) kept.push(r.id);
        }
      }
      setSelectedRoomIds(kept);
    },
    [availableRoomsForSelected, selectedRoomIds]
  );

  const handleToggleRoomNumber = useCallback(
    (roomId: string) => {
      setSubmitError(null);
      if (roomCount === 1) {
        setSelectedRoomIds([roomId]);
        return;
      }
      if (selectedRoomIds.includes(roomId)) {
        setSelectedRoomIds(selectedRoomIds.filter((id) => id !== roomId));
        return;
      }
      if (selectedRoomIds.length < roomCount) {
        setSelectedRoomIds([...selectedRoomIds, roomId]);
      } else {
        setSelectedRoomIds([...selectedRoomIds.slice(1), roomId]);
      }
    },
    [roomCount, selectedRoomIds]
  );

  const selectedRoomNumbers = useMemo(() => {
    const map = new Map(availableRoomsForSelected.map((r) => [r.id, r.number]));
    return selectedRoomIds
      .map((id) => map.get(id))
      .filter((n): n is string => Boolean(n))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [availableRoomsForSelected, selectedRoomIds]);

  const fxUsdRate = Number(hotel?.fxUsdRate || 125) || 125;

  const nights = useMemo(() => {
    if (!formData.checkIn || !formData.checkOut) return 1;
    const diff =
      new Date(`${formData.checkOut}T11:00:00Z`).getTime() -
      new Date(`${formData.checkIn}T14:00:00Z`).getTime();
    return Math.max(1, Math.round(diff / 86400000));
  }, [formData.checkIn, formData.checkOut]);

  const roundMoney = (val: number) => Math.round((Number(val) || 0) * 100) / 100;

  const clientQuoteFallback = useMemo<BookingPricingQuote | null>(() => {
    if (!selectedRoomData) return null;

    const currency: 'ETB' | 'USD' = guestType === 'INTERNATIONAL_TOURIST' ? 'USD' : 'ETB';
    const fxRateApplied = currency === 'USD' ? fxUsdRate : 1;
    const nightlyRate =
      currency === 'USD'
        ? selectedRoomData.usdBasePrice && Number(selectedRoomData.usdBasePrice) > 0
          ? roundMoney(Number(selectedRoomData.usdBasePrice))
          : roundMoney(Number(selectedRoomData.basePrice || 0) / fxUsdRate)
        : roundMoney(Number(selectedRoomData.basePrice || 0));

    const serviceChargeRate =
      hotel?.defaultServiceChargeRate !== undefined && hotel?.defaultServiceChargeRate !== null
        ? Number(hotel.defaultServiceChargeRate)
        : 0.1;
    const isVatRegistered =
      hotel?.isVatRegistered !== undefined ? Boolean(hotel.isVatRegistered) : true;
    const vatRate = isVatRegistered
      ? hotel?.defaultVatRate !== undefined && hotel?.defaultVatRate !== null
        ? Number(hotel.defaultVatRate)
        : 0.15
      : 0;
    const applyWithholding = Boolean(isCorporate) && Boolean(withholdingTaxApplicable);
    const withholdingRate =
      applyWithholding && hotel?.withholdingTaxRate !== undefined && hotel?.withholdingTaxRate !== null
        ? Number(hotel.withholdingTaxRate)
        : applyWithholding
          ? 0.02
          : 0;

    const baseRoomRate = roundMoney(nightlyRate * nights * roomCount);
    const serviceCharge = roundMoney(baseRoomRate * serviceChargeRate);
    const taxableSubtotal = roundMoney(baseRoomRate + serviceCharge);
    const vatAmount = isVatRegistered ? roundMoney(taxableSubtotal * vatRate) : 0;
    const totalPayable = roundMoney(taxableSubtotal + vatAmount);
    const withholdingTaxAmount = applyWithholding ? roundMoney(taxableSubtotal * withholdingRate) : 0;
    const netPayableAmount = roundMoney(Math.max(0, totalPayable - withholdingTaxAmount));

    return {
      roomTypeId: selectedRoomData.id,
      roomTypeName: selectedRoomData.name,
      availableRoomsCount: selectedRoomData.availableRoomsCount ?? 1,
      roomCount,
      guestType,
      currency,
      nbeDirective:
        currency === 'USD'
          ? 'NBE Directive No. FXD/01/2024 (Foreign Tourist FX Settlement)'
          : 'NBE Directive No. FXD/01/2024 (Domestic / Resident ETB Settlement)',
      supportedGateways:
        currency === 'USD'
          ? ['CHAPA_USD', 'INTERNATIONAL_CARD', 'WIRE_TRANSFER']
          : ['CHAPA', 'TELEBIRR', 'CBE_BIRR', 'BANK_TRANSFER'],
      fxRateApplied,
      nights,
      nightlyRate,
      baseRoomRate,
      serviceChargeRate,
      serviceCharge,
      taxableSubtotal,
      isVatRegistered,
      vatRate,
      vatAmount,
      withholdingTaxApplicable: applyWithholding,
      withholdingRate,
      withholdingTaxAmount,
      totalPayable,
      netPayableAmount,
      cancellationPolicySnapshot:
        hotel?.defaultCancellationPolicy ||
        'Free cancellation up to 48 hours before check-in. Late cancellations incur 1 night + 10% service charge + 15% VAT.',
    };
  }, [selectedRoomData, guestType, fxUsdRate, hotel, isCorporate, withholdingTaxApplicable, nights, roomCount]);

  // Fetch authoritative server-side fiscal + NBE FX quote whenever inputs change
  useEffect(() => {
    if (!selectedRoomData || !formData.checkIn || !formData.checkOut) return;
    if (new Date(formData.checkOut) <= new Date(formData.checkIn)) return;

    let cancelled = false;
    setQuote(null);
    setQuoteLoading(true);
    quotePublicBooking({
      roomTypeId: selectedRoomData.id,
      checkInDate: `${formData.checkIn}T14:00:00.000Z`,
      checkOutDate: `${formData.checkOut}T11:00:00.000Z`,
      roomCount,
      roomIds: selectedRoomIds.length === roomCount ? selectedRoomIds : undefined,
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
        if (!cancelled) setQuote(null);
      })
      .finally(() => {
        if (!cancelled) setQuoteLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedRoomData, formData.checkIn, formData.checkOut, roomCount, selectedRoomIds, guestType, isCorporate, withholdingTaxApplicable]);

  const effectiveQuote = quote ?? clientQuoteFallback;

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
  const hotelName = hotel?.name || 'Melka Adama Hotel';
  const hotelPhone = hotel?.contactPhone || '+251 96 992 9292';
  const cancellationText =
    effectiveQuote?.cancellationPolicySnapshot ||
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
    if (step === 1) {
      if (!selectedRoomData) {
        setSubmitError('Please select a room category.');
        return false;
      }
      if (availableRoomsForSelected.length === 0) {
        setSubmitError(`No ${selectedRoomData.name} units are available for those dates. Please pick another category or date range.`);
        return false;
      }
      if (availableRoomsForSelected.length < roomCount) {
        setSubmitError(`Only ${availableRoomsForSelected.length} ${selectedRoomData.name} room(s) available for your dates.`);
        return false;
      }
      if (selectedRoomIds.length !== roomCount) {
        setSubmitError(
          `Please select ${roomCount} room number${roomCount > 1 ? 's' : ''} (${selectedRoomIds.length} currently selected).`
        );
        return false;
      }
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

  // If returning from VeriFayda callback on Checkout, ensure Step 2 is visible
  useEffect(() => {
    if (searchParams.get('fayda_session') || searchParams.get('fayda_status')) {
      setStep(2);
      setGuestType('DOMESTIC');
    }
  }, [searchParams]);

  const handleFaydaVerified = useCallback((profile: FaydaVerifiedProfile, sessionId: string) => {
    setFaydaSessionId(sessionId);
    setFaydaVerifiedMask(profile.faydaNumberMasked || profile.faydaSubTokenMasked || null);
    setManualIdType('FAYDA_ID');
    setFormData((prev) => ({
      ...prev,
      firstName: profile.firstName || prev.firstName,
      lastName: profile.lastName || prev.lastName,
      dateOfBirth: profile.dateOfBirth || prev.dateOfBirth,
      nationality: profile.nationality || 'Ethiopian',
      phone: profile.phoneNumber || prev.phone,
      email: profile.email || prev.email,
    }));
  }, []);

  const handleFocusManualEntry = useCallback(() => {
    setManualFocusHighlight(true);
    manualSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => {
      firstNameInputRef.current?.focus();
    }, 180);
  }, []);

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
      const res = await initiatePublicBooking({
        roomTypeId: selectedRoomData.id,
        roomCount,
        roomIds: selectedRoomIds.length > 0 ? selectedRoomIds : undefined,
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
        idType: guestType === 'DOMESTIC' && manualIdNumber.trim() ? manualIdType : undefined,
        idNumber: guestType === 'DOMESTIC' && manualIdNumber.trim() ? manualIdNumber.trim() : undefined,
        faydaSessionId: faydaSessionId || undefined,
        specialRequests: formData.notes.trim() || undefined,
      });
      if (res.success && res.data) {
        if (res.data.checkoutUrl) {
          window.location.href = res.data.checkoutUrl;
          return;
        }
        if (res.data.bookingReference && res.data.accessToken) {
          navigate(
            `/booking/confirmation?ref=${encodeURIComponent(
              res.data.bookingReference
            )}&token=${encodeURIComponent(res.data.accessToken)}`
          );
          return;
        }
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
    const confirmationHeroImg =
      rooms.find((r) => r.id === confirmation.roomType.id)?.images?.[0] ||
      rooms[0]?.images?.[0] ||
      FALLBACK_BOOKING_HERO_IMG;
    return (
      <div>
        <PageHero
          eyebrow="Reservation Registered"
          title="Booking & Fiscal Summary"
          subtitle={`Your reservation has been registered directly with ${hotelName} Front Desk in compliance with NBE & Ministry of Revenues standards.`}
          image={confirmationHeroImg}
        />
        <section className="py-16 sm:py-24 px-6">
          <div className="max-w-2xl mx-auto rounded-2xl bg-white border border-[#C26D1F]/40 shadow-md p-8 sm:p-10 space-y-6">
            <div className="flex items-center gap-3 text-emerald-600">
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
              <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 text-xs">
                {paymentReceiptMsg}
              </div>
            )}

            {submitError && (
              <div className="p-3.5 bg-red-50 border border-red-500/40 text-red-700 text-xs">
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
                  {confirmation.guestType.replace(/_/g, ' ')} | {cur}
                </span>
              </div>
              <div className="flex justify-between py-3">
                <span className="text-ivory/40">Accommodation</span>
                <span className="text-ivory font-medium text-right">
                  {confirmation.roomType.name}
                  {(confirmation.roomCount || 1) > 1 ? ` (${confirmation.roomCount} rooms)` : ''}
                  {confirmation.assignedRooms && confirmation.assignedRooms.length > 0
                    ? ` — Room${confirmation.assignedRooms.length > 1 ? 's' : ''} #${confirmation.assignedRooms
                        .map((r) => r.number)
                        .join(', #')}`
                    : confirmation.room?.number
                      ? ` (Room #${confirmation.room.number})`
                      : ''}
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
                  <span className="text-amber-700 font-mono">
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
                  {confirmation.fsNumber ? ` | FS #${confirmation.fsNumber}` : ''}
                </span>
              </div>
            </div>

            {confirmation.cancellationPolicySnapshot && (
              <div className="p-3.5 bg-primary/60 border border-[#162436]/15 text-[11px] text-ivory/50 leading-relaxed">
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
                  className="inline-flex items-center gap-2 px-6 py-3 bg-gold text-primary font-semibold text-xs uppercase tracking-[0.15em] hover:bg-[#162436] hover:text-[#F4F6F9] transition-colors cursor-pointer"
                >
                  {payingOnline ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
                  <span>Pay Now via Chapa ({cur})</span>
                </button>
              )}
              <Link
                to="/rooms"
                className="px-6 py-3 border border-[#162436]/25 text-ivory/70 hover:text-ivory text-xs uppercase tracking-[0.15em]"
              >
                Explore Rooms
              </Link>
              <Link
                to="/"
                className="px-6 py-3 border border-gold/40 text-gold text-xs uppercase tracking-[0.15em] hover:bg-[#162436]/10"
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
        image={selectedRoomData?.images?.[0] || rooms[0]?.images?.[0] || FALLBACK_BOOKING_HERO_IMG}
      />

      <section className="py-16 sm:py-24 px-6">
        <div className="max-w-4xl mx-auto">
          {/* No-Signup Draft Persistence & Lookup Banner */}
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-surface/80 border border-[#162436]/15 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-ivory/60">
              <ShieldCheck className="w-4 h-4 text-gold shrink-0" />
              <span>No account required | Form progress auto-saved for 24 hours</span>
              {draftRestoredNotice && (
                <span className="px-2 py-0.5 bg-gold/10 border border-gold/30 text-gold text-[10px] uppercase tracking-wider">
                  Draft Restored
                </span>
              )}
            </div>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={handleResetDraft}
                className="inline-flex items-center gap-1 text-ivory/45 hover:text-ivory transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Draft</span>
              </button>
              <Link
                to="/booking/lookup"
                className="inline-flex items-center gap-1.5 text-gold hover:text-[#274060] font-medium"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Find My Booking</span>
              </Link>
            </div>
          </div>

          {/* Progress */}
          <div className="mb-8 sm:mb-12">
            <div className="flex items-center justify-center gap-1.5 sm:gap-4">
              {steps.map((s, i) => (
                <div key={s} className="flex items-center gap-1.5 sm:gap-4">
                  <div className={`flex items-center gap-2 ${i <= step ? 'text-gold' : 'text-[#64748B]'}`}>
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium border ${
                        i < step
                          ? 'bg-gold text-primary border-gold'
                          : i === step
                            ? 'border-gold text-gold bg-gold/5 font-semibold'
                            : 'border-[#DCE2EA] text-[#64748B]'
                      }`}
                    >
                      {i < step ? <Check className="w-3 h-3" /> : i + 1}
                    </div>
                    <span className="text-xs font-medium tracking-wider uppercase hidden sm:block">
                      {s}
                    </span>
                  </div>
                  {i < steps.length - 1 && (
                    <div className={`w-4 sm:w-12 h-[1px] ${i < step ? 'bg-gold' : 'bg-[#DCE2EA]'}`} />
                  )}
                </div>
              ))}
            </div>
            <p className="sm:hidden text-center text-[11px] font-semibold tracking-[0.14em] uppercase text-[#C26D1F] mt-3">
              Step {step + 1} of {steps.length}: {steps[step]}
            </p>
          </div>

          {submitError && (
            <div className="mb-6 p-4 bg-red-50 border border-red-500/40 text-red-700 text-xs flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Step content */}
          <div className="rounded-2xl bg-white border border-[#162436]/15 shadow-sm p-6 sm:p-10">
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
                      className="w-full rounded-xl bg-[#F4F6F9] border border-[#162436]/15 px-4 py-3 text-sm text-ivory focus:outline-none focus:border-[#162436] transition-colors"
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
                      className="w-full rounded-xl bg-[#F4F6F9] border border-[#162436]/15 px-4 py-3 text-sm text-ivory focus:outline-none focus:border-[#162436] transition-colors"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                      Adults (18+ Primary Booker Required)
                    </label>
                    <div className="relative">
                      <select
                        value={formData.adults}
                        onChange={(e) => updateForm('adults', e.target.value)}
                        className="w-full appearance-none rounded-xl bg-[#F4F6F9] border border-[#162436]/15 pl-4 pr-11 py-3 text-sm text-ivory focus:outline-none focus:border-[#162436] transition-colors cursor-pointer"
                      >
                        {[1, 2, 3, 4].map((n) => (
                          <option key={n} value={n}>
                            {n} Adult{n > 1 ? 's' : ''}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-[#475569] pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                      Children
                    </label>
                    <div className="relative">
                      <select
                        value={formData.children}
                        onChange={(e) => updateForm('children', e.target.value)}
                        className="w-full appearance-none rounded-xl bg-[#F4F6F9] border border-[#162436]/15 pl-4 pr-11 py-3 text-sm text-ivory focus:outline-none focus:border-[#162436] transition-colors cursor-pointer"
                      >
                        {[0, 1, 2, 3].map((n) => (
                          <option key={n} value={n}>
                            {n} {n === 1 ? 'Child' : 'Children'}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-[#475569] pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
                    </div>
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
                            : 'border-[#162436]/15 bg-primary hover:border-[#162436]/35'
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
                <div className="pt-2 border-t border-[#162436]/15">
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
                            className="w-full rounded-xl bg-white border border-[#162436]/15 px-3 py-2.5 text-sm text-ivory focus:outline-none focus:border-[#162436]"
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
                            className="w-full rounded-xl bg-white border border-[#162436]/15 px-3 py-2.5 text-sm text-ivory font-mono focus:outline-none focus:border-[#162436]"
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
                            className="w-full rounded-xl bg-white border border-[#162436]/15 px-3 py-2.5 text-sm text-ivory focus:outline-none focus:border-[#162436]"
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
                            className="w-full rounded-xl bg-white border border-[#162436]/15 px-3 py-2.5 text-sm text-ivory focus:outline-none focus:border-[#162436]"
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
                  <div>
                    <h3 className="font-display text-xl text-ivory font-semibold">
                      Choose Your Room &amp; Room Numbers ({activeCurrency})
                    </h3>
                    <p className="text-xs text-[#475569] mt-0.5 tabular-nums">
                      Availability for {formData.checkIn} to {formData.checkOut} ({nights} night{nights > 1 ? 's' : ''})
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-gold">
                    NBE FX Routing: {activeCurrency}
                  </span>
                </div>
                {(roomsLoading || datedRoomsLoading) && activeRoomsList.length === 0 ? (
                  <div className="flex items-center justify-center py-10 text-ivory/50 gap-2 text-xs">
                    <Loader2 className="w-4 h-4 animate-spin text-gold" />
                    <span>Loading live rooms...</span>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {activeRoomsList.map((room) => {
                      const isRoomSelected = selectedRoom === room.id;
                      const previewAmenities = (room.amenities || []).filter(Boolean).slice(0, 3);
                      const extraAmenitiesCount = Math.max(0, (room.amenities || []).filter(Boolean).length - 3);
                      const tierAvailableRooms = room.availableRooms || [];

                      // Group available room numbers by floor for clean selection
                      const floorsMap = new Map<number | string, typeof tierAvailableRooms>();
                      for (const rm of tierAvailableRooms) {
                        const key = rm.floor != null ? rm.floor : 'Other';
                        const list = floorsMap.get(key) || [];
                        list.push(rm);
                        floorsMap.set(key, list);
                      }

                      return (
                        <div
                          key={room.id}
                          className={`w-full rounded-2xl border text-left transition-all duration-300 overflow-hidden ${
                            isRoomSelected
                              ? 'border-[#162436] bg-[#F4F6F9]/70 shadow-sm'
                              : 'border-[#162436]/15 bg-white hover:border-[#162436]/40'
                          }`}
                        >
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => handleSelectRoomCategory(room.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleSelectRoomCategory(room.id);
                              }
                            }}
                            className="w-full flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 p-4 cursor-pointer"
                          >
                            <div className="relative w-full sm:w-28 h-40 sm:h-20 shrink-0 rounded-xl overflow-hidden bg-[#162436]">
                              <img
                                src={
                                  room.images?.[0] ||
                                  'https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=800&q=80'
                                }
                                alt={room.name}
                                className="w-full h-full object-cover"
                                loading="lazy"
                              />
                              {room.images && room.images.length > 1 && (
                                <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#162436]/80 backdrop-blur-sm text-[10px] text-white">
                                  {room.images.length} photos
                                </span>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="text-[#162436] text-sm sm:text-base font-semibold">{room.name}</h4>
                                {isRoomSelected && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#162436] text-white text-[10px] font-semibold uppercase tracking-wider">
                                    <Check className="w-3 h-3" /> Selected
                                  </span>
                                )}
                              </div>
                              <p className="text-[#475569] text-xs mt-1 tabular-nums">
                                {room.bedType || 'Queen / Double'} | {room.sizeSqm ? `${room.sizeSqm}m² | ` : ''}
                                Up to {room.maxCapacity} guests |{' '}
                                <span className={room.availableRoomsCount > 0 ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>
                                  {room.availableRoomsCount} room{room.availableRoomsCount === 1 ? '' : 's'} available
                                </span>
                              </p>
                              {previewAmenities.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                  {previewAmenities.map((item) => (
                                    <span
                                      key={item}
                                      className="px-2 py-0.5 rounded-md bg-white border border-[#DCE2EA] text-[10px] text-[#475569] capitalize"
                                    >
                                      {item.replace(/_/g, ' ')}
                                    </span>
                                  ))}
                                  {extraAmenitiesCount > 0 && (
                                    <span className="text-[10px] text-[#162436] font-medium">
                                      +{extraAmenitiesCount} more
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                            <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 shrink-0 pt-3 sm:pt-0 border-t sm:border-t-0 border-[#DCE2EA]">
                              <div className="sm:text-right">
                                <p className="text-[#162436] font-display text-lg font-bold tabular-nums">
                                  {formatBookingMoney(getRoomDisplayNightly(room), activeCurrency)}
                                </p>
                                <p className="text-[#475569] text-xs">/room /night (excl. SC &amp; VAT)</p>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDetailRoom(room);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE2EA] bg-white text-[#162436] hover:bg-[#162436] hover:text-white text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Room Details</span>
                              </button>
                            </div>
                          </div>

                          {/* Room Quantity & Specific Room Number Picker for Selected Category */}
                          {isRoomSelected && (
                            <div className="px-4 sm:px-5 pb-5 pt-4 bg-white border-t border-[#DCE2EA] space-y-4">
                              {tierAvailableRooms.length === 0 ? (
                                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                                  All {room.name} units are booked or unavailable for {formData.checkIn} to {formData.checkOut}. Please select another room tier or date range.
                                </div>
                              ) : (
                                <>
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div>
                                      <p className="text-xs font-semibold text-[#162436] flex items-center gap-1.5">
                                        <DoorOpen className="w-4 h-4 text-[#162436]" />
                                        <span>How many rooms &amp; which room number(s)?</span>
                                      </p>
                                      <p className="text-[11px] text-[#475569] mt-0.5 tabular-nums">
                                        {selectedRoomIds.length === roomCount ? (
                                          <span className="text-emerald-700 font-medium">
                                            Selected {roomCount} of {roomCount} room{roomCount > 1 ? 's' : ''}: Room #{selectedRoomNumbers.join(', #')}
                                          </span>
                                        ) : (
                                          <span className="text-[#C26D1F] font-medium">
                                            Pick {roomCount - selectedRoomIds.length} more room number{roomCount - selectedRoomIds.length > 1 ? 's' : ''} below ({selectedRoomIds.length}/{roomCount} selected)
                                          </span>
                                        )}
                                      </p>
                                    </div>

                                    {/* Number of Rooms Stepper */}
                                    <div className="flex items-center gap-2 self-start sm:self-auto">
                                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569] mr-1">
                                        Rooms:
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleChangeRoomCount(roomCount - 1)}
                                        disabled={roomCount <= 1}
                                        aria-label="Decrease number of rooms"
                                        className="w-8 h-8 rounded-lg border border-[#DCE2EA] bg-[#F4F6F9] text-[#162436] hover:bg-[#162436] hover:text-white disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
                                      >
                                        <Minus className="w-3.5 h-3.5" />
                                      </button>
                                      <span className="min-w-[3rem] text-center text-sm font-bold text-[#162436] tabular-nums">
                                        {roomCount}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleChangeRoomCount(roomCount + 1)}
                                        disabled={roomCount >= tierAvailableRooms.length}
                                        aria-label="Increase number of rooms"
                                        className="w-8 h-8 rounded-lg border border-[#DCE2EA] bg-[#F4F6F9] text-[#162436] hover:bg-[#162436] hover:text-white disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  {/* Available Room Numbers Grid (grouped by floor) */}
                                  <div className="space-y-3">
                                    {Array.from(floorsMap.entries()).map(([floorKey, floorRooms]) => (
                                      <div key={String(floorKey)} className="space-y-1.5">
                                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#475569]">
                                          {floorKey === 'Other' ? 'Available Units' : `Floor ${floorKey}`} ({floorRooms.length} available)
                                        </p>
                                        <div className="flex flex-wrap gap-2">
                                          {floorRooms.map((rm) => {
                                            const picked = selectedRoomIds.includes(rm.id);
                                            return (
                                              <button
                                                key={rm.id}
                                                type="button"
                                                onClick={() => handleToggleRoomNumber(rm.id)}
                                                aria-pressed={picked}
                                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                                                  picked
                                                    ? 'bg-[#162436] border-[#162436] text-white shadow-xs'
                                                    : 'bg-[#F4F6F9] border-[#DCE2EA] text-[#162436] hover:border-[#162436] hover:bg-white'
                                                }`}
                                              >
                                                {picked && <Check className="w-3 h-3 text-[#E89B4B]" />}
                                                <span>Room {rm.number}</span>
                                              </button>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    ))}
                                  </div>

                                  {/* Live Subtotal Preview */}
                                  <div className="pt-3 border-t border-[#DCE2EA] flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] tabular-nums">
                                    <span>
                                      {roomCount} room{roomCount > 1 ? 's' : ''} × {nights} night{nights > 1 ? 's' : ''} base rate
                                    </span>
                                    <span className="font-semibold text-[#162436]">
                                      {formatBookingMoney(getRoomDisplayNightly(room) * nights * roomCount, activeCurrency)}
                                      <span className="font-normal text-[#475569] ml-1">(before SC &amp; VAT)</span>
                                    </span>
                                  </div>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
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

                {guestType === 'DOMESTIC' && (
                  <FaydaVerifyButton
                    targetType="CHECKOUT"
                    onVerified={handleFaydaVerified}
                    onFocusManual={handleFocusManualEntry}
                    alreadyVerified={Boolean(faydaSessionId)}
                    verifiedMaskedId={faydaVerifiedMask}
                  />
                )}

                <div
                  ref={manualSectionRef}
                  className={`space-y-6 transition-all duration-300 ${
                    manualFocusHighlight ? 'p-4 border border-gold/40 bg-primary/40' : ''
                  }`}
                >
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                      First Name (matching ID) *
                    </label>
                    <input
                      ref={firstNameInputRef}
                      type="text"
                      value={formData.firstName}
                      onChange={(e) => updateForm('firstName', e.target.value)}
                      className="w-full rounded-xl bg-[#F4F6F9] border border-[#162436]/15 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-[#162436] transition-colors"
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
                      className="w-full rounded-xl bg-[#F4F6F9] border border-[#162436]/15 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-[#162436] transition-colors"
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
                      className="w-full rounded-xl bg-[#F4F6F9] border border-[#162436]/15 px-4 py-3 text-sm text-ivory focus:outline-none focus:border-[#162436] transition-colors"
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
                      className="w-full rounded-xl bg-[#F4F6F9] border border-[#162436]/15 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-[#162436] transition-colors"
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
                      className="w-full rounded-xl bg-[#F4F6F9] border border-[#162436]/15 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-[#162436] transition-colors"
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
                      className="w-full rounded-xl bg-[#F4F6F9] border border-[#162436]/15 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-[#162436] transition-colors"
                      placeholder="+251911000000"
                    />
                  </div>
                </div>

                {guestType === 'DOMESTIC' && !faydaSessionId && (
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                        National ID Type (Optional Pre-Entry)
                      </label>
                      <div className="relative">
                        <select
                          value={manualIdType}
                          onChange={(e) => setManualIdType(e.target.value as 'FAYDA_ID' | 'KEBELE_ID')}
                          className="w-full appearance-none rounded-xl bg-[#F4F6F9] border border-[#162436]/15 pl-4 pr-11 py-3 text-sm text-ivory focus:outline-none focus:border-[#162436] transition-colors cursor-pointer"
                        >
                          <option value="FAYDA_ID">Fayda National ID (FAN / FIN)</option>
                          <option value="KEBELE_ID">Kebele ID</option>
                        </select>
                        <ChevronDown className="w-4 h-4 text-[#475569] pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                        ID Number (Encrypted at Rest, Not Saved in Browser)
                      </label>
                      <input
                        type="text"
                        value={manualIdNumber}
                        onChange={(e) => setManualIdNumber(e.target.value)}
                        className="w-full rounded-xl bg-[#F4F6F9] border border-[#162436]/15 px-4 py-3 text-sm font-mono text-ivory placeholder-ivory/30 focus:outline-none focus:border-[#162436] transition-colors"
                        placeholder="Enter Fayda or Kebele ID (optional)"
                      />
                    </div>
                  </div>
                )}
                </div>

                <div>
                  <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                    Preferred Payment Channel ({activeCurrency})
                  </label>
                  <div className="relative">
                    <select
                      value={formData.paymentGatewayMethod}
                      onChange={(e) => updateForm('paymentGatewayMethod', e.target.value)}
                      className="w-full appearance-none rounded-xl bg-[#F4F6F9] border border-[#162436]/15 pl-4 pr-11 py-3 text-sm text-ivory focus:outline-none focus:border-[#162436] transition-colors cursor-pointer"
                    >
                      {GATEWAYS_BY_RESIDENCY[guestType].map((gw) => (
                        <option key={gw.id} value={gw.id}>
                          {gw.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#475569] pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] text-ivory/40 tracking-wider uppercase mb-2">
                    Special Requests
                  </label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => updateForm('notes', e.target.value)}
                    rows={2}
                    className="w-full rounded-xl bg-[#F4F6F9] border border-[#162436]/15 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-[#162436] transition-colors resize-none"
                    placeholder="High floor, mountain view, extra pillows, late arrival..."
                  />
                </div>

                {/* Data Protection Proclamation No. 1321/2024 Consent */}
                <div className="p-4 bg-primary/70 border border-[#162436]/15 space-y-3">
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

                {quoteLoading && !quote && (
                  <div className="mb-3 flex items-center gap-2 text-xs text-ivory/50">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-gold" />
                    <span>Syncing live tax &amp; FX quote...</span>
                  </div>
                )}

                <div className="space-y-3 mb-6 text-sm tabular-nums">
                  <div className="flex justify-between py-2.5 border-b border-[#162436]/15">
                    <span className="text-ivory/40">Stay Dates</span>
                    <span className="text-ivory">
                      {formData.checkIn} to {formData.checkOut} ({effectiveQuote?.nights || nights} night
                      {(effectiveQuote?.nights || nights) > 1 ? 's' : ''})
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5 border-b border-[#162436]/15">
                    <span className="text-ivory/40">Room &amp; Classification</span>
                    <span className="text-ivory text-right">
                      {selectedRoomData?.name} ({roomCount} room{roomCount > 1 ? 's' : ''}
                      {selectedRoomNumbers.length > 0 ? `: #${selectedRoomNumbers.join(', #')}` : ''}) |{' '}
                      {guestType.replace(/_/g, ' ')} ({effectiveQuote?.currency || activeCurrency})
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5 border-b border-[#162436]/15">
                    <span className="text-ivory/40">Primary Booker</span>
                    <span className="text-ivory">
                      {formData.firstName} {formData.lastName} ({formData.phone})
                    </span>
                  </div>
                  {isCorporate && (
                    <div className="flex justify-between py-2.5 border-b border-[#162436]/15">
                      <span className="text-ivory/40">Corporate / TIN</span>
                      <span className="text-ivory">
                        {formData.companyName} | TIN {formData.companyTin}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between py-2.5 border-b border-[#162436]/15">
                    <span className="text-ivory/40">
                      Base Room Rate ({formatBookingMoney(effectiveQuote?.nightlyRate ?? getRoomDisplayNightly(selectedRoomData), effectiveQuote?.currency || activeCurrency)} × {effectiveQuote?.nights || nights} night{(effectiveQuote?.nights || nights) > 1 ? 's' : ''}{roomCount > 1 ? ` × ${roomCount} rooms` : ''})
                    </span>
                    <span className="text-ivory font-mono">
                      {formatBookingMoney(effectiveQuote?.baseRoomRate ?? getRoomDisplayNightly(selectedRoomData) * nights * roomCount, effectiveQuote?.currency || activeCurrency)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5 border-b border-[#162436]/15">
                    <span className="text-ivory/40">
                      Service Charge ({Math.round((effectiveQuote?.serviceChargeRate ?? 0.1) * 100)}%)
                    </span>
                    <span className="text-ivory font-mono">
                      {formatBookingMoney(effectiveQuote?.serviceCharge ?? 0, effectiveQuote?.currency || activeCurrency)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5 border-b border-[#162436]/15">
                    <span className="text-ivory/40">
                      VAT ({effectiveQuote?.isVatRegistered ? `${Math.round((effectiveQuote?.vatRate ?? 0.15) * 100)}% on Room + Service Charge` : 'Exempt / Non-VAT'})
                    </span>
                    <span className="text-ivory font-mono">
                      {formatBookingMoney(effectiveQuote?.vatAmount ?? 0, effectiveQuote?.currency || activeCurrency)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5 border-b border-[#162436]/15">
                    <span className="text-ivory/60">Gross Fiscal Invoice Total</span>
                    <span className="text-ivory font-mono font-semibold">
                      {formatBookingMoney(effectiveQuote?.totalPayable ?? 0, effectiveQuote?.currency || activeCurrency)}
                    </span>
                  </div>
                  {effectiveQuote && effectiveQuote.withholdingTaxAmount > 0 && (
                    <div className="flex justify-between py-2.5 border-b border-[#162436]/15">
                      <span className="text-amber-700">Corporate Withholding Tax (2%)</span>
                      <span className="text-amber-700 font-mono">
                        -{formatBookingMoney(effectiveQuote.withholdingTaxAmount, effectiveQuote.currency)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between pt-3 items-baseline">
                    <span className="text-ivory font-medium">Net Payable Total</span>
                    <span className="text-gold font-display text-2xl font-semibold">
                      {formatBookingMoney(effectiveQuote?.netPayableAmount ?? effectiveQuote?.totalPayable ?? 0, effectiveQuote?.currency || activeCurrency)}
                    </span>
                  </div>
                </div>

                {effectiveQuote?.nbeDirective && (
                  <p className="text-[11px] text-ivory/40 font-mono border-t border-[#162436]/15 pt-3">
                    {effectiveQuote.nbeDirective}
                  </p>
                )}

                {/* Consent, Email (if omitted in chat), & Payment Method directly accessible on Review & Pay */}
                {(!privacyAccepted || !termsAccepted || !formData.email.trim()) && (
                  <div className="mt-5 p-4 bg-[#F4F6F9] border border-[#DCE2EA] rounded-xl space-y-3">
                    {!formData.email.trim() && (
                      <div>
                        <label className="block text-[10px] text-[#475569] tracking-wider uppercase mb-1.5">
                          Receipt Email Address *
                        </label>
                        <input
                          type="email"
                          value={formData.email}
                          onChange={(e) => updateForm('email', e.target.value)}
                          placeholder="your@email.com"
                          className="w-full rounded-lg bg-white border border-[#DCE2EA] px-3 py-2 text-xs text-[#162436] focus:outline-none focus:border-[#162436]"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-[10px] text-[#475569] tracking-wider uppercase mb-1.5">
                        Payment Channel ({activeCurrency})
                      </label>
                      <div className="relative">
                        <select
                          value={formData.paymentGatewayMethod}
                          onChange={(e) => updateForm('paymentGatewayMethod', e.target.value)}
                          className="w-full appearance-none rounded-lg bg-white border border-[#DCE2EA] pl-3 pr-10 py-2 text-xs text-[#162436] focus:outline-none focus:border-[#162436] cursor-pointer"
                        >
                          {GATEWAYS_BY_RESIDENCY[guestType].map((gw) => (
                            <option key={gw.id} value={gw.id}>
                              {gw.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-[#475569] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                      </div>
                    </div>
                    <label className="flex items-start gap-2.5 text-xs text-[#162436]/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={privacyAccepted}
                        onChange={(e) => setPrivacyAccepted(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#162436]"
                      />
                      <span>
                        I consent to data collection and encrypted storage under Ethiopia&apos;s Personal Data Protection Proclamation No. 1321/2024.
                      </span>
                    </label>
                    <label className="flex items-start gap-2.5 text-xs text-[#162436]/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={termsAccepted}
                        onChange={(e) => setTermsAccepted(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#162436]"
                      />
                      <span>
                        I accept the reservation terms and cancellation policy ({cancellationText}).
                      </span>
                    </label>
                  </div>
                )}
              </div>
            )}

            {/* Navigation */}
            <div className="flex justify-between mt-8 pt-6 border-t border-[#162436]/15">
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
                      Holding Room &amp; Initializing Payment...
                    </>
                  ) : ['BANK_TRANSFER', 'WIRE_TRANSFER'].includes(formData.paymentGatewayMethod) ? (
                    'Hold Room (20 Min) & View Booking Pass'
                  ) : (
                    'Proceed to Payment & Digital E-Ticket'
                  )}
                </Button>
              )}
            </div>
          </div>

          <p className="text-center text-ivory/25 text-xs mt-8">
            For immediate assistance, call{' '}
            <a href={`tel:${hotelPhone}`} className="text-gold hover:text-[#274060] transition-colors">
              {hotelPhone}
            </a>
          </p>
        </div>
      </section>

      <RoomDetailModal
        room={detailRoom}
        onClose={() => setDetailRoom(null)}
        nightlyRate={detailRoom ? getRoomDisplayNightly(detailRoom) : undefined}
        currency={activeCurrency}
        nights={nights}
        isSelected={Boolean(detailRoom && selectedRoom === detailRoom.id)}
        onSelectRoom={(roomId) => {
          handleSelectRoomCategory(roomId);
        }}
        cancellationPolicy={cancellationText}
      />
    </div>
  );
}
