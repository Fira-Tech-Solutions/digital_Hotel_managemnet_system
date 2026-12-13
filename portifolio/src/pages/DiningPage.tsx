import { useState, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import {
  MapPin,
  ExternalLink,
  Maximize2,
  Minimize2,
  Smartphone,
  Monitor,
  RotateCw,
  Loader2,
  UtensilsCrossed,
  QrCode,
} from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { SectionHeader } from '../components/ui/SectionHeader';
import { Button } from '../components/ui/Button';
import { useHotel } from '../context/HotelContext';

const DINING_VENUE_IMAGES: Record<string, string> = {
  RESTAURANT_TABLE: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800&q=80',
  BAR_TABLE: 'https://images.unsplash.com/photo-1470337458703-46ad1756a187?w=800&q=80',
  TERRACE: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800&q=80',
};

function buildEmbeddedMenuUrl(baseUrl: string): string {
  try {
    const url = new URL(baseUrl);
    if (!url.searchParams.has('tab')) {
      url.searchParams.set('tab', 'explore');
    }
    url.searchParams.set('embed', '1');
    return url.toString();
  } catch {
    const sep = baseUrl.includes('?') ? '&' : '?';
    return `${baseUrl}${sep}tab=explore&embed=1`;
  }
}

export default function DiningPage() {
  const { menuCategories, venues, menuAppUrl, hotel } = useHotel();
  const location = useLocation();

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [showSlowNotice, setShowSlowNotice] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);

  const embeddedMenuUrl = useMemo(() => buildEmbeddedMenuUrl(menuAppUrl), [menuAppUrl]);

  const totalLiveDishes = useMemo(
    () => menuCategories.reduce((sum, c) => sum + (c.items?.length || 0), 0),
    [menuCategories]
  );

  const diningVenues = venues.filter((v) =>
    ['RESTAURANT_TABLE', 'BAR_TABLE', 'TERRACE', 'POOL'].includes(v.type)
  );

  // Deduplicate dining areas by area/type label so we showcase the hotel's active spaces cleanly
  const highlightedSpaces = Array.from(
    new Map(
      diningVenues.map((v) => [`${v.type}-${v.area || v.name}`, v])
    ).values()
  ).slice(0, 4);

  useEffect(() => {
    if (location.hash === '#live-menu') {
      const id = window.requestAnimationFrame(() => {
        const el = document.getElementById('live-menu');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [location.hash]);

  useEffect(() => {
    setIframeLoaded(false);
    setShowSlowNotice(false);
    const timer = window.setTimeout(() => {
      setShowSlowNotice(true);
    }, 5500);
    return () => window.clearTimeout(timer);
  }, [embeddedMenuUrl, iframeKey]);

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  const scrollToMenu = () => {
    const el = document.getElementById('live-menu');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div>
      <PageHero
        eyebrow="Culinary"
        title="The Dining Experience"
        subtitle={`Explore the full live menu of ${hotel?.name || 'Adama Hotel'}, scan your table or suite QR code, customize dishes, and place orders directly with our kitchen & bar.`}
        image="https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1200&q=80"
      >
        <div className="flex flex-wrap items-center gap-4 mt-8">
          <button
            type="button"
            onClick={scrollToMenu}
            className="inline-flex items-center gap-2 px-7 py-3.5 bg-gold text-primary text-xs font-semibold tracking-[0.15em] uppercase hover:bg-gold-light transition-colors cursor-pointer"
          >
            <UtensilsCrossed className="w-3.5 h-3.5" />
            <span>Explore Menu &amp; Order</span>
          </button>
          <button
            type="button"
            onClick={() => setIsFullscreen(true)}
            className="inline-flex items-center gap-2 px-6 py-3.5 border border-gold/50 text-gold text-xs font-medium tracking-[0.15em] uppercase hover:bg-gold/10 transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Launch Fullscreen</span>
          </button>
        </div>
      </PageHero>

      {/* Embedded Live Interactive Menu Site */}
      <section id="live-menu" className="py-14 sm:py-20 px-4 sm:px-6 bg-surface/40 scroll-mt-20">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-gold text-[10px] sm:text-xs font-semibold tracking-[0.3em] uppercase mb-2">
                Interactive Digital Menu
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-semibold text-ivory">
                Explore &amp; Order Online
              </h2>
              <p className="text-ivory/50 text-xs sm:text-sm font-light mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  {totalLiveDishes > 0
                    ? `${totalLiveDishes} dishes across ${menuCategories.length} live categories`
                    : 'Live menu synced with our Kitchen & Bar'}
                </span>
                <span className="text-white/20">•</span>
                <span className="inline-flex items-center gap-1 text-gold/80">
                  <QrCode className="w-3.5 h-3.5" /> Scan Table/Suite QR inside to unlock ETB ordering
                </span>
              </p>
            </div>
          </div>

          <div
            className={
              isFullscreen
                ? 'fixed inset-0 z-[200] bg-[#0e0d0b] flex flex-col'
                : 'bg-[#0e0d0b] border border-gold/25 shadow-2xl overflow-hidden flex flex-col'
            }
          >
            {/* Menu Portal Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-surface border-b border-white/10 shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-[11px] font-semibold tracking-[0.16em] uppercase text-gold">
                  {hotel?.name || 'Adama Hotel'} Menu Site
                </span>
              </div>

              <div className="flex items-center gap-2">
                {!isFullscreen && (
                  <div className="hidden md:flex items-center border border-white/10 p-0.5 bg-primary/60">
                    <button
                      type="button"
                      onClick={() => setPreviewMode('desktop')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-medium tracking-wider uppercase transition-colors cursor-pointer ${
                        previewMode === 'desktop'
                          ? 'bg-gold text-primary'
                          : 'text-ivory/60 hover:text-ivory'
                      }`}
                      title="Full-width view"
                    >
                      <Monitor className="w-3 h-3" />
                      <span>Full</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('mobile')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-medium tracking-wider uppercase transition-colors cursor-pointer ${
                        previewMode === 'mobile'
                          ? 'bg-gold text-primary'
                          : 'text-ivory/60 hover:text-ivory'
                      }`}
                      title="Mobile frame view"
                    >
                      <Smartphone className="w-3 h-3" />
                      <span>Mobile</span>
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setIframeKey((k) => k + 1)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-white/10 text-ivory/70 hover:text-gold hover:border-gold/40 text-[10px] font-medium tracking-wider uppercase transition-colors cursor-pointer"
                  title="Reload Menu"
                >
                  <RotateCw className="w-3 h-3" />
                  <span className="hidden sm:inline">Reload</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsFullscreen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gold/40 text-gold hover:bg-gold hover:text-primary text-[10px] font-semibold tracking-wider uppercase transition-colors cursor-pointer"
                >
                  {isFullscreen ? (
                    <>
                      <Minimize2 className="w-3 h-3" />
                      <span>Exit Fullscreen</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-3 h-3" />
                      <span>Fullscreen</span>
                    </>
                  )}
                </button>

                <a
                  href={embeddedMenuUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-white/10 text-ivory/70 hover:text-ivory hover:border-white/30 text-[10px] font-medium tracking-wider uppercase transition-colors"
                >
                  <span className="hidden sm:inline">New Tab</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Embedded Interactive Menu Frame */}
            <div
              className={`relative w-full bg-[#090807] flex justify-center ${
                isFullscreen ? 'flex-1 min-h-0' : 'h-[78vh] min-h-[640px] max-h-[860px]'
              }`}
            >
              {!iframeLoaded && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#0e0d0b] px-6 text-center gap-3">
                  <Loader2 className="w-6 h-6 text-gold animate-spin" />
                  <p className="text-xs tracking-[0.2em] uppercase text-ivory/60">
                    Loading Interactive Menu...
                  </p>
                  {showSlowNotice && (
                    <div className="mt-2 flex flex-col items-center gap-3 max-w-sm">
                      <p className="text-xs text-ivory/45 leading-relaxed">
                        Taking longer than expected to load inside this frame? You can open the standalone menu directly.
                      </p>
                      <a
                        href={embeddedMenuUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-gold text-primary text-xs font-semibold tracking-wider uppercase hover:bg-gold-light transition-colors"
                      >
                        <span>Open Menu Site</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              )}

              <iframe
                key={iframeKey}
                src={embeddedMenuUrl}
                title={`${hotel?.name || 'Adama Hotel'} Digital Menu & Food Ordering`}
                allow="camera *; microphone *; geolocation *; clipboard-read *; clipboard-write *; fullscreen"
                onLoad={() => setIframeLoaded(true)}
                className={`h-full border-0 transition-all duration-300 ${
                  !isFullscreen && previewMode === 'mobile'
                    ? 'w-full max-w-[430px] border-x border-gold/25 shadow-2xl'
                    : 'w-full'
                }`}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Dining Spaces from DB */}
      {highlightedSpaces.length > 0 && (
        <section className="py-20 sm:py-24 px-6">
          <div className="max-w-7xl mx-auto">
            <SectionHeader
              eyebrow="Venues"
              title="Our Restaurants & Lounges"
              subtitle="Live dining zones available across our property."
            />
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {highlightedSpaces.map((space) => (
                <div
                  key={space.id}
                  className="bg-surface border border-white/5 overflow-hidden flex flex-col justify-between"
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
                      <span className="text-[10px] text-gold font-semibold tracking-[0.2em] uppercase">
                        {space.type.replace(/_/g, ' ')}
                      </span>
                      <h3 className="font-display text-lg text-ivory font-semibold mt-1 mb-2">
                        {space.area || space.name}
                      </h3>
                      <div className="flex flex-wrap gap-3 text-ivory/40 text-xs">
                        {space.floor != null && (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-gold" /> Floor {space.floor}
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

      {/* Secondary Actions */}
      <section className="py-20 px-6 bg-surface/30 text-center border-t border-white/5">
        <div className="max-w-2xl mx-auto">
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ivory mb-4">
            Private Dining &amp; Stay Reservations
          </h2>
          <p className="text-ivory/50 text-sm font-light leading-relaxed mb-8">
            Planning a private chef experience, celebration dinner, or overnight suite? Reach our concierge or reserve your stay directly.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Button variant="primary" href="/booking">
              Book a Room
            </Button>
            <Button variant="secondary" href="/contact">
              Private Dining Inquiry
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
