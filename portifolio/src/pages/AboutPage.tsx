import { PageHero } from '../components/ui/PageHero';
import { SectionHeader } from '../components/ui/SectionHeader';
import { useHotel } from '../context/HotelContext';

export default function AboutPage() {
  const { hotel, rooms, menuCategories } = useHotel();
  const hotelName = hotel?.name || 'Adama Hotel';
  const totalMenuItems = menuCategories.reduce((sum, c) => sum + c.items.length, 0);
  const totalRooms = rooms.reduce((sum, r) => sum + (r.totalRoomsCount || 0), 0);

  return (
    <div>
      <PageHero
        eyebrow="About"
        title={`Welcome to ${hotelName}`}
        subtitle={hotel?.address || 'A legacy of extraordinary hospitality.'}
        image={hotel?.logoUrl || rooms[0]?.images?.[0] || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1200&q=80'}
      />

      <section className="py-24 sm:py-32 px-6">
        <div className="max-w-4xl mx-auto">
          <SectionHeader eyebrow="Philosophy" title="The Art of Extraordinary Hospitality" />
          <div className="space-y-6 text-ivory/50 text-sm sm:text-base font-light leading-relaxed">
            <p>
              {hotel?.description ||
                `${hotelName} was born from a singular vision: to create a sanctuary where luxury is not merely observed, but genuinely felt.`}
            </p>
            <p>
              Located at {hotel?.address || 'Adama, Ethiopia'}, our property combines heritage hospitality with contemporary comfort, direct online reservations, curated culinary dining, and attentive guest concierge service.
            </p>
          </div>
        </div>
      </section>

      <section className="py-24 sm:py-32 px-6 bg-surface/50">
        <div className="max-w-7xl mx-auto grid md:grid-cols-3 gap-8 text-center">
          {[
            { number: `${rooms.length || 3}`, label: 'Signature Room Categories' },
            { number: `${totalRooms || 8}+`, label: 'Luxury Rooms & Suites' },
            { number: `${totalMenuItems || 13}+`, label: 'Chef Culinary Creations' },
          ].map((stat) => (
            <div key={stat.label}>
              <p className="font-display text-4xl sm:text-5xl text-gold font-semibold mb-2">{stat.number}</p>
              <p className="text-ivory/40 text-sm">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="py-24 sm:py-32 px-6">
        <div className="max-w-4xl mx-auto">
          <SectionHeader eyebrow="Values" title="What We Stand For" />
          <div className="grid sm:grid-cols-2 gap-8">
            {[
              { title: 'Exceptional Service', desc: 'Anticipating needs before they arise, delivering with warmth and genuine care.' },
              { title: 'Attention to Detail', desc: 'Every element considered, from thread count to turndown amenities.' },
              { title: 'Culinary Excellence', desc: 'World-class dining experiences celebrating local and international flavors.' },
              { title: 'Sustainability', desc: 'Committed to responsible practices that protect our community and environment.' },
            ].map((value) => (
              <div key={value.title} className="bg-surface border border-white/5 p-6">
                <h3 className="font-display text-lg text-ivory font-semibold mb-2">{value.title}</h3>
                <p className="text-ivory/40 text-sm font-light leading-relaxed">{value.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
