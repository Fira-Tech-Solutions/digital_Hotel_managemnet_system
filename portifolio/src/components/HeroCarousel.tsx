import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

interface HeroSlide {
  id: string;
  src: string;
  alt: string;
  headline: string;
  caption: string;
  backdropBlurClass: string;
  bgTintClass?: string;
  wrapperClass: string;
  slotAlignClass: string;
  boxSurfaceClass: string;
  ctaAlignClass: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'twilight-entrance',
    src: '/images/hero/hero-twilight-entrance.jpg',
    alt: 'Dembel View International Hotel exterior at Wenji Mazoria, Kebele 09, Adama',
    headline: 'Modern Comfort & Seamless Event Hosting at Wenji Mazoria, Adama',
    caption:
      '55 balcony rooms and suites, 24-hour front desk, and free private on-site parking in Kebele 09, Adama (~1.5 km from Galma Abba Gadaa).',
    backdropBlurClass: 'backdrop-blur-[1.5px]',
    bgTintClass: 'bg-[#162436]/35',
    wrapperClass: 'max-w-none px-5 sm:px-8 lg:pl-10 lg:pr-12',
    slotAlignClass: 'items-start justify-start pt-20 sm:pt-24 pb-10',
    boxSurfaceClass: 'max-w-lg text-left',
    ctaAlignClass: 'justify-start',
  },
  {
    id: 'garden-night',
    src: '/images/hero/hero-garden-night.jpg',
    alt: 'Dembel View International Hotel balcony rooms and evening lounge',
    headline: 'Balcony Rooms, Business Essentials & Fast Connectivity',
    caption:
      'Standard Single, Standard Double with Balcony, and Deluxe Double with Mini-Bar rooms—equipped with work desks, satellite TV, and elevator access.',
    backdropBlurClass: 'backdrop-blur-[3px]',
    bgTintClass: 'bg-[#162436]/45',
    wrapperClass: 'max-w-7xl mx-auto px-6 sm:px-10 md:px-16',
    slotAlignClass: 'items-center justify-center pt-16 pb-12',
    boxSurfaceClass: 'max-w-2xl text-center mx-auto',
    ctaAlignClass: 'justify-center',
  },
  {
    id: 'daylight-welcome',
    src: '/images/hero/hero-daylight-welcome.jpg',
    alt: 'Dembel View International Hotel conference room and full-package event hosting',
    headline: 'Conference Room, Daily Workshops & Full-Package Catering',
    caption:
      'Dedicated meeting and conference halls hosting daily workshops, seminars, Ethiopian & international dining, and full catering deliveries.',
    backdropBlurClass: 'backdrop-blur-[3px]',
    bgTintClass: 'bg-[#162436]/45',
    wrapperClass: 'max-w-7xl mx-auto px-6 sm:px-10 md:px-16',
    slotAlignClass: 'items-center justify-center pt-16 pb-12',
    boxSurfaceClass: 'max-w-2xl text-center mx-auto',
    ctaAlignClass: 'justify-center',
  },
];

const SLIDE_TRANSITION_LOCK_MS = 850;

