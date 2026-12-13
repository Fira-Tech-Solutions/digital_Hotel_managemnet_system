import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Phone, Star, ChevronRight } from 'lucide-react';
import ScrollRevealHero from '../components/ScrollRevealHero';
import { SectionHeader } from '../components/ui/SectionHeader';
import { Button } from '../components/ui/Button';
import { wellnessServices, experiences, events, testimonials, galleryImages } from '../data/siteData';
import { useHotel } from '../context/HotelContext';
import { formatETB } from '../lib/api';

const FALLBACK_ROOM_IMG = 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=800&q=80';

export default function HomePage() {
  const { hotel, rooms, menuCategories, galleryPhotos } = useHotel();

  const hotelName = hotel?.name || 'Adama Hotel';
  const featuredRooms = rooms.slice(0, 3);
  const featuredDishes = menuCategories.flatMap((c) => c.items).slice(0, 3);
  const featuredExperiences = experiences.slice(0, 3);

  const previewGallery =
    galleryPhotos.length >= 4
      ? galleryPhotos.slice(0, 8)
      : [...galleryPhotos, ...galleryImages].slice(0, 8);

  return (
    <div>
      {/* Hero */}
      <ScrollRevealHero
        framePath="/hero_frames"
        framePrefix="ezgif-frame-"
        frameCount={176}
        framePadding={3}
        frameExt="jpg"
        scrollHeight={450}
        overlays={[
          { text: hotelName.toUpperCase(), range: [0, 0.22], position: 'center', style: 'headline', instant: true },
          { text: 'An estate at the edge of the Rift Valley', range: [0, 0.22], position: 'lower-subline', style: 'subline', instant: true },

          { text: 'Nestled among ancient acacia trees', range: [0.18, 0.38], position: 'mid-left', style: 'subline' },
          { text: 'Where the land meets the sky', range: [0.22, 0.42], position: 'bottom-right', style: 'eyebrow' },

          { text: `${rooms.reduce((s, r) => s + (r.totalRoomsCount || 0), 0) || 12} Rooms & Suites of Distinction`, range: [0.35, 0.55], position: 'mid-right', style: 'subline' },
          { text: 'Handcrafted interiors, panoramic views', range: [0.38, 0.58], position: 'top-left', style: 'eyebrow' },

          { text: 'Farm-to-Table Dining', range: [0.5, 0.68], position: 'mid-left', style: 'subline' },
          { text: 'Authentic Ethiopian & International Cuisine', range: [0.52, 0.7], position: 'bottom-right', style: 'eyebrow' },

          { text: 'The Rift Valley Wellness Sanctuary', range: [0.62, 0.8], position: 'mid-right', style: 'subline' },
          { text: 'Restore · Rejuvenate · Renew', range: [0.65, 0.82], position: 'top-left', style: 'eyebrow' },

          { text: 'Your Story Begins Here', range: [0.78, 0.95], position: 'center', style: 'headline' },
          { text: 'Book Your Stay', range: [0.82, 0.95], position: 'lower-button', style: 'button' },
        ]}
      />

      {/* Hotel Introduction */}
      <section className="py-24 sm:py-32 px-6">
        <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-12 md:gap-20 items-center">
          <div className="relative aspect-[4/5] overflow-hidden">
            <img
              src={hotel?.logoUrl || featuredRooms[0]?.images?.[0] || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800&q=80'}
              alt={`${hotelName} exterior`}
              className="w-full h-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-primary/40 to-transparent" />
          </div>
          <div>
            <p className="text-gold text-[10px] sm:text-xs font-semibold tracking-[0.3em] uppercase mb-4">
              The Art of Hospitality
            </p>
            <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold text-ivory leading-tight mb-6">
              A Place Designed for Extraordinary Stays
            </h2>
            <div className="w-16 h-[1px] bg-gold/30 mb-6" />
            <p className="text-ivory/50 text-sm sm:text-base font-light leading-relaxed mb-4">
              {hotel?.description ||
                'A sanctuary of refined elegance offering luxury suites, curated culinary journeys, and attentive hospitality.'}
            </p>
            <p className="text-ivory/50 text-sm sm:text-base font-light leading-relaxed mb-8">
              Every detail has been considered, every comfort anticipated. From instant room reservations to table-side digital dining, our team ensures your stay transcends the ordinary.
            </p>
            <Button variant="secondary" href="/about">
              Discover Our Story <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </div>
      </section>

      {/* Rooms & Suites (from API) */}
      <section className="py-24 sm:py-32 px-6 bg-surface/50">
        <div className="max-w-7xl mx-auto">
          <SectionHeader
            eyebrow="Accommodation"
            title="Rooms & Suites"
            subtitle="Live room availability and rates directly from our reservations desk."
          />
          <div className="grid md:grid-cols-3 gap-8">
            {featuredRooms.map((room) => (
              <Link key={room.id} to={`/rooms/${room.id}`} className="group">
                <div className="relative aspect-[3/4] overflow-hidden mb-5">
                  <img
                    src={room.images?.[0] || FALLBACK_ROOM_IMG}
                    alt={room.name}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-primary/60 via-transparent to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
                    <span className="text-[10px] text-gold font-semibold tracking-[0.2em] uppercase">
                      {room.name.toLowerCase().includes('suite') ? 'Suite' : 'Room'}
                    </span>
                    <span className="text-[10px] text-emerald-300 font-medium">
                      {room.availableRoomsCount} ready
                    </span>
                  </div>
                </div>
                <h3 className="font-display text-xl sm:text-2xl text-ivory font-semibold mb-2 group-hover:text-gold transition-colors">
                  {room.name}
                </h3>
                <p className="text-ivory/40 text-xs mb-3">
                  {room.bedType || 'King'} · {room.maxCapacity} Guests
                  {room.sizeSqm ? ` · ${room.sizeSqm} m²` : ''}
                </p>
                <p className="text-ivory/50 text-sm font-light leading-relaxed mb-4 line-clamp-2">
                  {room.description}
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-gold font-display text-lg">
                    From {formatETB(room.basePrice)}
                    <span className="text-ivory/30 text-xs font-sans">/night</span>
                  </span>
                  <span className="text-[10px] text-ivory/40 tracking-[0.15em] uppercase flex items-center gap-1 group-hover:text-gold transition-colors">
                    Explore <ChevronRight className="w-3 h-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
          <div className="text-center mt-12">
            <Button variant="secondary" href="/rooms">
              View All Rooms
            </Button>
          </div>
        </div>
      </section>

      {/* Dining Highlights (from Live Menu API) */}
      <section className="py-24 sm:py-32 px-6">
        <div className="max-w-7xl mx-auto">
          <SectionHeader
            eyebrow="Culinary"
            title="The Dining Experience"
            subtitle="Signature dishes crafted daily in our kitchen and synced live."
          />
          <div className="grid md:grid-cols-3 gap-8">
            {featuredDishes.map((dish) => (
              <Link key={dish.id} to="/dining#live-menu" className="group">
                <div className="relative aspect-[4/3] overflow-hidden mb-5">
                  <img
                    src={dish.imageUrl || 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800&q=80'}
                    alt={dish.name}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-primary/60 via-transparent to-transparent" />
                  <div className="absolute top-4 left-4">
                    <span className="px-3 py-1 bg-primary/60 backdrop-blur-sm text-[10px] text-gold font-semibold tracking-[0.15em] uppercase">
                      {dish.isChefSpecial ? "Chef's Special" : 'Kitchen Selection'}
                    </span>
                  </div>
                </div>
                <div className="flex items-baseline justify-between gap-2 mb-2">
                  <h3 className="font-display text-xl sm:text-2xl text-ivory font-semibold group-hover:text-gold transition-colors">
                    {dish.name}
                  </h3>
                  <span className="text-gold font-mono text-sm shrink-0">
                    {formatETB(dish.price)}
                  </span>
                </div>
                <p className="text-ivory/50 text-sm font-light leading-relaxed line-clamp-2">
                  {dish.description}
                </p>
              </Link>
            ))}
          </div>
          <div className="text-center mt-12">
            <Button variant="secondary" href="/dining#live-menu">
              Explore Full Menu
            </Button>
          </div>
        </div>
      </section>

      {/* Wellness */}
      <section className="py-24 sm:py-32 px-6 bg-surface/50">
        <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-12 md:gap-20 items-center">
          <div className="order-2 md:order-1">
            <p className="text-gold text-[10px] sm:text-xs font-semibold tracking-[0.3em] uppercase mb-4">
              Wellness &amp; Spa
            </p>
            <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold text-ivory leading-tight mb-6">
              Restore. Rebalance. Renew.
            </h2>
            <div className="w-16 h-[1px] bg-gold/30 mb-6" />
            <p className="text-ivory/50 text-sm sm:text-base font-light leading-relaxed mb-6">
              Our wellness sanctuary offers a comprehensive range of treatments designed to nurture body and soul.
            </p>
            <div className="space-y-3 mb-8">
              {wellnessServices[0].services.slice(0, 3).map((service) => (
                <div key={service.name} className="flex items-center justify-between py-3 border-b border-white/5">
                  <div>
                    <p className="text-ivory text-sm font-medium">{service.name}</p>
                    <p className="text-ivory/30 text-xs">{service.duration}</p>
                  </div>
                  <span className="text-gold text-sm">{service.price > 0 ? formatETB(service.price) : 'Complimentary'}</span>
                </div>
              ))}
            </div>
            <Button variant="secondary" href="/wellness">
              Discover Wellness
            </Button>
          </div>
          <div className="order-1 md:order-2 relative aspect-[3/4] overflow-hidden">
            <img
              src="https://images.unsplash.com/photo-1544161515-4ab6ce6db85b?w=800&q=80"
              alt="Spa treatment"
              className="w-full h-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-primary/40 to-transparent" />
          </div>
        </div>
      </section>

      {/* Experiences */}
      <section className="py-24 sm:py-32 px-6">
        <div className="max-w-7xl mx-auto">
          <SectionHeader
            eyebrow="Curated"
            title="Experiences"
            subtitle="Bespoke moments crafted to create lasting memories."
          />
          <div className="grid md:grid-cols-3 gap-8">
            {featuredExperiences.map((exp) => (
              <Link key={exp.id} to={`/experiences/${exp.id}`} className="group">
                <div className="relative aspect-[4/3] overflow-hidden mb-5">
                  <img
                    src={exp.image}
                    alt={exp.name}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-primary/60 via-transparent to-transparent" />
                  <div className="absolute top-4 left-4">
                    <span className="px-3 py-1 bg-primary/60 backdrop-blur-sm text-[10px] text-gold font-semibold tracking-[0.15em] uppercase">
                      {exp.category}
                    </span>
                  </div>
                </div>
                <h3 className="font-display text-xl sm:text-2xl text-ivory font-semibold mb-2 group-hover:text-gold transition-colors">
                  {exp.name}
                </h3>
                <p className="text-ivory/40 text-xs mb-3">{exp.duration}</p>
                <p className="text-ivory/50 text-sm font-light leading-relaxed line-clamp-2">
                  {exp.description}
                </p>
              </Link>
            ))}
          </div>
          <div className="text-center mt-12">
            <Button variant="secondary" href="/experiences">
              All Experiences
            </Button>
          </div>
        </div>
      </section>

      {/* Events */}
      <section className="py-24 sm:py-32 px-6 bg-surface/50">
        <div className="max-w-7xl mx-auto">
          <SectionHeader
            eyebrow="Celebrations"
            title="Events & Meetings"
            subtitle="Extraordinary venues for extraordinary occasions."
          />
          <div className="grid md:grid-cols-3 gap-8">
            {events.map((event) => (
              <div
                key={event.id}
                className="bg-primary border border-white/5 p-8 hover:border-gold/20 transition-colors duration-300"
              >
                <h3 className="font-display text-xl sm:text-2xl text-ivory font-semibold mb-4">
                  {event.name}
                </h3>
                <p className="text-ivory/50 text-sm font-light leading-relaxed mb-6">
                  {event.description}
                </p>
                <ul className="space-y-2 mb-6">
                  {event.venues.slice(0, 3).map((v) => (
                    <li key={v} className="text-ivory/30 text-xs flex items-center gap-2">
                      <MapPin className="w-3 h-3 text-gold/60" /> {v}
                    </li>
                  ))}
                </ul>
                <Link
                  to="/events"
                  className="text-[10px] text-gold tracking-[0.15em] uppercase font-semibold hover:text-gold-light transition-colors flex items-center gap-1"
                >
                  Plan Your Event <ChevronRight className="w-3 h-3" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-24 sm:py-32 px-6">
        <div className="max-w-4xl mx-auto">
          <SectionHeader eyebrow="Guest Voices" title="What Our Guests Say" />
          <div className="grid md:grid-cols-3 gap-8">
            {testimonials.map((t, i) => (
              <div key={i} className="bg-surface/50 border border-white/5 p-6 sm:p-8">
                <div className="flex gap-1 mb-4">
                  {Array.from({ length: t.rating }).map((_, j) => (
                    <Star key={j} className="w-3 h-3 fill-gold text-gold" />
                  ))}
                </div>
                <p className="text-ivory/60 text-sm font-light leading-relaxed italic mb-6">
                  "{t.text}"
                </p>
                <div>
                  <p className="text-ivory text-sm font-medium">{t.author}</p>
                  <p className="text-ivory/30 text-xs">{t.location}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Gallery Preview */}
      <section className="py-24 sm:py-32 px-6 bg-surface/50">
        <div className="max-w-7xl mx-auto">
          <SectionHeader
            eyebrow="Gallery"
            title="Visual Journey"
            subtitle={`Glimpses of the ${hotelName} experience.`}
          />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {previewGallery.map((img, i) => (
              <Link
                key={`${img.src}-${i}`}
                to="/gallery"
                className={`relative overflow-hidden group ${i === 0 || i === 5 ? 'md:col-span-2 md:row-span-2' : ''}`}
              >
                <img
                  src={img.src}
                  alt={img.alt}
                  className={`w-full object-cover transition-transform duration-700 group-hover:scale-105 ${i === 0 || i === 5 ? 'aspect-square' : 'aspect-[4/3]'}`}
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-primary/0 group-hover:bg-primary/20 transition-colors duration-300" />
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

      {/* Location (from Hotel Settings API) */}
      <section className="py-24 sm:py-32 px-6">
        <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-12 items-center">
          <div>
            <p className="text-gold text-[10px] sm:text-xs font-semibold tracking-[0.3em] uppercase mb-4">
              Location
            </p>
            <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold text-ivory leading-tight mb-6">
              Find Us
            </h2>
            <div className="w-16 h-[1px] bg-gold/30 mb-6" />
            <div className="space-y-4 text-ivory/50 text-sm font-light">
              <p className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-gold mt-0.5 shrink-0" />
                {hotel?.address || 'Adama, Ethiopia'}
              </p>
              <p className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-gold shrink-0" />
                {hotel?.contactPhone || '+251-22-111-0000'}
              </p>
              <p className="flex items-center gap-3">
                <span className="w-4 h-4 text-gold shrink-0 text-center text-xs">✦</span>
                {hotel?.contactEmail || 'info@adama-hotel.com'}
              </p>
            </div>
            <Button variant="secondary" href="/contact" className="mt-8">
              Contact Us
            </Button>
          </div>
          <div className="aspect-[4/3] bg-surface border border-white/5 overflow-hidden relative">
            <img
              src={featuredRooms[0]?.images?.[0] || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800&q=80'}
              alt={hotelName}
              className="w-full h-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-primary via-transparent to-transparent" />
            <div className="absolute bottom-5 left-5">
              <p className="text-[10px] uppercase tracking-[0.2em] text-gold">{hotelName}</p>
              <p className="text-xs text-ivory/80 mt-0.5">{hotel?.address || 'Adama, Ethiopia'}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Booking CTA */}
      <section className="py-24 sm:py-32 px-6 bg-forest text-center">
        <div className="max-w-2xl mx-auto">
          <p className="text-gold text-[10px] sm:text-xs font-semibold tracking-[0.3em] uppercase mb-4">
            Reservations
          </p>
          <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold text-ivory leading-tight mb-6">
            Book Your Stay
          </h2>
          <p className="text-ivory/50 text-sm sm:text-base font-light leading-relaxed mb-10">
            Begin your journey at {hotelName}. Select your dates, choose your room, and let us prepare an unforgettable experience.
          </p>
          <Button variant="primary" href="/booking" size="lg">
            Reserve Now
          </Button>
        </div>
      </section>
    </div>
  );
}
