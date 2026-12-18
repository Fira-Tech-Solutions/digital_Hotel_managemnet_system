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

  const hotelName = hotel?.name || 'Melka Adama Hotel';

  const diningVenues = venues.filter((v) =>
    ['RESTAURANT_TABLE', 'BAR_TABLE', 'TERRACE'].includes(v.type)
  );

  const highlightedSpaces = Array.from(
    new Map(diningVenues.map((v) => [`${v.type}-${v.area || v.name}`, v])).values()
  ).slice(0, 4);

  return (
    <div className="bg-white text-[#162436]">
      <PageHero
        eyebrow="Restaurant, Bar & Lounge"
        title="Authentic Ethiopian & International Dining"
        subtitle={`Explore the live kitchen & bar menu of ${hotelName}, enjoy fresh morning breakfast service, or scan your table/room QR code to order directly.`}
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
        <section className="py-16 sm:py-24 px-6 bg-white border-t border-[#162436]/10">
          <div className="max-w-7xl mx-auto">
            <SectionHeader
              eyebrow="Dining & Lounge"
              title="Restaurant, Bar & Garden Terrace"
              subtitle="Live dining spaces synced with our property QR system."
            />
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {highlightedSpaces.map((space) => (
                <div
                  key={space.id}
                  className="rounded-2xl bg-[#F4F6F9] border border-[#162436]/15 overflow-hidden flex flex-col justify-between shadow-xs"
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
                      <h3 className="font-display text-lg text-[#162436] font-semibold mt-1 mb-2">
                        {space.area || space.name}
                      </h3>
                      <div className="flex flex-wrap gap-3 text-[#475569] text-xs">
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

      {/* Room Service & Stay CTA */}
      <section className="py-16 px-6 bg-[#F4F6F9] text-center border-t border-[#162436]/10">
        <div className="max-w-2xl mx-auto">
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#162436] mb-4">
            Breakfast, Group Catering &amp; Room Service
          </h2>
          <p className="text-[#475569] text-sm leading-relaxed mb-8">
            Staying in one of our 56 rooms or hosting a workshop opposite Aba Gadaa Conference Center? Reserve your stay or request custom banquet catering.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Button variant="primary" href="/booking">
              Book a Room
            </Button>
            <Button variant="secondary" href="/contact">
              Catering &amp; Table Inquiry
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
