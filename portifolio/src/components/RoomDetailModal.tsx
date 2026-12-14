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
  Sparkles,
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

  return { label, icon: <Sparkles className="w-4 h-4 text-gold shrink-0" /> };
}

export function RoomDetailModal({
  room,
  onClose,
  nightlyRate,
  currency = 'ETB',
  nights = 1,
  isSelected = false,
  onSelectRoom,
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
        className="absolute inset-0 bg-primary/80 backdrop-blur-md animate-fadeIn"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Overlay Screen Container */}
      <div
        className="relative z-10 w-full max-w-4xl max-h-[92vh] bg-surface border border-gold/25 shadow-2xl flex flex-col overflow-hidden animate-fadeIn"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Photo Gallery */}
        <div className="relative h-56 sm:h-72 md:h-80 w-full bg-primary overflow-hidden shrink-0">
          <img
            src={images[activeImageIndex] || FALLBACK_ROOM_IMG}
            alt={`${room.name} - photo ${activeImageIndex + 1}`}
            className="w-full h-full object-cover transition-opacity duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-surface via-primary/20 to-primary/50 pointer-events-none" />

          {/* Top Left Status Badges */}
          <div className="absolute top-4 left-4 right-14 flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 bg-primary/75 backdrop-blur-sm border border-gold/30 text-[10px] text-gold font-semibold tracking-[0.18em] uppercase">
              {categoryLabel}
            </span>
            <span
              className={`px-2.5 py-1 bg-primary/75 backdrop-blur-sm border text-[10px] font-medium ${
                room.availableRoomsCount > 0
                  ? 'border-emerald-500/30 text-emerald-300'
                  : 'border-amber-500/30 text-amber-300'
              }`}
            >
              {room.availableRoomsCount} of {room.totalRoomsCount} available
            </span>
            {isSelected && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-gold text-primary text-[10px] font-semibold tracking-[0.12em] uppercase">
                <Check className="w-3 h-3" /> Selected
              </span>
            )}
          </div>

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close room details"
            className="absolute top-4 right-4 z-20 w-9 h-9 flex items-center justify-center rounded-full bg-primary/75 backdrop-blur-sm border border-white/15 text-ivory/80 hover:text-gold hover:border-gold/50 transition-colors cursor-pointer"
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
                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-full bg-primary/75 backdrop-blur-sm border border-white/15 text-ivory/85 hover:text-gold hover:border-gold/50 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={showNextImage}
                aria-label="Next room photo"
                className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-full bg-primary/75 backdrop-blur-sm border border-white/15 text-ivory/85 hover:text-gold hover:border-gold/50 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          {/* Photo Counter */}
          <div className="absolute bottom-3 right-4 px-2.5 py-1 bg-primary/75 backdrop-blur-sm border border-white/10 text-[11px] text-ivory/80 inline-flex items-center gap-1.5">
            <ImageIcon className="w-3 h-3 text-gold" />
            <span>
              {activeImageIndex + 1} / {images.length}
            </span>
          </div>
        </div>

        {/* Thumbnail Strip (when multiple pictures exist) */}
        {images.length > 1 && (
          <div className="flex items-center gap-2 px-4 sm:px-6 py-2.5 bg-primary/90 border-b border-white/10 overflow-x-auto shrink-0">
            {images.map((imgUrl, idx) => (
              <button
                key={`${imgUrl}-${idx}`}
                type="button"
                onClick={() => setActiveImageIndex(idx)}
                className={`relative w-16 h-11 shrink-0 overflow-hidden border transition-all cursor-pointer ${
                  idx === activeImageIndex
                    ? 'border-gold ring-1 ring-gold/60 opacity-100'
                    : 'border-white/10 opacity-55 hover:opacity-90'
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

        {/* Scrollable Room Details & Inside Contents */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-6">
          {/* Header & Nightly Rate */}
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-white/10">
            <div>
              <p className="text-[10px] text-gold font-semibold tracking-[0.25em] uppercase mb-1">
                Room Overview &amp; Contents
              </p>
              <h2
                id="room-detail-modal-title"
                className="font-display text-2xl sm:text-3xl text-ivory font-semibold"
              >
                {room.name}
              </h2>
            </div>
            <div className="sm:text-right shrink-0">
              <p className="text-gold font-display text-2xl sm:text-3xl font-semibold">
                {formatBookingMoney(displayRate, currency)}
              </p>
              <p className="text-ivory/40 text-xs">
                per night (excl. service charge &amp; VAT)
              </p>
              {nights > 1 && (
                <p className="text-ivory/60 text-xs mt-1 font-mono">
                  {nights} nights base: {formatBookingMoney(displayRate * nights, currency)}
                </p>
              )}
            </div>
          </div>

          {/* Core Specifications */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-primary/70 border border-white/10">
              <div className="flex items-center gap-1.5 text-[10px] text-ivory/40 uppercase tracking-wider mb-1">
                <BedDouble className="w-3.5 h-3.5 text-gold" />
                <span>Bed Setup</span>
              </div>
              <p className="text-sm text-ivory font-medium">{room.bedType || 'King Bed'}</p>
            </div>
            <div className="p-3 bg-primary/70 border border-white/10">
              <div className="flex items-center gap-1.5 text-[10px] text-ivory/40 uppercase tracking-wider mb-1">
                <Users className="w-3.5 h-3.5 text-gold" />
                <span>Max Guests</span>
              </div>
              <p className="text-sm text-ivory font-medium">Up to {room.maxCapacity} Guests</p>
            </div>
            <div className="p-3 bg-primary/70 border border-white/10">
              <div className="flex items-center gap-1.5 text-[10px] text-ivory/40 uppercase tracking-wider mb-1">
                <Maximize className="w-3.5 h-3.5 text-gold" />
                <span>Room Size</span>
              </div>
              <p className="text-sm text-ivory font-medium">
                {room.sizeSqm ? `${room.sizeSqm} m²` : 'Spacious Interior'}
              </p>
            </div>
            <div className="p-3 bg-primary/70 border border-white/10">
              <div className="flex items-center gap-1.5 text-[10px] text-ivory/40 uppercase tracking-wider mb-1">
                <DoorOpen className="w-3.5 h-3.5 text-gold" />
                <span>Inventory</span>
              </div>
              <p className="text-sm text-emerald-400 font-medium">
                {room.availableRoomsCount} Ready Now
              </p>
            </div>
          </div>

          {/* Inside Description */}
          <div>
            <h3 className="font-display text-lg text-ivory font-semibold mb-2">
              Inside This {categoryLabel}
            </h3>
            <p className="text-ivory/65 text-sm font-light leading-relaxed">
              {room.description ||
                'Elegantly designed living quarters featuring curated furnishings, plush bedding, private en-suite bathroom, and climate-controlled comfort.'}
            </p>
          </div>

          {/* Amenities / What's Included */}
          <div>
            <h3 className="font-display text-lg text-ivory font-semibold mb-3">
              What&apos;s Included Inside
            </h3>
            {amenities.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {amenities.map((item) => {
                  const meta = getAmenityMeta(item);
                  return (
                    <div
                      key={item}
                      className="flex items-center gap-2.5 px-3.5 py-2.5 bg-primary/65 border border-white/10 text-xs text-ivory/85"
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
                  'Daily Housekeeping Service',
                  'Climate Control & Fresh Linens',
                ].map((fallbackItem) => (
                  <div
                    key={fallbackItem}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 bg-primary/65 border border-white/10 text-xs text-ivory/80"
                  >
                    <CheckCircle2 className="w-4 h-4 text-gold shrink-0" />
                    <span>{fallbackItem}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Check-in / Check-out & Cancellation Snapshot */}
          <div className="p-4 bg-primary/60 border border-white/10 space-y-2.5 text-xs">
            <div className="flex flex-wrap gap-6 text-ivory/75">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-gold" />
                Check-in: <strong className="text-ivory font-medium">From 14:00</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-gold" />
                Check-out: <strong className="text-ivory font-medium">Until 11:00</strong>
              </span>
            </div>
            <p className="text-ivory/50 leading-relaxed">
              <strong className="text-ivory/80 uppercase tracking-wider text-[10px] mr-1.5">
                Cancellation Policy:
              </strong>
              {policyText}
            </p>
          </div>
        </div>

        {/* Sticky Action Footer */}
        <div className="px-5 sm:px-8 py-4 bg-primary/95 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-ivory/55">
            {isSelected ? (
              <span className="inline-flex items-center gap-1.5 text-gold font-medium">
                <CheckCircle2 className="w-4 h-4" />
                Currently selected for your booking
              </span>
            ) : (
              <span>
                Nightly rate:{' '}
                <strong className="text-ivory">
                  {formatBookingMoney(displayRate, currency)}
                </strong>
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 border border-white/15 text-ivory/70 hover:text-ivory hover:border-white/30 text-xs uppercase tracking-[0.15em] transition-colors cursor-pointer"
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
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-gold text-primary hover:bg-gold-light text-xs font-semibold uppercase tracking-[0.15em] transition-colors cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{isSelected ? 'Keep This Room' : 'Select This Room'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
