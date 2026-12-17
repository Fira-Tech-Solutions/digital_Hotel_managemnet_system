import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  UserCheck,
  Users,
  Plus,
  Trash2,
  PenTool,
  AlertCircle,
  Loader2,
  Plane,
  Building2,
} from 'lucide-react';
import { apiRequest } from '../lib/api';

export type GuestResidencyType = 'DOMESTIC' | 'FOREIGN_RESIDENT' | 'INTERNATIONAL_TOURIST';
export type EthiopianIdType = 'FAYDA_NATIONAL_ID' | 'KEBELE_ID' | 'PASSPORT' | 'RESIDENCE_PERMIT';
export type PurposeOfVisit = 'BUSINESS' | 'LEISURE' | 'CONFERENCE' | 'TRANSIT';

export interface FrontDeskBooking {
  id: string;
  confirmationCode?: string;
  guest: {
    firstName: string;
    lastName: string;
    fullName?: string | null;
    email?: string | null;
    phone?: string | null;
    nationality?: string | null;
    guestType?: GuestResidencyType;
  };
  room?: { id: string; number: string } | null;
  roomCount?: number;
  assignedRooms?: Array<{ id: string; number: string; floor?: number | null; status?: string }>;
  bookingRooms?: Array<{ room: { id: string; number: string; floor?: number | null; status?: string } }>;
  roomType: { id?: string; name: string };
  checkInDate: string;
  checkOutDate: string;
  status: string;
  guestType?: GuestResidencyType;
  currency?: 'ETB' | 'USD';
  nightlyRate?: number;
  baseRoomRate?: number;
  serviceCharge?: number;
  vatAmount?: number;
  withholdingTaxAmount?: number;
  totalPayable?: number;
  netPayableAmount?: number;
  totalPrice: number;
  isCorporate?: boolean;
  companyName?: string | null;
  companyTin?: string | null;
  vatRegistrationNumber?: string | null;
  paymentStatus?: string;
  paymentGatewayMethod?: string | null;
  paymentGatewayRef?: string | null;
  fsNumber?: string | null;
  adults: number;
  children: number;
  specialRequests?: string;
  occupyingGuests?: Array<{
    id: string;
    fullName: string;
    idType: string;
    idNumberMasked: string;
    visaNumberMasked?: string | null;
    purposeOfVisit?: string;
    checkInTimestamp?: string | null;
  }>;
}

interface AccompanyingGuestDraft {
  fullName: string;
  nationality: string;
  relationship: string;
  age: string;
}

interface CheckInModalProps {
  booking: FrontDeskBooking;
  availableRooms: Array<{ id: string; number: string; status: string; roomType: { id: string; name: string } }>;
  onClose: () => void;
  onSuccess: () => void;
}

