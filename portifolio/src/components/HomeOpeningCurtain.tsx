import { useEffect, useState } from 'react';

type CurtainPhase = 'idle' | 'point' | 'spread' | 'open' | 'done';

/**
 * Slow, theatrical homepage opening veil:
 * 1. A luminous ray point ignites at the exact center of the viewport.
 * 2. It extends horizontally as a smooth line to both left and right screen edges.
 * 3. Upper and lower curtains split simultaneously from the horizon line to reveal the homepage.
 */
export function HomeOpeningCurtain() {
  const [phase, setPhase] = useState<CurtainPhase>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return 'done';
    }
    return 'idle';
  });

  useEffect(() => {
    if (phase === 'done') return;

    let raf1 = 0;
    let raf2 = 0;
    const timers: number[] = [];

    // Two animation frames ensure initial scale(0) paints before transitioning to 'point'
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setPhase('point');
        timers.push(window.setTimeout(() => setPhase('spread'), 650));
        timers.push(window.setTimeout(() => setPhase('open'), 1900));
        timers.push(window.setTimeout(() => setPhase('done'), 3550));
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  if (phase === 'done') return null;

  const isPointOrBeyond = phase !== 'idle';
  const isSpreadingOrOpen = phase === 'spread' || phase === 'open';
  const isOpen = phase === 'open';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[120] overflow-hidden pointer-events-none select-none"
    >
      {/* Upper Curtain Panel — slowly clears upward from the horizontal ray */}
      <div
        className="absolute top-0 left-0 right-0 h-1/2 will-change-transform"
        style={{
          background: 'linear-gradient(180deg, #0E1724 0%, #162436 85%, #1E314A 100%)',
          transform: isOpen ? 'translate3d(0, -102%, 0)' : 'translate3d(0, 0%, 0)',
          transition: 'transform 1550ms cubic-bezier(0.76, 0, 0.24, 1)',
        }}
      >
        {/* Subtle luminous horizon split edge */}
        <div
          className="absolute bottom-0 left-0 right-0 h-[1.5px] origin-center transition-opacity"
          style={{
            background:
              'linear-gradient(90deg, rgba(244, 246, 249,0.25) 0%, #E89B4B 50%, rgba(244, 246, 249,0.25) 100%)',
            boxShadow: '0 0 14px 1px rgba(244, 246, 249, 0.45)',
            opacity: isOpen ? 0.85 : 0,
            transitionDuration: '500ms',
          }}
        />
      </div>

      {/* Lower Curtain Panel — slowly clears downward from the horizontal ray */}
      <div
        className="absolute bottom-0 left-0 right-0 h-1/2 will-change-transform"
        style={{
          background: 'linear-gradient(0deg, #0E1724 0%, #162436 85%, #1E314A 100%)',
          transform: isOpen ? 'translate3d(0, 102%, 0)' : 'translate3d(0, 0%, 0)',
          transition: 'transform 1550ms cubic-bezier(0.76, 0, 0.24, 1)',
        }}
      >
        {/* Subtle luminous horizon split edge */}
        <div
          className="absolute top-0 left-0 right-0 h-[1.5px] origin-center transition-opacity"
          style={{
            background:
              'linear-gradient(90deg, rgba(244, 246, 249,0.25) 0%, #E89B4B 50%, rgba(244, 246, 249,0.25) 100%)',
            boxShadow: '0 0 14px 1px rgba(244, 246, 249, 0.45)',
            opacity: isOpen ? 0.85 : 0,
            transitionDuration: '500ms',
          }}
        />
      </div>

      {/* Stage 1 & 2 Center Horizon Ray: Ignites at center point, then spreads horizontally to edges */}
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex items-center justify-center">
        {/* Soft horizontal light aura */}
        <div
          className="absolute inset-x-0 h-8 blur-xl origin-center will-change-transform"
          style={{
            background:
              'linear-gradient(90deg, rgba(244, 246, 249,0.12) 0%, rgba(232, 155, 75,0.38) 50%, rgba(244, 246, 249,0.12) 100%)',
            transform: isSpreadingOrOpen ? 'scaleX(1)' : 'scaleX(0.02)',
            opacity: isOpen ? 0 : isPointOrBeyond ? 0.85 : 0,
            transition: isOpen
              ? 'opacity 600ms ease-out'
              : 'transform 1200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 550ms ease-out',
          }}
        />

        {/* Crisp horizontal ray beam spreading from center to both screen edges */}
        <div
          className="w-full h-[2px] origin-center will-change-transform"
          style={{
            background:
              'linear-gradient(90deg, rgba(244, 246, 249,0.65) 0%, #E89B4B 25%, #FFFFFF 50%, #E89B4B 75%, rgba(244, 246, 249,0.65) 100%)',
            boxShadow: '0 0 14px 2px rgba(244, 246, 249, 0.75), 0 0 32px 4px rgba(232, 155, 75, 0.3)',
            transform: isSpreadingOrOpen ? 'scaleX(1)' : 'scaleX(0)',
            opacity: isOpen ? 0 : isSpreadingOrOpen ? 1 : 0,
            transition: isOpen
              ? 'opacity 320ms ease-out'
              : 'transform 1180ms cubic-bezier(0.22, 1, 0.36, 1), opacity 300ms ease-out',
          }}
        />

        {/* Stage 1 Center Ray Point + Halo Spark */}
        <div
          className="absolute flex items-center justify-center will-change-transform"
          style={{
            transform: isOpen
              ? 'scale(0.3)'
              : isSpreadingOrOpen
                ? 'scale(1.1)'
                : isPointOrBeyond
                  ? 'scale(1)'
                  : 'scale(0)',
            opacity: isOpen ? 0 : isPointOrBeyond ? 1 : 0,
            transition:
              'transform 620ms cubic-bezier(0.22, 1, 0.36, 1), opacity 520ms ease-out',
          }}
        >
          <span
            className="absolute w-14 h-14 rounded-full blur-md"
            style={{
              background:
                'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(232, 155, 75,0.45) 45%, transparent 72%)',
            }}
          />
          <span
            className="absolute w-[1.5px] h-12 rounded-full"
            style={{
              background:
                'linear-gradient(180deg, transparent 0%, rgba(255,255,255,0.9) 50%, transparent 100%)',
            }}
          />
          <span className="relative w-3 h-3 rounded-full bg-white shadow-[0_0_20px_6px_rgba(255,255,255,0.85),0_0_40px_12px_rgba(232, 155, 75,0.45)]" />
        </div>
      </div>
    </div>
  );
}
