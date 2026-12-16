import { ShieldCheck } from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { SectionHeader } from '../components/ui/SectionHeader';
import { Button } from '../components/ui/Button';
import { useHotel } from '../context/HotelContext';
import { hotel as staticHotel } from '../data/siteData';

export default function AboutPage() {
  const { hotel, rooms } = useHotel();
  const hotelName = hotel?.name || staticHotel.name;
  const totalRooms = rooms.reduce((sum, r) => sum + (r.totalRoomsCount || 0), 0) || 56;

  return (
    <div className="bg-white text-[#1F2912]">
      <PageHero
        title={`About ${hotelName}`}
        subtitle={hotel?.address || staticHotel.address}
        image={rooms[0]?.images?.[0] || '/images/hero/hero-twilight-entrance.jpg'}
      />

      <section className="py-16 sm:py-24 px-6">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-7 space-y-5">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F2912] leading-tight">
              Three-Star Hospitality at the Gateway of Adama
            </h2>
            <p className="text-[#5A634A] text-sm sm:text-base leading-relaxed">
              {hotel?.description || staticHotel.description}
            </p>
            <p className="text-[#5A634A] text-sm sm:text-base leading-relaxed">
              Situated at <strong className="text-[#1F2912]">{hotel?.address || staticHotel.address}</strong>,{' '}
              {hotelName} connects guests to conference venues while providing landscaped gardens, a full Health Club &amp; Spa, and a 24-hour front desk.
            </p>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-[#F4F5F2] border border-[#E2E5DE] p-6 sm:p-8 divide-y divide-[#E2E5DE]">
            <div className="pb-3.5 flex items-center justify-between text-sm">
              <span className="text-[#5A634A]">Recognition</span>
              <span className="font-semibold text-[#1F2912] text-right">Oromia Tourism Commission 3-Star Award</span>
            </div>
            <div className="py-3.5 flex items-center justify-between text-sm">
              <span className="text-[#5A634A]">Total Inventory</span>
              <span className="font-semibold text-[#1F2912] tabular-nums">{totalRooms} Rooms &amp; Suites</span>
            </div>
            <div className="py-3.5 flex items-center justify-between text-sm">
              <span className="text-[#5A634A]">Room Categories</span>
              <span className="font-semibold text-[#1F2912] tabular-nums">{rooms.length || 3} Tiers</span>
            </div>
            <div className="py-3.5 flex items-center justify-between text-sm">
              <span className="text-[#5A634A]">Check-In / Check-Out</span>
              <span className="font-semibold text-[#1F2912] tabular-nums">14:00 / 11:00 (Age 18+)</span>
            </div>
            <div className="pt-3.5 flex items-center justify-between text-sm">
              <span className="text-[#5A634A]">Front Desk</span>
              <span className="font-semibold text-[#1F2912]">24 Hours Daily</span>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-24 px-6 bg-[#F4F5F2] border-t border-[#E2E5DE]">
        <div className="max-w-5xl mx-auto">
          <SectionHeader title="The Melka Adama Standard" />
          <div className="grid sm:grid-cols-2 gap-8 border-t border-[#E2E5DE] pt-10">
            {[
              {
                title: 'Ethiopian Hospitality',
                desc: '24-hour front desk service, multilingual staff speaking English, Amharic, and Afaan Oromoo, and attentive guest support.',
              },
              {
                title: 'Spacious Rooms & Suites',
                desc: '56 rooms and suites across 5 elevator-accessible floors with mountain and city views, high-speed Wi-Fi, satellite TV, and daily housekeeping.',
              },
              {
                title: 'Dining & Lounge',
                desc: 'Freshly prepared Ethiopian classics, international dishes, breakfast service, and QR-enabled table and room dining.',
              },
              {
                title: 'Wellness, Events & Security',
                desc: 'On-site Health Club with gym, steam, sauna, and massage, multi-purpose conference and wedding halls, and free secure parking.',
              },
            ].map((value) => (
              <div key={value.title} className="pb-6 border-b border-[#E2E5DE]">
                <div className="flex items-center gap-2 mb-2">
                  <ShieldCheck className="w-4 h-4 text-[#3D4F24]" />
                  <h3 className="font-display text-xl text-[#1F2912] font-semibold">{value.title}</h3>
                </div>
                <p className="text-[#5A634A] text-sm leading-relaxed">{value.desc}</p>
              </div>
            ))}
          </div>
          <div className="text-center mt-12">
            <Button variant="primary" href="/booking">
              Book Your Stay
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