export const CheckInModal: React.FC<CheckInModalProps> = ({
  booking,
  availableRooms,
  onClose,
  onSuccess,
}) => {
  const initialGuestType: GuestResidencyType =
    booking.guestType || booking.guest.guestType || 'DOMESTIC';

  const [selectedRoomId, setSelectedRoomId] = useState<string>(booking.room?.id || '');
  const [guestType, setGuestType] = useState<GuestResidencyType>(initialGuestType);
  const [sameAsBooker, setSameAsBooker] = useState(!booking.isCorporate);

  const bookerName =
    booking.guest.fullName || `${booking.guest.firstName} ${booking.guest.lastName}`.trim();

  const [fullName, setFullName] = useState(booking.isCorporate ? '' : bookerName);
  const [nationality, setNationality] = useState(
    booking.guest.nationality || (initialGuestType === 'DOMESTIC' ? 'Ethiopian' : '')
  );
  const [phoneNumber, setPhoneNumber] = useState(booking.guest.phone || '+251');
  const [email, setEmail] = useState(booking.guest.email || '');

  const [idType, setIdType] = useState<EthiopianIdType>(
    initialGuestType === 'DOMESTIC'
      ? 'FAYDA_NATIONAL_ID'
      : initialGuestType === 'FOREIGN_RESIDENT'
        ? 'RESIDENCE_PERMIT'
        : 'PASSPORT'
  );
  const [idNumber, setIdNumber] = useState('');
  const [idIssueDate, setIdIssueDate] = useState('');
  const [idExpiryDate, setIdExpiryDate] = useState('');

  // Foreign passport visa fields
  const [visaType, setVisaType] = useState('Tourist Visa (e-Visa)');
  const [visaNumber, setVisaNumber] = useState('');
  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));

  // Travel log
  const [permanentAddress, setPermanentAddress] = useState('');
  const [comingFrom, setComingFrom] = useState('');
  const [goingTo, setGoingTo] = useState('Adama, Ethiopia');
  const [purposeOfVisit, setPurposeOfVisit] = useState<PurposeOfVisit>(
    booking.isCorporate ? 'BUSINESS' : 'LEISURE'
  );
  const [accompanyingGuests, setAccompanyingGuests] = useState<AccompanyingGuestDraft[]>([]);

  // Digital Signature Pad (Proclamation No. 1205/2020)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [faydaNotice, setFaydaNotice] = useState<string | null>(null);
  const [faydaLoading, setFaydaLoading] = useState(false);
  const fullNameInputRef = useRef<HTMLInputElement | null>(null);

  const handleFrontDeskFayda = async () => {
    setFaydaLoading(true);
    setFaydaNotice(null);
    try {
      const res = await apiRequest<{
        live: boolean;
        authorizationUrl?: string;
        comingSoonMessage?: string;
      }>('/api/auth/fayda/authorize', {
        method: 'POST',
        body: JSON.stringify({
          targetType: 'FRONT_DESK',
          bookingId: booking.id,
          returnUrl: window.location.href,
        }),
      });
      if (res.live && res.authorizationUrl) {
        window.location.href = res.authorizationUrl;
        return;
      }
      setFaydaNotice(
        res.comingSoonMessage ||
          'Verify with Fayda — Coming Soon! Automated Fayda digital ID verification is currently being integrated. For now, please continue entering your details manually below.'
      );
      fullNameInputRef.current?.focus();
    } catch {
      setFaydaNotice(
        'Verify with Fayda — Coming Soon! Automated Fayda digital ID verification is currently being integrated. For now, please continue entering your details manually below.'
      );
      fullNameInputRef.current?.focus();
    } finally {
      setFaydaLoading(false);
    }
  };

  useEffect(() => {
    if (guestType === 'INTERNATIONAL_TOURIST') {
      setIdType('PASSPORT');
    } else if (guestType === 'FOREIGN_RESIDENT' && idType === 'KEBELE_ID') {
      setIdType('RESIDENCE_PERMIT');
    }
  }, [guestType, idType]);

  const handleToggleSameAsBooker = (checked: boolean) => {
    setSameAsBooker(checked);
    if (checked) {
      setFullName(bookerName);
      setPhoneNumber(booking.guest.phone || '+251');
      setEmail(booking.guest.email || '');
      setNationality(booking.guest.nationality || '');
    }
  };

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPointerPos(e);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasSignature(true);
  };

  const draw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPointerPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => setIsDrawing(false);

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  };

  const requiresVisaFields = idType === 'PASSPORT' && guestType === 'INTERNATIONAL_TOURIST';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!hasSignature || !canvasRef.current) {
      setError('Guest electronic signature is required under Proclamation No. 1205/2020.');
      return;
    }

    const signatureDataUrl = canvasRef.current.toDataURL('image/png');
    setSubmitting(true);
    try {
      await apiRequest(`/api/admin/bookings/${booking.id}/check-in`, {
        method: 'POST',
        body: {
          roomId: selectedRoomId || undefined,
          digitalSignature: signatureDataUrl,
          checkInTimestamp: new Date().toISOString(),
          primaryOccupant: {
            fullName: fullName.trim(),
            nationality: nationality.trim(),
            guestType,
            phoneNumber: phoneNumber.replace(/[\s-]/g, ''),
            email: email.trim() || null,
            idType,
            idNumber: idNumber.trim(),
            idIssueDate: idIssueDate || null,
            idExpiryDate,
            visaType: requiresVisaFields ? visaType.trim() : null,
            visaNumber: requiresVisaFields ? visaNumber.trim() : null,
            entryDate: requiresVisaFields ? entryDate : null,
            permanentAddress: permanentAddress.trim(),
            comingFrom: comingFrom.trim(),
            goingTo: goingTo.trim(),
            purposeOfVisit,
            accompanyingGuests: accompanyingGuests
              .filter((g) => g.fullName.trim())
              .map((g) => ({
                fullName: g.fullName.trim(),
                nationality: g.nationality.trim() || nationality.trim(),
                relationship: g.relationship.trim() || 'Companion',
                age: g.age ? Number(g.age) : null,
              })),
          },
        },
      });
      onSuccess();
    } catch (err: any) {
      setError(err?.message || 'Check-in failed. Verify all required Ethiopian KYC fields.');
    } finally {
      setSubmitting(false);
    }
  };

  const assignableRooms = availableRooms.filter(
    (r) =>
      r.id === booking.room?.id ||
      (['READY', 'INSPECTED'].includes(r.status) &&
        (!booking.roomType?.id || r.roomType.id === booking.roomType.id))
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-[#162436]/20 rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#162436]/15 bg-[#F4F6F9]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-[#274060]">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                Ethiopian Hotel Registration Card — Check-In KYC
              </h2>
              <p className="text-[11px] text-[#475569]">
                Primary Booker: <span className="text-[#0F172A] font-semibold">{bookerName}</span> | Ref{' '}
                <span className="font-mono text-[#C26D1F]">{booking.confirmationCode || booking.id.slice(0, 8)}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#475569] hover:text-[#0F172A] hover:bg-[#F4F6F9] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Security & Privacy Notice */}
          <div className="p-3 rounded-xl bg-[#C26D1F]/15 border border-[#C26D1F]/35 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[#C26D1F]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                ID/Passport &amp; Visa numbers are encrypted with AES-256-GCM at rest and masked in standard staff views (Proclamation No. 1321/2024).
              </span>
            </div>
            {booking.isCorporate && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#F4F6F9] text-[#C26D1F] font-semibold shrink-0">
                <Building2 className="w-3 h-3" /> {booking.companyName}
              </span>
            )}
          </div>

          {/* Room Assignment + Residency */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                Assigned Room ({booking.roomType.name})
              </label>
              <select
                value={selectedRoomId}
                onChange={(e) => setSelectedRoomId(e.target.value)}
                className="w-full bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-3 py-2 text-[#0F172A] focus:border-[#162436] focus:outline-none"
              >
                <option value="">Auto-assign next clean room</option>
                {assignableRooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    Room {r.number} ({r.status})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                Occupying Guest Classification
              </label>
              <select
                value={guestType}
                onChange={(e) => setGuestType(e.target.value as GuestResidencyType)}
                className="w-full bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-3 py-2 text-[#0F172A] focus:border-[#162436] focus:outline-none"
              >
                <option value="DOMESTIC">Domestic (Ethiopian Citizen)</option>
                <option value="FOREIGN_RESIDENT">Foreign Resident / Diplomatic ID</option>
                <option value="INTERNATIONAL_TOURIST">International Tourist</option>
              </select>
            </div>
          </div>

          {/* Occupying Guest Identity (Separated from Primary Booker) */}
          <div className="p-4 rounded-xl bg-[#F4F6F9] border border-[#162436]/15 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
                1. Occupying Guest Identity (Official ID Match)
              </h3>
              <div className="flex items-center gap-3">
                {guestType === 'DOMESTIC' && (
                  <button
                    type="button"
                    onClick={handleFrontDeskFayda}
                    disabled={faydaLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600/20 border border-cyan-500/40 text-cyan-200 hover:bg-cyan-600/30 text-[11px] font-semibold cursor-pointer"
                  >
                    {faydaLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    )}
                    <span>Continue with Fayda</span>
                  </button>
                )}
                <label className="flex items-center gap-2 text-[11px] text-[#162436] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sameAsBooker}
                    onChange={(e) => handleToggleSameAsBooker(e.target.checked)}
                    className="accent-amber-500"
                  />
                  <span>Same person as Primary Booker</span>
                </label>
              </div>
            </div>

            {faydaNotice && (
              <div className="p-2.5 rounded-lg bg-[#C26D1F]/15 border border-[#C26D1F]/35 text-[#9A5F07] text-[11px]">
                {faydaNotice}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#475569] mb-1">Full Legal Name *</label>
                <input
                  ref={fullNameInputRef}
                  required
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="As printed on Fayda ID / Passport"
                  className="w-full bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-3 py-2 text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#475569] mb-1">Nationality *</label>
                <input
                  required
                  type="text"
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                  placeholder="Ethiopian / Nationality"
                  className="w-full bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-3 py-2 text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#475569] mb-1">Phone (with country code) *</label>
                <input
                  required
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+251911000000"
                  className="w-full bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-3 py-2 text-[#0F172A] font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#475569] mb-1">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="guest@example.com"
                  className="w-full bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-3 py-2 text-[#0F172A]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] text-[#475569] mb-1">ID Document Type *</label>
                <select
                  value={idType}
                  onChange={(e) => setIdType(e.target.value as EthiopianIdType)}
                  className="w-full bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-3 py-2 text-[#0F172A]"
                >
                  {guestType === 'DOMESTIC' && (
                    <>
                      <option value="FAYDA_NATIONAL_ID">Fayda National ID</option>
                      <option value="KEBELE_ID">Kebele ID</option>
                      <option value="PASSPORT">Ethiopian Passport</option>
                    </>
                  )}
                  {guestType === 'FOREIGN_RESIDENT' && (
                    <>
                      <option value="RESIDENCE_PERMIT">Residence / Work Permit</option>
                      <option value="PASSPORT">Foreign Passport</option>
                    </>
                  )}
                  {guestType === 'INTERNATIONAL_TOURIST' && (
                    <option value="PASSPORT">Foreign Passport</option>
                  )}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[#475569] mb-1">ID / Passport Number *</label>
                <input
                  required
                  type="text"
                  value={idNumber}
                  onChange={(e) => setIdNumber(e.target.value)}
                  placeholder="Encrypted on submit"
                  className="w-full bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-3 py-2 text-[#0F172A] font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#475569] mb-1">Issue Date</label>
                <input
                  type="date"
                  value={idIssueDate}
                  onChange={(e) => setIdIssueDate(e.target.value)}
                  className="w-full bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-3 py-2 text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#475569] mb-1">Expiry Date *</label>
                <input
                  required
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={idExpiryDate}
                  onChange={(e) => setIdExpiryDate(e.target.value)}
                  className="w-full bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-3 py-2 text-[#0F172A]"
                />
              </div>
            </div>

            {requiresVisaFields && (
              <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/25 space-y-2.5">
                <div className="flex items-center gap-1.5 text-blue-700 font-semibold text-[11px]">
                  <Plane className="w-3.5 h-3.5" />
                  <span>Foreign Passport Holder — Ethiopian Immigration &amp; Visa Record</span>
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#162436] mb-1">Visa Type *</label>
                    <input
                      required
                      type="text"
                      value={visaType}
                      onChange={(e) => setVisaType(e.target.value)}
                      placeholder="Tourist / Business / Diplomatic"
                      className="w-full bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-3 py-2 text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#162436] mb-1">Visa Number *</label>
                    <input
                      required
                      type="text"
                      value={visaNumber}
                      onChange={(e) => setVisaNumber(e.target.value)}
                      placeholder="Visa number"
                      className="w-full bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-3 py-2 text-[#0F172A] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#162436] mb-1">Entry Date into Ethiopia *</label>
                    <input
                      required
                      type="date"
                      value={entryDate}
                      onChange={(e) => setEntryDate(e.target.value)}
                      className="w-full bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-3 py-2 text-[#0F172A]"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Travel Log */}
          <div className="p-4 rounded-xl bg-[#F4F6F9] border border-[#162436]/15 space-y-3">
            <h3 className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
              2. Tourism &amp; Security Travel Log
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#475569] mb-1">Permanent Home Address *</label>
                <input
                  required
                  type="text"
                  value={permanentAddress}
                  onChange={(e) => setPermanentAddress(e.target.value)}
                  placeholder="Sub-city, Woreda, City, Country"
                  className="w-full bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-3 py-2 text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#475569] mb-1">Purpose of Visit *</label>
                <select
                  value={purposeOfVisit}
                  onChange={(e) => setPurposeOfVisit(e.target.value as PurposeOfVisit)}
                  className="w-full bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-3 py-2 text-[#0F172A]"
                >
                  <option value="BUSINESS">Business</option>
                  <option value="LEISURE">Leisure / Tourism</option>
                  <option value="CONFERENCE">Conference / Summit</option>
                  <option value="TRANSIT">Transit</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[#475569] mb-1">Coming From *</label>
                <input
                  required
                  type="text"
                  value={comingFrom}
                  onChange={(e) => setComingFrom(e.target.value)}
                  placeholder="Addis Ababa / Adama / Wenji Mazoria"
                  className="w-full bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-3 py-2 text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#475569] mb-1">Going To *</label>
                <input
                  required
                  type="text"
                  value={goingTo}
                  onChange={(e) => setGoingTo(e.target.value)}
                  placeholder="Hawassa / Addis Ababa / Departure"
                  className="w-full bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-3 py-2 text-[#0F172A]"
                />
              </div>
            </div>

            {/* Accompanying Guests */}
            <div className="pt-2">
              <div className="flex items-center justify-between mb-2">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#162436]">
                  <Users className="w-3.5 h-3.5 text-[#C26D1F]" />
                  Accompanying Guests ({accompanyingGuests.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setAccompanyingGuests((prev) => [
                      ...prev,
                      { fullName: '', nationality, relationship: 'Companion', age: '' },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F4F6F9] hover:bg-[#162436]/10 text-[#C26D1F] text-[11px] font-semibold cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Guest
                </button>
              </div>
              {accompanyingGuests.map((guest, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 mb-2 items-center">
                  <input
                    type="text"
                    placeholder="Full name"
                    value={guest.fullName}
                    onChange={(e) =>
                      setAccompanyingGuests((prev) =>
                        prev.map((g, i) => (i === idx ? { ...g, fullName: e.target.value } : g))
                      )
                    }
                    className="col-span-5 bg-[#F4F6F9] border border-[#162436]/20 rounded px-2.5 py-1.5 text-[#0F172A]"
                  />
                  <input
                    type="text"
                    placeholder="Nationality"
                    value={guest.nationality}
                    onChange={(e) =>
                      setAccompanyingGuests((prev) =>
                        prev.map((g, i) => (i === idx ? { ...g, nationality: e.target.value } : g))
                      )
                    }
                    className="col-span-3 bg-[#F4F6F9] border border-[#162436]/20 rounded px-2.5 py-1.5 text-[#0F172A]"
                  />
                  <input
                    type="text"
                    placeholder="Relation"
                    value={guest.relationship}
                    onChange={(e) =>
                      setAccompanyingGuests((prev) =>
                        prev.map((g, i) => (i === idx ? { ...g, relationship: e.target.value } : g))
                      )
                    }
                    className="col-span-2 bg-[#F4F6F9] border border-[#162436]/20 rounded px-2.5 py-1.5 text-[#0F172A]"
                  />
                  <input
                    type="number"
                    placeholder="Age"
                    value={guest.age}
                    onChange={(e) =>
                      setAccompanyingGuests((prev) =>
                        prev.map((g, i) => (i === idx ? { ...g, age: e.target.value } : g))
                      )
                    }
                    className="col-span-1 bg-[#F4F6F9] border border-[#162436]/20 rounded px-2 py-1.5 text-[#0F172A]"
                  />
                  <button
                    type="button"
                    onClick={() => setAccompanyingGuests((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 text-red-600 hover:text-red-700 flex justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Electronic Signature (Proclamation No. 1205/2020) */}
          <div className="p-4 rounded-xl bg-[#F4F6F9] border border-[#162436]/15 space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A] uppercase tracking-wider">
                <PenTool className="w-3.5 h-3.5 text-[#C26D1F]" />
                3. Guest Electronic Signature (Proclamation No. 1205/2020) *
              </span>
              <button
                type="button"
                onClick={clearSignature}
                className="text-[11px] text-[#475569] hover:text-[#0F172A] underline cursor-pointer"
              >
                Clear Signature
              </button>
            </div>
            <canvas
              ref={canvasRef}
              width={640}
              height={120}
              onPointerDown={startDraw}
              onPointerMove={draw}
              onPointerUp={endDraw}
              onPointerLeave={endDraw}
              className="w-full h-28 bg-[#090b0d] border border-dashed border-[#162436]/20 rounded-lg touch-none cursor-crosshair"
            />
            <p className="text-[10px] text-[#475569]">
              Sign inside the box to attest accuracy of this Ethiopian Hotel Registration Card and record check-in timestamp.
            </p>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#162436]/15">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[#F4F6F9] hover:bg-[#162436]/10 text-[#162436] font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-60 transition-colors"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
              <span>Complete KYC &amp; Check In</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
