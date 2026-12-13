import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { galleryImages } from '../data/siteData';
import { useHotel } from '../context/HotelContext';

export default function GalleryPage() {
  const { galleryPhotos, hotel } = useHotel();
  const [activeCategory, setActiveCategory] = useState('All');
  const [lightbox, setLightbox] = useState<number | null>(null);

  const combinedGallery = useMemo(() => {
    const seen = new Set<string>();
    const list = [];
    for (const item of galleryPhotos) {
      if (!seen.has(item.src)) {
        seen.add(item.src);
        list.push(item);
      }
    }
    // Include ambiance photos from non-DB spaces (Pool/Wellness/Events) if complementary
    for (const item of galleryImages) {
      if (['Wellness', 'Pool', 'Events'].includes(item.category) && !seen.has(item.src)) {
        seen.add(item.src);
        list.push(item);
      }
    }
    return list;
  }, [galleryPhotos]);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(combinedGallery.map((g) => g.category)));
    return ['All', ...cats];
  }, [combinedGallery]);

  const filtered = useMemo(
    () =>
      activeCategory === 'All'
        ? combinedGallery
        : combinedGallery.filter((img) => img.category === activeCategory),
    [activeCategory, combinedGallery]
  );

  const showPrev = useCallback(() => {
    setLightbox((prev) => {
      if (prev === null || filtered.length === 0) return prev;
      return (prev - 1 + filtered.length) % filtered.length;
    });
  }, [filtered.length]);

  const showNext = useCallback(() => {
    setLightbox((prev) => {
      if (prev === null || filtered.length === 0) return prev;
      return (prev + 1) % filtered.length;
    });
  }, [filtered.length]);

  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (lightbox === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
      else if (e.key === 'ArrowLeft') showPrev();
      else if (e.key === 'ArrowRight') showNext();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [lightbox, showPrev, showNext]);

  return (
    <div>
      <PageHero
        eyebrow="Gallery"
        title="Visual Journey"
        subtitle={`Glimpses of the ${hotel?.name || 'Adama Hotel'} experience.`}
        image={combinedGallery[0]?.src || 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=1200&q=80'}
      />
      <section className="py-24 sm:py-32 px-6">
        <div className="max-w-7xl mx-auto">
          {/* Filters */}
          <div className="flex flex-wrap justify-center gap-3 mb-12">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  setActiveCategory(cat);
                  setLightbox(null);
                }}
                className={`px-5 py-2 text-[10px] font-semibold tracking-[0.15em] uppercase transition-all duration-300 border ${
                  activeCategory === cat
                    ? 'bg-gold text-primary border-gold'
                    : 'border-white/10 text-ivory/50 hover:text-ivory hover:border-white/30'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Grid */}
          <div className="columns-2 md:columns-3 lg:columns-4 gap-3 sm:gap-4">
            {filtered.map((img, i) => (
              <button
                key={`${img.src}-${i}`}
                onClick={() => setLightbox(i)}
                className="relative overflow-hidden group mb-3 sm:mb-4 break-inside-avoid cursor-pointer w-full block"
              >
                <img
                  src={img.src}
                  alt={img.alt}
                  className="w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-primary/0 group-hover:bg-primary/20 transition-colors duration-300" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Lightbox */}
      {lightbox !== null && filtered[lightbox] && (
        <div
          className="fixed inset-0 z-[200] bg-primary/95 backdrop-blur-xl flex items-center justify-center p-4 sm:p-12 animate-fadeIn select-none"
          onClick={() => setLightbox(null)}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null || filtered.length <= 1) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const deltaX = endX - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(deltaX) > 40) {
              if (deltaX > 0) showPrev();
              else showNext();
            }
          }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightbox(null);
            }}
            className="absolute top-5 right-5 z-10 w-10 h-10 flex items-center justify-center rounded-full border border-white/15 bg-primary/60 text-ivory/70 hover:text-ivory hover:border-gold/50 transition-colors cursor-pointer"
            aria-label="Close lightbox"
          >
            <X className="w-5 h-5" />
          </button>

          {filtered.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                showPrev();
              }}
              className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center rounded-full border border-white/15 bg-primary/70 text-ivory/80 hover:text-gold hover:border-gold/50 transition-colors cursor-pointer"
              aria-label="Previous image"
            >
              <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
          )}

          <img
            src={filtered[lightbox].src}
            alt={filtered[lightbox].alt}
            className="max-w-full max-h-[82vh] object-contain"
            onClick={(e) => e.stopPropagation()}
          />

          {filtered.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                showNext();
              }}
              className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center rounded-full border border-white/15 bg-primary/70 text-ivory/80 hover:text-gold hover:border-gold/50 transition-colors cursor-pointer"
              aria-label="Next image"
            >
              <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
          )}

          <div
            className="absolute bottom-5 inset-x-6 flex flex-col items-center gap-1 text-center pointer-events-none"
          >
            <p className="text-ivory/70 text-xs tracking-wider uppercase">
              {filtered[lightbox].alt}
            </p>
            <p className="text-gold/80 text-[11px] tracking-[0.2em] uppercase tabular-nums">
              {lightbox + 1} / {filtered.length}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
