import { MapPin, ExternalLink, UtensilsCrossed } from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { SectionHeader } from '../components/ui/SectionHeader';
import { Button } from '../components/ui/Button';
import { useHotel } from '../context/HotelContext';

const DINING_VENUE_IMAGES: Record<string, string> = {
  RESTAURANT_TABLE: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800&q=80',
  BAR_TABLE: 'https://images.unsplash.com/photo-1470337458703-46ad1756a187?w=800&q=80',
  TERRACE: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800&q=80',
};

export default function DiningPage() {
  const { venues, menuAppUrl, hotel } = useHotel();

  const hotelName = hotel?.name || 'Dembel View International Hotel';

  const diningVenues = venues.filter((v) =>
    ['RESTAURANT_TABLE', 'BAR_TABLE', 'TERRACE'].includes(v.type)
  );

  const highlightedSpaces = Array.from(
    new Map(diningVenues.map((v) => [`${v.type}-${v.area || v.name}`, v])).values()
  ).slice(0, 4);

  return (
    <div className="bg-white text-[#0F172A]">
      <PageHero
        eyebrow="Restaurant, Bar & Lounge"
        title="Ethiopian & International Dining"
        subtitle={`Explore the live kitchen & bar menu of ${hotelName}, enjoy fresh Ethiopian & continental breakfast, evening bar & lounge drinks, or scan your table/room QR code to order directly.`}
        image="https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1200&q=80"
      >
        <div className="flex flex-wrap items-center gap-3 mt-7">
          <a
            href={menuAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C26D1F] text-white text-xs font-bold tracking-[0.14em] uppercase hover:bg-white hover:text-[#162436] transition-colors shadow-md"
          >
            <UtensilsCrossed className="w-3.5 h-3.5" />
            <span>Explore Menu &amp; Order</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </PageHero>

      {/* Dining Spaces from DB */}
      {highlightedSpaces.length > 0 && (
        <section className="py-16 sm:py-24 px-6 bg-white border-t border-[#DCE2EA]">
          <div className="max-w-7xl mx-auto">
            <SectionHeader
              eyebrow="Dining & Lounge"
              title="Main Restaurant & Evening Bar Lounge"
              subtitle="Live dining spaces synced with our property QR ordering system."
            />
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {highlightedSpaces.map((space) => (
                <div
                  key={space.id}
                  className="rounded-2xl bg-[#F4F6F9] border border-[#DCE2EA] overflow-hidden flex flex-col justify-between shadow-xs"
                >
                  <div>
                    <div className="relative aspect-[4/3] overflow-hidden">
                      <img
                        src={
                          DINING_VENUE_IMAGES[space.type] ||
                          'https://images.unsplash.com/photo-1559339352-11d035aa65de?w=800&q=80'
                        }
                        alt={space.area || space.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    </div>
                    <div className="p-5">
                      <span className="text-[10px] text-[#C26D1F] font-semibold tracking-[0.2em] uppercase">
                        {space.type.replace(/_/g, ' ')}
                      </span>
                      <h3 className="font-display text-lg text-[#0F172A] font-semibold mt-1 mb-2">
                        {space.area || space.name}
                      </h3>
                      <div className="flex flex-wrap gap-3 text-[#475569] text-xs tabular-nums">
                        {space.floor != null && (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#C26D1F]" /> Floor {space.floor}
                          </span>
                        )}
                        {space.capacity != null && <span>Up to {space.capacity} guests</span>}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Room Service & Full-Package Event Catering CTA */}
      <section className="py-16 px-6 bg-[#F4F6F9] text-center border-t border-[#DCE2EA]">
        <div className="max-w-2xl mx-auto">
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F172A] mb-4">
            Breakfast, Room Service &amp; Event Catering
          </h2>
          <p className="text-[#475569] text-sm leading-relaxed mb-8">
            Staying in one of our 55 balcony rooms or organizing a daily workshop or full-package catering delivery in Adama? Reserve your stay or connect with our events &amp; kitchen team.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Button variant="gold" href="/booking">
              Book a Room
            </Button>
            <Button variant="secondary" href="/events">
              Conference &amp; Catering Inquiry
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
