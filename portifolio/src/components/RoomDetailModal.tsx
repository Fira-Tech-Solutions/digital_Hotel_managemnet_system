import { useEffect, useState, useCallback, ReactNode } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  BedDouble,
  Users,
  Maximize,
  Check,
  CheckCircle2,
  Wifi,
  Tv,
  Wind,
  Coffee,
  Bath,
  ShieldCheck,
  Eye,
  Briefcase,
  Wine,
  Utensils,
  Armchair,
  DoorOpen,
  Clock,
  Image as ImageIcon,
} from 'lucide-react';
import { PublicRoomType, BookingCurrency, formatBookingMoney } from '../lib/api';

const FALLBACK_ROOM_IMG =
  'https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=1200&q=80';

interface RoomDetailModalProps {
  room: PublicRoomType | null;
  onClose: () => void;
  nightlyRate?: number;
  currency?: BookingCurrency;
  nights?: number;
  isSelected?: boolean;
  onSelectRoom?: (roomId: string) => void;
  actionLabel?: string;
  cancellationPolicy?: string;
}

function getAmenityMeta(raw: string): { label: string; icon: ReactNode } {
  const normalized = raw.trim().toLowerCase();
  const label = raw
    .trim()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

  if (normalized.includes('wifi') || normalized.includes('internet')) {
    return { label, icon: <Wifi className="w-4 h-4 text-gold shrink-0" /> };
  }
  if (normalized.includes('tv') || normalized.includes('television')) {
    return { label, icon: <Tv className="w-4 h-4 text-gold shrink-0" /> };
  }
  if (normalized.includes('air') || normalized.includes('ac') || normalized.includes('climate')) {
    return { label, icon: <Wind className="w-4 h-4 text-gold shrink-0" /> };
  }
  if (normalized.includes('coffee') || normalized.includes('espresso') || normalized.includes('nespresso')) {
    return { label, icon: <Coffee className="w-4 h-4 text-gold shrink-0" /> };
  }
  if (
    normalized.includes('shower') ||
    normalized.includes('bath') ||
    normalized.includes('jacuzzi') ||
    normalized.includes('tub')
  ) {
    return { label, icon: <Bath className="w-4 h-4 text-gold shrink-0" /> };
  }
  if (normalized.includes('safe') || normalized.includes('security') || normalized.includes('lock')) {
    return { label, icon: <ShieldCheck className="w-4 h-4 text-gold shrink-0" /> };
  }
  if (normalized.includes('desk') || normalized.includes('work') || normalized.includes('lounge')) {
    return { label, icon: <Briefcase className="w-4 h-4 text-gold shrink-0" /> };
  }
  if (normalized.includes('bar') || normalized.includes('spirit') || normalized.includes('wine')) {
    return { label, icon: <Wine className="w-4 h-4 text-gold shrink-0" /> };
  }
  if (normalized.includes('dining') || normalized.includes('kitchen') || normalized.includes('breakfast')) {
    return { label, icon: <Utensils className="w-4 h-4 text-gold shrink-0" /> };
  }
  if (normalized.includes('sofa') || normalized.includes('living') || normalized.includes('sitting')) {
    return { label, icon: <Armchair className="w-4 h-4 text-gold shrink-0" /> };
  }
  if (normalized.includes('view') || normalized.includes('balcony') || normalized.includes('terrace')) {
    return { label, icon: <Eye className="w-4 h-4 text-gold shrink-0" /> };
  }
  if (normalized.includes('bed') || normalized.includes('linen') || normalized.includes('pillow')) {
    return { label, icon: <BedDouble className="w-4 h-4 text-gold shrink-0" /> };
  }

  return { label, icon: <Check className="w-4 h-4 text-[#3D4F24] shrink-0" /> };
}

