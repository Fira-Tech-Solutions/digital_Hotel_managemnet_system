import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Phone,
  Mail,
  Star,
  Eye,
  CheckCircle2,
  Clock,
  X,
  Loader2,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { HomeOpeningCurtain } from '../components/HomeOpeningCurtain';
import { HeroCarousel } from '../components/HeroCarousel';
import { SectionHeader } from '../components/ui/SectionHeader';
import { Button } from '../components/ui/Button';
import { RoomDetailModal } from '../components/RoomDetailModal';
import {
  hotel as staticHotel,
  events,
  services as guestConvenienceGroups,
  testimonials,
  galleryImages,
} from '../data/siteData';
import { useHotel } from '../context/HotelContext';
import {
  formatETB,
  formatBookingMoney,
  createPublicInquiry,
  PublicRoomType,
} from '../lib/api';

const FALLBACK_ROOM_IMG =
  'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=800&q=80';

export default function HomePage() {
  const navigate = useNavigate();
  const { hotel, rooms, menuCategories, venues, menuAppUrl, galleryPhotos, loading } = useHotel();

  const [detailRoom, setDetailRoom] = useState<PublicRoomType | null>(null);

  // Direct inquiry modal state for Conference Room & Full-Package Event Hosting
  const [inquiryModal, setInquiryModal] = useState<{
    open: boolean;
    title: string;
    subject: string;
  } | null>(null);
  const [inqName, setInqName] = useState('');
  const [inqEmail, setInqEmail] = useState('');
  const [inqPhone, setInqPhone] = useState('');
  const [inqMessage, setInqMessage] = useState('');
  const [inqSubmitting, setInqSubmitting] = useState(false);
  const [inqSuccess, setInqSuccess] = useState<string | null>(null);
  const [inqError, setInqError] = useState<string | null>(null);

  const hotelName = hotel?.name || staticHotel.name;
  const totalRoomInventory = rooms.reduce((s, r) => s + (r.totalRoomsCount || 0), 0) || 55;
  const featuredRooms = rooms.slice(0, 3);
  const featuredDishes = menuCategories.flatMap((c) => c.items).slice(0, 4);
  const eventVenues = venues.filter((v) =>
    ['CONFERENCE_HALL', 'EVENT_AREA'].includes(v.type)
  );

  const previewGallery =
    galleryPhotos.length >= 4
      ? galleryPhotos.slice(0, 8)
      : [...galleryPhotos, ...galleryImages].slice(0, 8);

  const openEventInquiry = (title: string, subject: string) => {
    setInqSuccess(null);
    setInqError(null);
    setInquiryModal({ open: true, title, subject });
  };

  const handleEventInquirySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!inquiryModal) return;
    setInqSubmitting(true);
    setInqError(null);
    setInqSuccess(null);
    try {
      await createPublicInquiry({
        name: inqName.trim(),
        email: inqEmail.trim(),
        phone: inqPhone.trim() || undefined,
        subject: inquiryModal.subject,
        message: inqMessage.trim(),
        serviceType: 'CONCIERGE',
        source: 'HOME_EVENTS_MODAL',
      });
      setInqSuccess(
        'Your request has been sent directly to our Dembel View Front Desk and event coordinator team.'
      );
      setInqName('');
      setInqEmail('');
      setInqPhone('');
      setInqMessage('');
    } catch (err: any) {
      setInqError(err?.message || 'Unable to submit request. Please try again.');
    } finally {
      setInqSubmitting(false);
    }
  };

  return (
    <div className="bg-white text-[#0F172A]">
      <HomeOpeningCurtain />

      {/* Full-Bleed Horizontal Parallax Carousel */}
      <HeroCarousel />

      {/* 1. Asymmetric Editorial Introduction */}
      <section className="py-20 sm:py-28 px-6 bg-white">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-6">
            <div className="relative aspect-[4/3] lg:aspect-[5/6] rounded-2xl overflow-hidden border border-[#DCE2EA]">
              <img
                src="/images/hero/hero-twilight-entrance.jpg"
                alt={`${hotelName} exterior at Wenji Mazoria, Adama`}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#0F172A] leading-tight">
              Modern Comfort &amp; Seamless Event Hosting at Wenji Mazoria, Adama
            </h2>
            <p className="text-[#475569] text-sm sm:text-base leading-relaxed">
              {hotel?.description || staticHotel.description}
            </p>

            {/* Hairline architectural property specifications */}
            <div className="border-t border-[#DCE2EA] divide-y divide-[#DCE2EA]">
              <div className="py-3.5 flex items-center justify-between gap-4 text-sm">
                <span className="text-[#475569]">Location</span>
                <span className="font-semibold text-[#0F172A] text-right">
                  Wenji Mazoria, Kebele 09 (~1.5 km from Galma Abba Gadaa)
                </span>
              </div>
              <div className="py-3.5 flex items-center justify-between gap-4 text-sm">
                <span className="text-[#475569]">Guest Accommodation</span>
                <span className="font-semibold text-[#0F172A] tabular-nums">
                  {totalRoomInventory} Balcony Rooms &amp; Suites
                </span>
              </div>
              <div className="py-3.5 flex items-center justify-between gap-4 text-sm">
                <span className="text-[#475569]">Check-In and Check-Out</span>
                <span className="font-semibold text-[#0F172A] tabular-nums">
                  14:00 Arrival | 11:00 Departure (Age 18+)
                </span>
              </div>
              <div className="py-3.5 flex items-center justify-between gap-4 text-sm">
                <span className="text-[#475569]">Guest Essentials</span>
                <span className="font-semibold text-[#0F172A] text-right">
                  24-Hour Front Desk, Elevator &amp; Free Private Parking
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Button variant="gold" href="/booking">
                Book Your Stay
              </Button>
              <Button variant="secondary" href="/about">
                Property Overview
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Rooms & Suites Showcase */}
      <section className="py-20 sm:py-28 px-6 bg-[#F4F6F9] border-y border-[#DCE2EA]">
        <div className="max-w-7xl mx-auto">
          <SectionHeader
            title="55 Balcony Rooms & Suites"
            subtitle="Live room inventory across Standard Single Rooms, Standard Double Rooms with Balcony, and Deluxe Double Rooms with Mini-Bar in dual ETB and USD rates."
          />

          {loading && rooms.length === 0 ? (
            <div className="grid md:grid-cols-3 gap-8">
              {[1, 2, 3].map((i) => (
                <div key={i} className="rounded-2xl bg-white border border-[#DCE2EA] overflow-hidden">
                  <div className="aspect-[4/3] bg-[#DCE2EA]/60" />
                  <div className="p-6 space-y-3">
                    <div className="h-5 bg-[#DCE2EA]/60 rounded w-2/3" />
                    <div className="h-4 bg-[#DCE2EA]/40 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid md:grid-cols-3 gap-8">
              {featuredRooms.map((room) => (
                <div
                  key={room.id}
                  className="group rounded-2xl bg-white border border-[#DCE2EA] hover:border-[#274060]/50 transition-colors overflow-hidden flex flex-col h-full"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#162436]">
                    <img
                      src={room.images?.[0] || FALLBACK_ROOM_IMG}
                      alt={room.name}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                    <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
                      <span className="px-2.5 py-1 rounded-md bg-[#162436]/90 text-[11px] text-white font-semibold tabular-nums">
                        {room.availableRoomsCount} of {room.totalRoomsCount} ready
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDetailRoom(room)}
                      className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-[#0F172A] hover:bg-[#162436] hover:text-white text-[11px] font-semibold shadow-sm transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" /> Quick View
                    </button>
                  </div>

                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-display text-xl sm:text-2xl text-[#0F172A] font-semibold mb-1.5">
                        {room.name}
                      </h3>
                      <p className="text-[#475569] text-xs font-medium mb-3 tabular-nums">
                        {room.bedType || 'Queen / Double'} | Up to {room.maxCapacity} Guests
                        {room.sizeSqm ? ` | ${room.sizeSqm} m²` : ''}
                      </p>
                      <p className="text-[#475569] text-sm leading-relaxed mb-4 line-clamp-2">
                        {room.description}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-[#DCE2EA] flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[#162436] font-display text-lg font-bold block leading-tight tabular-nums">
                          {formatETB(room.basePrice)}
                          <span className="text-[#475569] text-xs font-sans font-normal">/night</span>
                        </span>
                        {room.usdBasePrice && (
                          <span className="text-[11px] text-[#274060] font-medium tabular-nums">
                            International: {formatBookingMoney(room.usdBasePrice, 'USD')}
                          </span>
                        )}
                      </div>
                      <Link
                        to={`/booking?roomTypeId=${encodeURIComponent(room.id)}`}
                        className="inline-flex items-center px-4 py-2 rounded-lg bg-[#C26D1F] text-white hover:bg-[#162436] text-xs font-semibold uppercase tracking-wider transition-colors"
                      >
                        Reserve
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="text-center mt-12">
            <Button variant="secondary" href="/rooms">
              View All Room Tiers
            </Button>
          </div>
        </div>
      </section>

      {/* 3. Alternating Editorial Split: Restaurant, Bar & Lounge */}
      <section className="py-20 sm:py-24 px-6 bg-white">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          <div className="lg:col-span-6">
            <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#DCE2EA]">
              <img
                src={
                  featuredDishes[0]?.imageUrl ||
                  'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1000&q=80'
                }
                alt="Restaurant, Bar and Lounge dining at Dembel View International Hotel"
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F172A]">
              Restaurant, Bar &amp; Lounge
            </h2>
            <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
              On-site restaurant serving fresh Ethiopian breakfast and international cuisine, an evening bar and lounge, Ethiopian coffee ceremonies, and convenient QR table or 24-hour room service.
            </p>

            {featuredDishes.length > 0 && (
              <div className="border-t border-[#DCE2EA] divide-y divide-[#DCE2EA]">
                {featuredDishes.map((dish) => (
                  <div key={dish.id} className="py-3 flex items-baseline justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A]">{dish.name}</p>
                      <p className="text-xs text-[#475569] line-clamp-1">{dish.description}</p>
                    </div>
                    <span className="text-sm font-semibold text-[#162436] tabular-nums shrink-0">
                      {formatETB(dish.price)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              <Button variant="primary" href="/dining">
                Dining Overview
              </Button>
              <a
                href={menuAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#C26D1F] text-[#C26D1F] hover:bg-[#C26D1F] hover:text-white text-xs font-semibold tracking-[0.1em] uppercase transition-colors"
              >
                <span>Open Digital Menu</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Alternating Editorial Split: Conference Room & Full-Package Event Hosting */}
      <section className="py-20 sm:py-24 px-6 bg-[#F4F6F9] border-y border-[#DCE2EA]">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1 space-y-5">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F172A]">
              Conference Room &amp; Full-Package Event Hosting
            </h2>
            <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
              Dedicated meeting and conference halls at Wenji Mazoria hosting daily workshops, seminars, corporate trainings, and full-package event and catering deliveries across Adama.
            </p>

            <div className="border-t border-[#DCE2EA] divide-y divide-[#DCE2EA]">
              {(eventVenues.length > 0
                ? eventVenues.slice(0, 3).map((v) => ({
                    name: v.name,
                    meta: v.capacity ? `Capacity up to ${v.capacity} guests` : 'Multi-purpose setup',
                  }))
                : events.flatMap((e) =>
                    e.venues.slice(0, 1).map((label) => ({
                      name: e.name,
                      meta: label,
                    }))
                  )
              ).map((hall) => (
                <div key={hall.name} className="py-3 flex items-baseline justify-between gap-4">
                  <span className="text-sm font-semibold text-[#0F172A]">{hall.name}</span>
                  <span className="text-xs text-[#475569] tabular-nums">{hall.meta}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Button
                variant="gold"
                onClick={() =>
                  openEventInquiry(
                    'Conference & Full-Package Event Quote',
                    'Conference Room & Event Catering Inquiry'
                  )
                }
              >
                Request Event Quote
              </Button>
              <Button variant="secondary" href="/events">
                Halls &amp; Event Hosting
              </Button>
            </div>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2">
            <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#DCE2EA]">
              <img
                src="https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=1000&q=80"
                alt="Dembel View International Hotel conference room and event hall"
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5. Business & Guest Essentials */}
      <section className="py-16 sm:py-20 px-6 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="font-display text-3xl font-semibold text-[#0F172A]">
                Business &amp; Guest Essentials
              </h2>
              <p className="text-sm text-[#475569] mt-2 max-w-xl">
                24-hour front desk, free high-speed Wi-Fi, free private on-site parking, elevator access, business center, laundry service, and luggage storage.
              </p>
            </div>
            <Button variant="secondary" href="/services">
              All Guest Services
            </Button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 border-t border-[#DCE2EA] pt-8">
            {guestConvenienceGroups.map((group) => (
              <div key={group.category} className="space-y-3">
                <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                  {group.category}
                </h3>
                <ul className="space-y-2">
                  {group.items.map((it) => (
                    <li key={it} className="flex items-start gap-2 text-xs text-[#475569]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#C26D1F] shrink-0 mt-0.5" />
                      <span>{it}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Guest Perspectives */}
      <section className="py-20 sm:py-24 px-6 bg-[#162436] text-white">
        <div className="max-w-7xl mx-auto">
          <SectionHeader title="Guest Perspectives" light />
          <div className="grid md:grid-cols-3 gap-10 border-t border-white/15 pt-10">
            {testimonials.map((t, i) => (
              <div key={i} className="flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="flex gap-1">
                    {Array.from({ length: t.rating }).map((_, j) => (
                      <Star key={j} className="w-3.5 h-3.5 fill-[#C26D1F] text-[#C26D1F]" />
                    ))}
                  </div>
                  <p className="text-white/85 text-sm leading-relaxed">
                    &ldquo;{t.text}&rdquo;
                  </p>
                </div>
                <div className="pt-4 border-t border-white/10">
                  <p className="text-[#E89B4B] text-sm font-semibold">{t.author}</p>
                  <p className="text-white/65 text-xs">{t.location}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Property Gallery */}
      <section className="py-20 sm:py-24 px-6 bg-white">
        <div className="max-w-7xl mx-auto">
          <SectionHeader
            title="Inside Dembel View International Hotel"
            subtitle="55 balcony rooms, restaurant & bar lounge, conference & event halls, and guest essentials at Wenji Mazoria."
          />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {previewGallery.map((img, i) => (
              <Link
                key={i}
                to="/gallery"
                className="group relative aspect-square rounded-xl overflow-hidden border border-[#DCE2EA]"
              >
                <img
                  src={img.src}
                  alt={img.alt}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-[#162436]/0 group-hover:bg-[#162436]/35 transition-colors duration-200" />
                <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-[#162436]/90 text-[11px] text-white font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                  {img.category}
                </span>
              </Link>
            ))}
          </div>
          <div className="text-center mt-10">
            <Button variant="secondary" href="/gallery">
              View Full Gallery
            </Button>
          </div>
        </div>
      </section>

      {/* 8. Location & Direct Reservations */}
      <section className="py-16 px-6 bg-[#F4F6F9] border-t border-[#DCE2EA]">
        <div className="max-w-7xl mx-auto rounded-2xl bg-white border border-[#DCE2EA] p-8 sm:p-12 grid md:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F172A]">
              Plan Your Stay at Dembel View International Hotel
            </h2>
            <div className="space-y-2.5 text-sm text-[#475569]">
              <p className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#C26D1F] shrink-0 mt-0.5" />
                <span>{hotel?.address || staticHotel.address} (~1.5 km from Galma Abba Gadaa)</span>
              </p>
              <p className="flex items-center gap-2.5 tabular-nums">
                <Phone className="w-4 h-4 text-[#C26D1F] shrink-0" />
                <span>{hotel?.contactPhone || `${staticHotel.phone} / ${staticHotel.secondaryPhone}`}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#C26D1F] shrink-0" />
                <span>{hotel?.contactEmail || staticHotel.email}</span>
              </p>
              <p className="flex items-center gap-2.5 tabular-nums">
                <Clock className="w-4 h-4 text-[#C26D1F] shrink-0" />
                <span>Check-in 14:00 | Check-out 11:00 | 24-Hour Front Desk | Minimum Age 18+</span>
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row md:flex-col lg:flex-row gap-3 md:justify-end">
            <Button variant="gold" size="lg" href="/booking">
              Reserve a Room
            </Button>
            <Button variant="secondary" size="lg" href="/booking/lookup">
              Find My Booking
            </Button>
          </div>
        </div>
      </section>

      {/* Instant Room Detail Modal */}
      <RoomDetailModal
        room={detailRoom}
        onClose={() => setDetailRoom(null)}
        actionLabel="Book This Room"
        onSelectRoom={(roomId) => navigate(`/booking?roomTypeId=${encodeURIComponent(roomId)}`)}
        cancellationPolicy={hotel?.defaultCancellationPolicy || undefined}
      />

      {/* Direct Event & Conference Inquiry Modal */}
      {inquiryModal?.open && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-[#162436]/75 backdrop-blur-sm animate-fadeIn"
          onClick={() => setInquiryModal(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-[#DCE2EA] shadow-2xl overflow-hidden animate-scaleIn"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 bg-[#162436] text-white">
              <div>
                <p className="text-xs text-[#E89B4B] font-medium">Dembel View Events &amp; Front Desk</p>
                <h3 className="font-display text-xl font-semibold">{inquiryModal.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setInquiryModal(null)}
                className="p-1.5 rounded-lg text-white/70 hover:text-white cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEventInquirySubmit} className="p-6 space-y-4">
              {inqSuccess && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{inqSuccess}</span>
                </div>
              )}
              {inqError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{inqError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#162436] mb-1">Full Name / Organization</label>
                <input
                  type="text"
                  required
                  value={inqName}
                  onChange={(e) => setInqName(e.target.value)}
                  placeholder="Abebe Bikila / Organization"
                  className="w-full rounded-xl bg-[#F4F6F9] border border-[#DCE2EA] px-4 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:border-[#274060]"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#162436] mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={inqEmail}
                    onChange={(e) => setInqEmail(e.target.value)}
                    placeholder="guest@example.com"
                    className="w-full rounded-xl bg-[#F4F6F9] border border-[#DCE2EA] px-4 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:border-[#274060]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#162436] mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={inqPhone}
                    onChange={(e) => setInqPhone(e.target.value)}
                    placeholder="+251 9..."
                    className="w-full rounded-xl bg-[#F4F6F9] border border-[#DCE2EA] px-4 py-2.5 text-sm text-[#0F172A] tabular-nums focus:outline-none focus:border-[#274060]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#162436] mb-1">
                  Preferred Date, Delegates &amp; Catering Needs
                </label>
                <textarea
                  rows={3}
                  required
                  value={inqMessage}
                  onChange={(e) => setInqMessage(e.target.value)}
                  placeholder="Event date, estimated delegates/guests, workshop setup, and catering delivery needs..."
                  className="w-full rounded-xl bg-[#F4F6F9] border border-[#DCE2EA] px-4 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:border-[#274060] resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setInquiryModal(null)}
                  className="px-4 py-2.5 rounded-xl border border-[#DCE2EA] text-xs font-semibold text-[#162436] hover:bg-[#F4F6F9] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={inqSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C26D1F] hover:bg-[#162436] text-white text-xs font-semibold tracking-wider uppercase transition-colors cursor-pointer disabled:opacity-50"
                >
                  {inqSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Send Request</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
