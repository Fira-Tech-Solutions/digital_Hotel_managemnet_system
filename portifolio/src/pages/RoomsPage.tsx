import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { Users, Maximize, BedDouble, Eye, ChevronRight, Loader2 } from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { SectionHeader } from '../components/ui/SectionHeader';
import { Button } from '../components/ui/Button';
import { RoomDetailModal } from '../components/RoomDetailModal';
import { useHotel } from '../context/HotelContext';
import { formatETB, formatBookingMoney, getPublicRoomById, PublicRoomType } from '../lib/api';

const FALLBACK_ROOM_IMG =
  'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=1200&q=80';

function getRoomCategoryLabel(name: string): string {
  return name.toLowerCase().includes('deluxe') ? 'Deluxe' : 'Room';
}

export function RoomsPage() {
  const navigate = useNavigate();
  const { rooms, hotel, loading } = useHotel();
  const [detailRoom, setDetailRoom] = useState<PublicRoomType | null>(null);

  const totalInventory = rooms.reduce((sum, r) => sum + (r.totalRoomsCount || 0), 0) || 55;

  return (
    <div className="bg-[#F4F6F9] text-[#0F172A]">
      <PageHero
        eyebrow={`${totalInventory}-Room Inventory`}
        title="55 Balcony Rooms & Suites"
        subtitle="Standard Single Rooms, Standard Double Rooms with Balcony, and Deluxe Double Rooms with Mini-Bar—equipped with work desks, satellite TV, high-speed Wi-Fi, and daily housekeeping."
        image={rooms[0]?.images?.[0] || FALLBACK_ROOM_IMG}
      />

      <section className="py-20 sm:py-28 px-6">
        <div className="max-w-7xl mx-auto">
          {loading && rooms.length === 0 ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="rounded-2xl bg-white border border-[#DCE2EA] overflow-hidden"
                >
                  <div className="aspect-[4/3] bg-[#162436]/10" />
                  <div className="p-6 space-y-3">
                    <div className="h-6 bg-[#162436]/15 rounded-lg w-2/3" />
                    <div className="h-4 bg-[#162436]/10 rounded w-1/2" />
                    <div className="h-14 bg-[#162436]/10 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : rooms.length === 0 ? (
            <div className="text-center py-20 text-[#475569] text-sm">
              No room categories configured in the hotel inventory yet.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {rooms.map((room) => (
                <div
                  key={room.id}
                  className="group rounded-2xl bg-white border border-[#DCE2EA] hover:border-[#274060]/45 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between overflow-hidden"
                >
                  <div>
                    <div className="relative aspect-[4/3] overflow-hidden bg-[#162436]">
                      <img
                        src={room.images?.[0] || FALLBACK_ROOM_IMG}
                        alt={room.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#162436]/70 via-transparent to-transparent" />
                      <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
                        <span className="px-3 py-1 rounded-full bg-[#162436]/85 backdrop-blur-sm text-[10px] text-[#E89B4B] font-semibold tracking-[0.15em] uppercase">
                          {getRoomCategoryLabel(room.name)}
                        </span>
                        <span className="px-3 py-1 rounded-full bg-[#274060]/90 text-[10px] text-[#F4F6F9] font-semibold tabular-nums">
                          {room.availableRoomsCount} of {room.totalRoomsCount} available
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDetailRoom(room)}
                        className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 text-[#0F172A] hover:bg-[#162436] hover:text-white text-[10px] font-bold tracking-wider uppercase shadow-md transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> Quick View
                      </button>
                    </div>

                    <div className="p-6">
                      <Link to={`/rooms/${room.id}`}>
                        <h3 className="font-display text-xl sm:text-2xl text-[#0F172A] font-semibold mb-2 group-hover:text-[#274060] transition-colors">
                          {room.name}
                        </h3>
                      </Link>
                      <div className="flex flex-wrap items-center gap-3 text-[#475569] text-xs mb-3 tabular-nums">
                        {room.bedType && (
                          <span className="flex items-center gap-1">
                            <BedDouble className="w-3.5 h-3.5 text-[#C26D1F]" /> {room.bedType}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-[#C26D1F]" /> {room.maxCapacity} Guests
                        </span>
                        {room.sizeSqm && (
                          <span className="flex items-center gap-1">
                            <Maximize className="w-3.5 h-3.5 text-[#C26D1F]" /> {room.sizeSqm} m²
                          </span>
                        )}
                      </div>
                      <p className="text-[#475569] text-sm leading-relaxed mb-4 line-clamp-2">
                        {room.description || 'Comfortable accommodation with modern hospitality amenities.'}
                      </p>
                      {room.amenities && room.amenities.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {room.amenities.slice(0, 4).map((a) => (
                            <span
                              key={a}
                              className="px-2.5 py-0.5 rounded-full bg-[#F4F6F9] border border-[#DCE2EA] text-[10px] font-medium text-[#162436] capitalize"
                            >
                              {a.replace(/_/g, ' ')}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-6 pb-6">
                    <div className="flex items-center justify-between pt-4 border-t border-[#DCE2EA]">
                      <div>
                        <span className="text-[#162436] font-display text-lg font-bold block tabular-nums">
                          {formatETB(room.basePrice)}
                          <span className="text-[#475569] text-xs font-sans font-normal">/night</span>
                        </span>
                        {room.usdBasePrice && (
                          <span className="text-[11px] text-[#274060] font-medium tabular-nums">
                            {formatBookingMoney(room.usdBasePrice, 'USD')} Tourist
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/rooms/${room.id}`}
                          className="text-[11px] text-[#475569] hover:text-[#162436] font-semibold uppercase tracking-wider flex items-center gap-0.5"
                        >
                          Details <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                        <Link
                          to={`/booking?roomTypeId=${encodeURIComponent(room.id)}`}
                          className="px-3.5 py-2 rounded-xl bg-[#C26D1F] text-white hover:bg-[#162436] text-[10px] font-semibold tracking-wider uppercase transition-colors"
                        >
                          Book
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="py-20 px-6 bg-white border-t border-[#DCE2EA] text-center">
        <div className="max-w-2xl mx-auto">
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F172A] mb-4">
            Planning a Workshop or Group Stay?
          </h2>
          <p className="text-[#475569] text-sm leading-relaxed mb-8">
            Our 24-hour Front Desk coordinates delegate room blocks and full-package conference catering at Dembel View International Hotel, Wenji Mazoria.
          </p>
          <Button variant="gold" href="/contact">
            Contact 24h Front Desk
          </Button>
        </div>
      </section>

      <RoomDetailModal
        room={detailRoom}
        onClose={() => setDetailRoom(null)}
        actionLabel="Book This Room"
        onSelectRoom={(roomId) => navigate(`/booking?roomTypeId=${encodeURIComponent(roomId)}`)}
        cancellationPolicy={hotel?.defaultCancellationPolicy || undefined}
      />
    </div>
  );
}

export function RoomDetailPage() {
  const { id } = useParams();
  const { rooms, hotel } = useHotel();
  const [fetchedRoom, setFetchedRoom] = useState<PublicRoomType | null>(null);
  const [loading, setLoading] = useState(false);

  const contextMatch = rooms.find((r) => {
    const slug = r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return r.id === id || slug === id;
  });

  useEffect(() => {
    if (contextMatch || !id) {
      setFetchedRoom(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    getPublicRoomById(id)
      .then((res) => {
        if (!cancelled && res.success) setFetchedRoom(res.data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, contextMatch]);

  const room = contextMatch || fetchedRoom;

  if (loading && !room) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9] text-[#475569] gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[#C26D1F]" />
        <span className="text-xs uppercase tracking-[0.2em]">Loading room details...</span>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9]">
        <div className="text-center">
          <h1 className="font-display text-4xl text-[#0F172A] mb-4">Room Not Found</h1>
          <Button variant="primary" href="/rooms">
            View All Rooms
          </Button>
        </div>
      </div>
    );
  }

  const label = getRoomCategoryLabel(room.name);

  return (
    <div className="bg-[#F4F6F9] text-[#0F172A]">
      <PageHero
        title={room.name}
        subtitle={room.description || 'Accommodation at Dembel View International Hotel.'}
        image={room.images?.[0] || FALLBACK_ROOM_IMG}
      />

      <section className="py-16 sm:py-24 px-6">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-3 gap-12">
          <div className="lg:col-span-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
              {room.bedType && (
                <div className="p-4 rounded-xl bg-white border border-[#DCE2EA]">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[#475569] mb-1">
                    <BedDouble className="w-3.5 h-3.5 text-[#C26D1F]" /> Bed
                  </div>
                  <p className="text-sm font-semibold text-[#0F172A]">{room.bedType}</p>
                </div>
              )}
              <div className="p-4 rounded-xl bg-white border border-[#DCE2EA]">
                <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[#475569] mb-1">
                  <Users className="w-3.5 h-3.5 text-[#C26D1F]" /> Capacity
                </div>
                <p className="text-sm font-semibold text-[#0F172A] tabular-nums">{room.maxCapacity} Guests</p>
              </div>
              {room.sizeSqm && (
                <div className="p-4 rounded-xl bg-white border border-[#DCE2EA]">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[#475569] mb-1">
                    <Maximize className="w-3.5 h-3.5 text-[#C26D1F]" /> Space
                  </div>
                  <p className="text-sm font-semibold text-[#0F172A] tabular-nums">{room.sizeSqm} m²</p>
                </div>
              )}
              <div className="p-4 rounded-xl bg-white border border-[#DCE2EA]">
                <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[#475569] mb-1">
                  <Eye className="w-3.5 h-3.5 text-[#C26D1F]" /> View
                </div>
                <p className="text-sm font-semibold text-[#0F172A]">Adama City View</p>
              </div>
            </div>

            <h2 className="font-display text-2xl text-[#0F172A] font-semibold mb-4">About This {label}</h2>
            <p className="text-[#475569] text-sm leading-relaxed mb-8">
              {room.description || 'Refined comfort tailored for both business delegates and leisure guests.'}
            </p>

            {room.amenities && room.amenities.length > 0 && (
              <>
                <h3 className="font-display text-xl text-[#0F172A] font-semibold mb-4">In-Room Amenities</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-8">
                  {room.amenities.map((a) => (
                    <div
                      key={a}
                      className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#DCE2EA] text-[#0F172A] text-xs font-medium capitalize"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C26D1F]" /> {a.replace(/_/g, ' ')}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="lg:col-span-1">
            <div className="rounded-2xl bg-white border border-[#DCE2EA] shadow-sm p-6 sm:p-8 sticky top-24">
              <div className="mb-6 pb-5 border-b border-[#DCE2EA]">
                <span className="text-[#162436] font-display text-3xl font-bold tabular-nums">
                  {formatETB(room.basePrice)}
                </span>
                <span className="text-[#475569] text-sm ml-1">/ night</span>
                {room.usdBasePrice && (
                  <p className="text-xs text-[#274060] font-semibold mt-1 tabular-nums">
                    International Tourist Rate: {formatBookingMoney(room.usdBasePrice, 'USD')} / night
                  </p>
                )}
              </div>
              <div className="space-y-3 mb-6 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#475569]">Availability</span>
                  <span className="text-[#274060] font-semibold tabular-nums">
                    {room.availableRoomsCount} units ready
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">Check-in</span>
                  <span className="text-[#0F172A] font-medium tabular-nums">From 14:00</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">Check-out</span>
                  <span className="text-[#0F172A] font-medium tabular-nums">Until 11:00</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">Minimum Age</span>
                  <span className="text-[#0F172A] font-medium">18 Years</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">Front Desk</span>
                  <span className="text-[#0F172A] font-medium">24 Hours</span>
                </div>
              </div>
              <Button
                variant="gold"
                href={`/booking?roomTypeId=${encodeURIComponent(room.id)}`}
                className="w-full"
              >
                Book This {label}
              </Button>
              <p className="text-[11px] text-[#475569] mt-4 leading-relaxed">
                {hotel?.address || 'Wenji Mazoria, Kebele 09, Adama, Oromia, Ethiopia'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {rooms.filter((r) => r.id !== room.id).length > 0 && (
        <section className="py-16 sm:py-24 px-6 bg-white border-t border-[#DCE2EA]">
          <div className="max-w-7xl mx-auto">
            <SectionHeader eyebrow="More Options" title="Other Room Categories" />
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {rooms
                .filter((r) => r.id !== room.id)
                .slice(0, 3)
                .map((r) => (
                  <Link
                    key={r.id}
                    to={`/rooms/${r.id}`}
                    className="group rounded-2xl bg-[#F4F6F9] border border-[#DCE2EA] hover:border-[#274060]/45 overflow-hidden transition-all"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden">
                      <img
                        src={r.images?.[0] || FALLBACK_ROOM_IMG}
                        alt={r.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    </div>
                    <div className="p-5">
                      <h3 className="font-display text-lg text-[#0F172A] font-semibold group-hover:text-[#274060] transition-colors">
                        {r.name}
                      </h3>
                      <p className="text-[#C26D1F] text-sm font-semibold mt-1 tabular-nums">
                        From {formatETB(r.basePrice)}/night
                      </p>
                    </div>
                  </Link>
                ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