export function RoomDetailModal({
  room,
  onClose,
  nightlyRate,
  currency = 'ETB',
  nights = 1,
  isSelected = false,
  onSelectRoom,
  actionLabel,
  cancellationPolicy,
}: RoomDetailModalProps) {
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  const images =
    room?.images && room.images.filter(Boolean).length > 0
      ? room.images.filter(Boolean)
      : [FALLBACK_ROOM_IMG];

  useEffect(() => {
    setActiveImageIndex(0);
  }, [room?.id]);

  const showPrevImage = useCallback(() => {
    setActiveImageIndex((prev) => (prev - 1 + images.length) % images.length);
  }, [images.length]);

  const showNextImage = useCallback(() => {
    setActiveImageIndex((prev) => (prev + 1) % images.length);
  }, [images.length]);

  useEffect(() => {
    if (!room) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && images.length > 1) {
        showPrevImage();
      } else if (e.key === 'ArrowRight' && images.length > 1) {
        showNextImage();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [room, onClose, images.length, showPrevImage, showNextImage]);

  if (!room) return null;

  const categoryLabel = room.name.toLowerCase().includes('suite') ? 'Suite' : 'Room';
  const displayRate = nightlyRate ?? Number(room.basePrice);
  const amenities = Array.isArray(room.amenities) ? room.amenities.filter(Boolean) : [];
  const policyText =
    cancellationPolicy ||
    'Free cancellation up to 48 hours before check-in. Late cancellations incur 1 night + 10% service charge + 15% VAT.';

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-detail-modal-title"
    >
      {/* Blurred dark backdrop */}
      <div
        className="absolute inset-0 bg-[#1F2912]/75 backdrop-blur-md animate-fadeIn"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Overlay Screen Container */}
      <div
        className="relative z-10 w-full max-w-4xl max-h-[92vh] rounded-2xl bg-[#FFFFFF] border border-[#3D4F24]/20 shadow-2xl flex flex-col overflow-hidden animate-scaleIn"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Photo Gallery */}
        <div className="relative h-56 sm:h-72 md:h-80 w-full bg-[#1F2912] overflow-hidden shrink-0">
          <img
            src={images[activeImageIndex] || FALLBACK_ROOM_IMG}
            alt={`${room.name} - photo ${activeImageIndex + 1}`}
            className="w-full h-full object-cover transition-opacity duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1F2912]/80 via-[#1F2912]/20 to-[#1F2912]/45 pointer-events-none" />

          {/* Top Left Status Badges */}
          <div className="absolute top-4 left-4 right-14 flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-[#1F2912]/85 backdrop-blur-sm border border-[#E59A1C]/40 text-[10px] text-[#F6CE55] font-semibold tracking-[0.18em] uppercase">
              {categoryLabel}
            </span>
            <span
              className={`px-3 py-1 rounded-full bg-[#1F2912]/85 backdrop-blur-sm border text-[10px] font-semibold ${
                room.availableRoomsCount > 0
                  ? 'border-[#5D7430]/60 text-emerald-300'
                  : 'border-[#E59A1C]/50 text-[#F6CE55]'
              }`}
            >
              {room.availableRoomsCount} of {room.totalRoomsCount} available
            </span>
            {isSelected && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#E59A1C] text-[#1F2912] text-[10px] font-bold tracking-[0.12em] uppercase">
                <Check className="w-3 h-3" /> Selected
              </span>
            )}
          </div>

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close room details"
            className="absolute top-4 right-4 z-20 w-9 h-9 flex items-center justify-center rounded-full bg-[#1F2912]/80 backdrop-blur-sm border border-white/20 text-[#FFFFFF] hover:text-white hover:border-white/50 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Carousel Controls */}
          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={showPrevImage}
                aria-label="Previous room photo"
                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-full bg-[#1F2912]/80 backdrop-blur-sm border border-white/20 text-[#FFFFFF] hover:text-white transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={showNextImage}
                aria-label="Next room photo"
                className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-full bg-[#1F2912]/80 backdrop-blur-sm border border-white/20 text-[#FFFFFF] hover:text-white transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          {/* Photo Counter */}
          <div className="absolute bottom-3 right-4 px-3 py-1 rounded-full bg-[#1F2912]/80 backdrop-blur-sm border border-white/15 text-[11px] text-[#FFFFFF] inline-flex items-center gap-1.5">
            <ImageIcon className="w-3 h-3 text-[#F6CE55]" />
            <span>
              {activeImageIndex + 1} / {images.length}
            </span>
          </div>
        </div>

        {/* Thumbnail Strip */}
        {images.length > 1 && (
          <div className="flex items-center gap-2 px-4 sm:px-6 py-2.5 bg-[#1F2912] border-b border-[#3D4F24]/30 overflow-x-auto shrink-0">
            {images.map((imgUrl, idx) => (
              <button
                key={`${imgUrl}-${idx}`}
                type="button"
                onClick={() => setActiveImageIndex(idx)}
                className={`relative w-16 h-11 shrink-0 rounded-lg overflow-hidden border transition-all cursor-pointer ${
                  idx === activeImageIndex
                    ? 'border-[#E59A1C] ring-2 ring-[#E59A1C]/40 opacity-100'
                    : 'border-white/15 opacity-55 hover:opacity-90'
                }`}
                aria-label={`View photo ${idx + 1} of ${room.name}`}
              >
                <img
                  src={imgUrl}
                  alt={`${room.name} thumbnail ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}

        {/* Scrollable Room Details */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-[#3D4F24]/15">
            <div>
              <p className="text-[10px] text-[#E59A1C] font-semibold tracking-[0.25em] uppercase mb-1">
                Melka Adama Hotel | Room Overview
              </p>
              <h2
                id="room-detail-modal-title"
                className="font-display text-2xl sm:text-3xl text-[#1F2912] font-semibold"
              >
                {room.name}
              </h2>
            </div>
            <div className="sm:text-right shrink-0">
              <p className="text-[#3D4F24] font-display text-2xl sm:text-3xl font-bold">
                {formatBookingMoney(displayRate, currency)}
              </p>
              <p className="text-[#5A634A] text-xs">
                per night (excl. 10% service charge &amp; 15% VAT)
              </p>
              {nights > 1 && (
                <p className="text-[#5D7430] text-xs mt-1 font-mono font-semibold">
                  {nights} nights base: {formatBookingMoney(displayRate * nights, currency)}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-white border border-[#3D4F24]/15 shadow-xs">
              <div className="flex items-center gap-1.5 text-[10px] text-[#5A634A] uppercase tracking-wider mb-1">
                <BedDouble className="w-3.5 h-3.5 text-[#E59A1C]" />
                <span>Bed Setup</span>
              </div>
              <p className="text-sm text-[#1F2912] font-semibold">{room.bedType || 'King Bed'}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-[#3D4F24]/15 shadow-xs">
              <div className="flex items-center gap-1.5 text-[10px] text-[#5A634A] uppercase tracking-wider mb-1">
                <Users className="w-3.5 h-3.5 text-[#E59A1C]" />
                <span>Max Guests</span>
              </div>
              <p className="text-sm text-[#1F2912] font-semibold">Up to {room.maxCapacity} Guests</p>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-[#3D4F24]/15 shadow-xs">
              <div className="flex items-center gap-1.5 text-[10px] text-[#5A634A] uppercase tracking-wider mb-1">
                <Maximize className="w-3.5 h-3.5 text-[#E59A1C]" />
                <span>Room Size</span>
              </div>
              <p className="text-sm text-[#1F2912] font-semibold">
                {room.sizeSqm ? `${room.sizeSqm} m²` : 'Spacious Interior'}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-[#3D4F24]/15 shadow-xs">
              <div className="flex items-center gap-1.5 text-[10px] text-[#5A634A] uppercase tracking-wider mb-1">
                <DoorOpen className="w-3.5 h-3.5 text-[#E59A1C]" />
                <span>Inventory</span>
              </div>
              <p className="text-sm text-[#5D7430] font-semibold">
                {room.availableRoomsCount} Ready Now
              </p>
            </div>
          </div>

          <div>
            <h3 className="font-display text-lg text-[#1F2912] font-semibold mb-2">
              Inside This {categoryLabel}
            </h3>
            <p className="text-[#5A634A] text-sm leading-relaxed">
              {room.description ||
                'Comfortable quarters featuring crisp linens, mountain or city views, high-speed Wi-Fi, satellite TV, and daily housekeeping.'}
            </p>
          </div>

          <div>
            <h3 className="font-display text-lg text-[#1F2912] font-semibold mb-3">
              What&apos;s Included Inside
            </h3>
            {amenities.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {amenities.map((item) => {
                  const meta = getAmenityMeta(item);
                  return (
                    <div
                      key={item}
                      className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-white border border-[#3D4F24]/15 text-xs text-[#1F2912] font-medium"
                    >
                      {meta.icon}
                      <span>{meta.label}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  'Private En-Suite Bathroom',
                  'High-Speed Wi-Fi Access',
                  'Satellite TV & Work Desk',
                  'Daily Housekeeping Service',
                ].map((fallbackItem) => (
                  <div
                    key={fallbackItem}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-white border border-[#3D4F24]/15 text-xs text-[#1F2912] font-medium"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#E59A1C] shrink-0" />
                    <span>{fallbackItem}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-4 rounded-xl bg-[#3D4F24]/5 border border-[#3D4F24]/15 space-y-2 text-xs">
            <div className="flex flex-wrap gap-6 text-[#3D4F24]">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#E59A1C]" />
                Check-in: <strong className="text-[#1F2912] font-semibold">From 14:00</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#E59A1C]" />
                Check-out: <strong className="text-[#1F2912] font-semibold">Until 11:00</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#5D7430]" />
                Minimum Age: <strong className="text-[#1F2912] font-semibold">18+</strong>
              </span>
            </div>
            <p className="text-[#5A634A] leading-relaxed">
              <strong className="text-[#1F2912] uppercase tracking-wider text-[10px] mr-1.5">
                Cancellation Policy:
              </strong>
              {policyText}
            </p>
          </div>
        </div>

        {/* Sticky Action Footer */}
        <div className="px-5 sm:px-8 py-4 bg-white border-t border-[#3D4F24]/15 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-[#5A634A]">
            {isSelected ? (
              <span className="inline-flex items-center gap-1.5 text-[#5D7430] font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                Currently selected for your booking
              </span>
            ) : (
              <span>
                Nightly rate:{' '}
                <strong className="text-[#1F2912]">
                  {formatBookingMoney(displayRate, currency)}
                </strong>
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#3D4F24]/25 text-[#3D4F24] hover:bg-[#3D4F24]/5 text-xs font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer"
            >
              Close
            </button>
            {onSelectRoom && (
              <button
                type="button"
                onClick={() => {
                  onSelectRoom(room.id);
                  onClose();
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3D4F24] text-[#FFFFFF] hover:bg-[#5D7430] text-xs font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer shadow-sm"
              >
                <Check className="w-4 h-4 text-[#F6CE55]" />
                <span>{actionLabel || (isSelected ? 'Keep This Room' : 'Select This Room')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