export function HeroCarousel() {
  const runwayRef = useRef<HTMLElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeIdxRef = useRef(0);
  const isLockedRef = useRef(false);
  const lockTimerRef = useRef<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const touchAxisRef = useRef<'x' | 'y' | null>(null);

  useEffect(() => {
    const maxIndex = HERO_SLIDES.length - 1;

    const triggerLock = () => {
      isLockedRef.current = true;
      if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
      lockTimerRef.current = window.setTimeout(() => {
        isLockedRef.current = false;
      }, SLIDE_TRANSITION_LOCK_MS);
    };

    const goToSlide = (nextIdx: number, syncScroll: boolean) => {
      const clamped = Math.max(0, Math.min(maxIndex, nextIdx));
      if (clamped !== activeIdxRef.current) {
        activeIdxRef.current = clamped;
        setActiveIndex(clamped);
      }
      if (syncScroll && runwayRef.current) {
        const runway = runwayRef.current;
        const runwayTop = window.scrollY + runway.getBoundingClientRect().top;
        const totalTravel = Math.max(1, runway.offsetHeight - window.innerHeight);
        const targetY = runwayTop + (clamped / maxIndex) * totalTravel;
        window.scrollTo({ top: targetY, behavior: 'auto' });
      }
    };

    const isRunwayPinned = () => {
      const runway = runwayRef.current;
      if (!runway) return false;
      const rect = runway.getBoundingClientRect();
      const totalTravel = Math.max(1, runway.offsetHeight - window.innerHeight);
      return rect.top <= 4 && rect.top >= -totalTravel - 4;
    };

    const onWheel = (e: WheelEvent) => {
      if (!isRunwayPinned()) return;

      if (isLockedRef.current) {
        e.preventDefault();
        return;
      }

      if (e.deltaY > 10 && activeIdxRef.current < maxIndex) {
        e.preventDefault();
        triggerLock();
        goToSlide(activeIdxRef.current + 1, true);
      } else if (e.deltaY < -10 && activeIdxRef.current > 0) {
        e.preventDefault();
        triggerLock();
        goToSlide(activeIdxRef.current - 1, true);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      touchStartXRef.current = e.touches[0].clientX;
      touchStartYRef.current = e.touches[0].clientY;
      touchAxisRef.current = null;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (
        touchStartXRef.current === null ||
        touchStartYRef.current === null ||
        e.touches.length !== 1
      ) {
        return;
      }
      const dx = e.touches[0].clientX - touchStartXRef.current;
      const dy = e.touches[0].clientY - touchStartYRef.current;

      if (!touchAxisRef.current && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
        touchAxisRef.current = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      }

      if (touchAxisRef.current === 'x' && isRunwayPinned()) {
        e.preventDefault();
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (touchStartXRef.current === null || touchStartYRef.current === null) return;
      const touch = e.changedTouches[0];
      const dx = touch.clientX - touchStartXRef.current;
      const dy = touch.clientY - touchStartYRef.current;
      const axis = touchAxisRef.current;

      touchStartXRef.current = null;
      touchStartYRef.current = null;
      touchAxisRef.current = null;

      const isHorizontalSwipe =
        axis === 'x' || (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy));

      if (!isHorizontalSwipe || isLockedRef.current) return;

      if (dx < -36 && activeIdxRef.current < maxIndex) {
        triggerLock();
        goToSlide(activeIdxRef.current + 1, true);
      } else if (dx > 36 && activeIdxRef.current > 0) {
        triggerLock();
        goToSlide(activeIdxRef.current - 1, true);
      }
    };

    const onScroll = () => {
      if (isLockedRef.current || !runwayRef.current) return;
      const runway = runwayRef.current;
      const rect = runway.getBoundingClientRect();
      const totalTravel = Math.max(1, runway.offsetHeight - window.innerHeight);
      const raw = Math.max(0, Math.min(1, -rect.top / totalTravel));

      const thresholdIdx = raw < 0.25 ? 0 : raw < 0.75 ? 1 : 2;
      if (thresholdIdx !== activeIdxRef.current) {
        triggerLock();
        goToSlide(thresholdIdx, false);
      }
    };

    const runwayEl = runwayRef.current;
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('scroll', onScroll, { passive: true });
    runwayEl?.addEventListener('touchstart', onTouchStart, { passive: true });
    runwayEl?.addEventListener('touchmove', onTouchMove, { passive: false });
    runwayEl?.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onScroll);
      runwayEl?.removeEventListener('touchstart', onTouchStart);
      runwayEl?.removeEventListener('touchmove', onTouchMove);
      runwayEl?.removeEventListener('touchend', onTouchEnd);
      if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
    };
  }, []);

  return (
    <section
      id="hero-showcase"
      ref={runwayRef}
      aria-label="Dembel View International Hotel showcase"
      style={{ height: `${HERO_SLIDES.length * 100}vh` }}
      className="relative w-full bg-[#162436] select-none touch-pan-y"
    >
      {/* Sticky full-viewport frame: each scroll swaps cleanly and completely to the next slide under the transparent navbar */}
      <div className="sticky top-0 h-screen w-full overflow-hidden">
        <div
          className="flex h-full w-full transition-transform duration-[850ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
          style={{ transform: `translate3d(-${activeIndex * 100}%, 0, 0)` }}
        >
          {HERO_SLIDES.map((slide, idx) => {
            const offset = idx - activeIndex;
            const fgParallaxPx = offset === 0 ? 0 : offset > 0 ? 64 : -64;

            return (
              <div key={slide.id} className="relative h-full w-full shrink-0 overflow-hidden">
                <img
                  src={slide.src}
                  alt={slide.alt}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  draggable={false}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
                />

                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 ${slide.backdropBlurClass}`}
                />

                {slide.bgTintClass && (
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 ${slide.bgTintClass}`}
                  />
                )}

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#162436]/65 via-[#162436]/25 to-transparent"
                />

                {/* Foreground text layer — unified Merriweather + Plus Jakarta Sans typography */}
                <div
                  className={`relative z-10 h-full w-full flex flex-col will-change-transform ${slide.wrapperClass} ${slide.slotAlignClass}`}
                  style={{
                    transform: `translate3d(${fgParallaxPx}px, 0, 0)`,
                    opacity: offset === 0 ? 1 : 0,
                    pointerEvents: offset === 0 ? 'auto' : 'none',
                    transition:
                      'transform 850ms cubic-bezier(0.22, 1, 0.36, 1), opacity 500ms ease-out',
                  }}
                >
                  <div className={`space-y-4 select-text ${slide.boxSurfaceClass}`}>
                    <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold leading-[1.12] tracking-tight text-white [text-shadow:0_2px_18px_rgba(15,23,42,0.85)]">
                      {slide.headline}
                    </h1>

                    <p className="font-sans text-sm sm:text-base text-white/95 leading-relaxed [text-shadow:0_2px_12px_rgba(15,23,42,0.85)]">
                      {slide.caption}
                    </p>

                    <div className={`flex flex-wrap items-center gap-3 pt-1 ${slide.ctaAlignClass}`}>
                      <Link
                        to="/booking"
                        className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#C26D1F] text-white hover:bg-[#274060] hover:text-white text-xs font-semibold tracking-[0.08em] uppercase shadow-lg transition-colors duration-200"
                      >
                        Book Your Stay
                      </Link>

                      <Link
                        to="/rooms"
                        className="inline-flex items-center justify-center px-6 py-3 rounded-xl border border-white/70 bg-[#162436]/45 backdrop-blur-xs text-white hover:bg-white hover:text-[#162436] text-xs font-semibold tracking-[0.08em] uppercase transition-colors duration-200"
                      >
                        Explore Rooms
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
