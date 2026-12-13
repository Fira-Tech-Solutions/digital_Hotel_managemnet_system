import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Users, Maximize, BedDouble, Eye, ChevronRight, Loader2 } from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { SectionHeader } from '../components/ui/SectionHeader';
import { Button } from '../components/ui/Button';
import { useHotel } from '../context/HotelContext';
import { formatETB, getPublicRoomById, PublicRoomType } from '../lib/api';

const FALLBACK_ROOM_IMG =
  'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=1200&q=80';

function getRoomCategoryLabel(name: string): string {
  return name.toLowerCase().includes('suite') ? 'Suite' : 'Room';
}

export function RoomsPage() {
  const { rooms, loading } = useHotel();

  return (
    <div>
      <PageHero
        eyebrow="Accommodation"
        title="Rooms & Suites"
        subtitle="Each space has been thoughtfully designed to provide the ultimate in comfort and elegance."
        image={rooms[0]?.images?.[0] || FALLBACK_ROOM_IMG}
      />
      <section className="py-24 sm:py-32 px-6">
        <div className="max-w-7xl mx-auto">
          {loading && rooms.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-ivory/50 gap-3">
              <Loader2 className="w-7 h-7 animate-spin text-gold" />
              <p className="text-xs uppercase tracking-[0.2em]">Loading live room availability...</p>
            </div>
          ) : rooms.length === 0 ? (
            <div className="text-center py-20 text-ivory/50 text-sm">
              No room categories configured in the hotel inventory yet.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {rooms.map((room) => (
                <Link
                  key={room.id}
                  to={`/rooms/${room.id}`}
                  className="group bg-surface border border-white/5 hover:border-gold/20 transition-all duration-300 flex flex-col justify-between"
                >
                  <div>
                    <div className="relative aspect-[4/3] overflow-hidden bg-primary">
                      <img
                        src={room.images?.[0] || FALLBACK_ROOM_IMG}
                        alt={room.name}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-primary/60 to-transparent" />
                      <div className="absolute top-4 left-4 flex items-center gap-2">
                        <span className="px-3 py-1 bg-primary/70 backdrop-blur-sm text-[10px] text-gold font-semibold tracking-[0.15em] uppercase">
                          {getRoomCategoryLabel(room.name)}
                        </span>
                        <span className="px-2.5 py-1 bg-primary/70 backdrop-blur-sm text-[10px] text-emerald-300 font-medium">
                          {room.availableRoomsCount} available
                        </span>
                      </div>
                    </div>
                    <div className="p-6">
                      <h3 className="font-display text-xl text-ivory font-semibold mb-2 group-hover:text-gold transition-colors">
                        {room.name}
                      </h3>
                      <div className="flex flex-wrap items-center gap-4 text-ivory/40 text-xs mb-3">
                        {room.bedType && (
                          <span className="flex items-center gap-1">
                            <BedDouble className="w-3 h-3" /> {room.bedType}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Users className="w-3 h-3" /> {room.maxCapacity} Guests
                        </span>
                        {room.sizeSqm && (
                          <span className="flex items-center gap-1">
                            <Maximize className="w-3 h-3" /> {room.sizeSqm} m²
                          </span>
                        )}
                      </div>
                      <p className="text-ivory/50 text-sm font-light leading-relaxed mb-4 line-clamp-2">
                        {room.description || 'Luxury suite equipped with modern hospitality amenities.'}
                      </p>
                    </div>
                  </div>
                  <div className="px-6 pb-6">
                    <div className="flex items-center justify-between pt-4 border-t border-white/5">
                      <span className="text-gold font-display text-lg">
                        From {formatETB(room.basePrice)}
                        <span className="text-ivory/30 text-xs font-sans">/night</span>
                      </span>
                      <span className="text-[10px] text-ivory/40 tracking-[0.15em] uppercase flex items-center gap-1 group-hover:text-gold transition-colors">
                        Details <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
      <section className="py-24 sm:py-32 px-6 bg-surface/50 text-center">
        <div className="max-w-2xl mx-auto">
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ivory mb-6">
            Need Help Choosing?
          </h2>
          <p className="text-ivory/50 text-sm font-light leading-relaxed mb-8">
            Our reservations team is available 24/7 to help you find the perfect room for your stay.
          </p>
          <Button variant="secondary" href="/contact">
            Contact Reservations
          </Button>
        </div>
      </section>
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
      <div className="min-h-screen flex items-center justify-center text-ivory/50 gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-gold" />
        <span className="text-xs uppercase tracking-[0.2em]">Loading room details...</span>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="font-display text-4xl text-ivory mb-4">Room Not Found</h1>
          <Button variant="secondary" href="/rooms">
            View All Rooms
          </Button>
        </div>
      </div>
    );
  }

  const label = getRoomCategoryLabel(room.name);

  return (
    <div>
      {/* Gallery */}
      <section className="h-[60vh] min-h-[400px] relative overflow-hidden">
        <img
          src={room.images?.[0] || FALLBACK_ROOM_IMG}
          alt={room.name}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/30 to-transparent" />
        <div className="absolute bottom-8 left-6 right-6 max-w-7xl mx-auto">
          <span className="text-gold text-[10px] font-semibold tracking-[0.3em] uppercase">
            {label} • {room.availableRoomsCount} of {room.totalRoomsCount} available
          </span>
          <h1 className="font-display text-4xl sm:text-5xl md:text-6xl text-ivory font-semibold mt-2">
            {room.name}
          </h1>
        </div>
      </section>

      {/* Details */}
      <section className="py-16 sm:py-24 px-6">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-3 gap-12">
          {/* Main */}
          <div className="lg:col-span-2">
            <div className="flex flex-wrap gap-6 mb-8 pb-8 border-b border-white/5">
              {room.bedType && (
                <div className="flex items-center gap-2 text-ivory/50 text-sm">
                  <BedDouble className="w-4 h-4 text-gold" /> {room.bedType}
                </div>
              )}
              <div className="flex items-center gap-2 text-ivory/50 text-sm">
                <Users className="w-4 h-4 text-gold" /> {room.maxCapacity} Guests
              </div>
              {room.sizeSqm && (
                <div className="flex items-center gap-2 text-ivory/50 text-sm">
                  <Maximize className="w-4 h-4 text-gold" /> {room.sizeSqm} m²
                </div>
              )}
              <div className="flex items-center gap-2 text-ivory/50 text-sm">
                <Eye className="w-4 h-4 text-gold" /> {hotel?.address || 'City & Courtyard Views'}
              </div>
            </div>
            <h2 className="font-display text-2xl text-ivory font-semibold mb-4">About This {label}</h2>
            <p className="text-ivory/50 text-sm font-light leading-relaxed mb-8">
              {room.description || 'Refined comfort tailored for both business and leisure guests.'}
            </p>

            {room.amenities && room.amenities.length > 0 && (
              <>
                <h3 className="font-display text-xl text-ivory font-semibold mb-4">Amenities</h3>
                <div className="grid grid-cols-2 gap-3 mb-8">
                  {room.amenities.map((a) => (
                    <div key={a} className="flex items-center gap-2 text-ivory/50 text-sm capitalize">
                      <span className="w-1 h-1 rounded-full bg-gold" /> {a.replace(/_/g, ' ')}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Booking Card */}
          <div className="lg:col-span-1">
            <div className="bg-surface border border-white/5 p-6 sm:p-8 sticky top-24">
              <div className="mb-6">
                <span className="text-gold font-display text-3xl">
                  {formatETB(room.basePrice)}
                </span>
                <span className="text-ivory/30 text-sm ml-1">/ night</span>
              </div>
              <div className="space-y-3 mb-6">
                <div className="flex justify-between text-sm">
                  <span className="text-ivory/40">Availability</span>
                  <span className="text-emerald-400 font-medium">
                    {room.availableRoomsCount} units ready
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-ivory/40">Check-in</span>
                  <span className="text-ivory/70">From 14:00</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-ivory/40">Check-out</span>
                  <span className="text-ivory/70">Until 11:00</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-ivory/40">Cancellation</span>
                  <span className="text-ivory/70">Free up to 24h</span>
                </div>
              </div>
              <Button
                variant="primary"
                href={`/booking?roomTypeId=${encodeURIComponent(room.id)}`}
                className="w-full"
              >
                Book This {label}
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Similar rooms */}
      {rooms.filter((r) => r.id !== room.id).length > 0 && (
        <section className="py-16 sm:py-24 px-6 bg-surface/50">
          <div className="max-w-7xl mx-auto">
            <SectionHeader eyebrow="More Options" title="Similar Rooms" />
            <div className="grid md:grid-cols-3 gap-8">
              {rooms
                .filter((r) => r.id !== room.id)
                .slice(0, 3)
                .map((r) => (
                  <Link key={r.id} to={`/rooms/${r.id}`} className="group">
                    <div className="relative aspect-[4/3] overflow-hidden mb-4">
                      <img
                        src={r.images?.[0] || FALLBACK_ROOM_IMG}
                        alt={r.name}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        loading="lazy"
                      />
                    </div>
                    <h3 className="font-display text-lg text-ivory font-semibold group-hover:text-gold transition-colors">
                      {r.name}
                    </h3>
                    <p className="text-gold text-sm mt-1">
                      From {formatETB(r.basePrice)}/night
                    </p>
                  </Link>
                ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
