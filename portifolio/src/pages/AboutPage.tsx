import { ShieldCheck } from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { SectionHeader } from '../components/ui/SectionHeader';
import { Button } from '../components/ui/Button';
import { useHotel } from '../context/HotelContext';
import { hotel as staticHotel } from '../data/siteData';

export default function AboutPage() {
  const { hotel, rooms } = useHotel();
  const hotelName = hotel?.name || staticHotel.name;
  const totalRooms = rooms.reduce((sum, r) => sum + (r.totalRoomsCount || 0), 0) || 55;

  return (
    <div className="bg-white text-[#0F172A]">
      <PageHero
        title={`About ${hotelName}`}
        subtitle={`${hotel?.address || staticHotel.address} (~1.5 km from Galma Abba Gadaa)`}
        image={rooms[0]?.images?.[0] || '/images/hero/hero-twilight-entrance.jpg'}
      />

      <section className="py-16 sm:py-24 px-6">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-7 space-y-5">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F172A] leading-tight">
              Architectural Business Hospitality at Wenji Mazoria, Adama
            </h2>
            <p className="text-[#475569] text-sm sm:text-base leading-relaxed">
              {hotel?.description || staticHotel.description}
            </p>
            <p className="text-[#475569] text-sm sm:text-base leading-relaxed">
              Located at <strong className="text-[#0F172A]">{hotel?.address || staticHotel.address}</strong> (approximately 1.5 km from Galma Abba Gadaa),{' '}
              {hotelName} pairs central Adama convenience with private balconies, dedicated conference hosting, an on-site restaurant and bar lounge, and 24-hour guest essentials.
            </p>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-[#F4F6F9] border border-[#DCE2EA] p-6 sm:p-8 divide-y divide-[#DCE2EA]">
            <div className="pb-3.5 flex items-center justify-between gap-4 text-sm">
              <span className="text-[#475569]">Location</span>
              <span className="font-semibold text-[#0F172A] text-right">Wenji Mazoria, Kebele 09, Adama</span>
            </div>
            <div className="py-3.5 flex items-center justify-between gap-4 text-sm">
              <span className="text-[#475569]">Total Inventory</span>
              <span className="font-semibold text-[#0F172A] tabular-nums">{totalRooms} Rooms &amp; Suites</span>
            </div>
            <div className="py-3.5 flex items-center justify-between gap-4 text-sm">
              <span className="text-[#475569]">Room Categories</span>
              <span className="font-semibold text-[#0F172A] tabular-nums">{rooms.length || 3} Tiers</span>
            </div>
            <div className="py-3.5 flex items-center justify-between gap-4 text-sm">
              <span className="text-[#475569]">Check-In / Check-Out</span>
              <span className="font-semibold text-[#0F172A] tabular-nums">14:00 / 11:00 (Age 18+)</span>
            </div>
            <div className="pt-3.5 flex items-center justify-between gap-4 text-sm">
              <span className="text-[#475569]">Front Desk &amp; Parking</span>
              <span className="font-semibold text-[#0F172A]">24 Hours | Free Private Parking</span>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-24 px-6 bg-[#F4F6F9] border-t border-[#DCE2EA]">
        <div className="max-w-5xl mx-auto">
          <SectionHeader title="The Dembel View Standard" />
          <div className="grid sm:grid-cols-2 gap-8 border-t border-[#DCE2EA] pt-10">
            {[
              {
                title: '55 Balcony Rooms & Suites',
                desc: 'Standard Single, Standard Double with Balcony, and Deluxe Double with Mini-Bar rooms featuring work desks, satellite TV, high-speed Wi-Fi, and daily housekeeping.',
              },
              {
                title: 'Conference & Event Hosting',
                desc: 'Dedicated meeting and conference halls hosting daily workshops, seminars, and full-package event and catering deliveries across Adama.',
              },
              {
                title: 'Restaurant, Bar & Lounge',
                desc: 'Freshly prepared Ethiopian breakfast, traditional and international cuisine, evening bar lounge, and convenient QR table and room service.',
              },
              {
                title: 'Business & Guest Essentials',
                desc: '24-hour front desk, free high-speed Wi-Fi, free private on-site parking, elevator access, business center, laundry service, and luggage storage.',
              },
            ].map((value) => (
              <div key={value.title} className="pb-6 border-b border-[#DCE2EA]">
                <div className="flex items-center gap-2 mb-2">
                  <ShieldCheck className="w-4 h-4 text-[#C26D1F]" />
                  <h3 className="font-display text-xl text-[#0F172A] font-semibold">{value.title}</h3>
                </div>
                <p className="text-[#475569] text-sm leading-relaxed">{value.desc}</p>
              </div>
            ))}
          </div>
          <div className="text-center mt-12">
            <Button variant="gold" href="/booking">
              Book Your Stay
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
