import { ReactNode, useEffect, useState } from 'react';

const LOCAL_HERO_FALLBACK = '/hero_frames/ezgif-frame-001.jpg';

interface PageHeroProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  image?: string;
  children?: ReactNode;
}

export function PageHero({ eyebrow, title, subtitle, image, children }: PageHeroProps) {
  const [imgSrc, setImgSrc] = useState(image || '');

  useEffect(() => {
    setImgSrc(image || '');
  }, [image]);

  return (
    <section className="relative h-[60vh] min-h-[400px] flex items-end overflow-hidden">
      {imgSrc && (
        <div className="absolute inset-0">
          <img
            src={imgSrc}
            alt={title}
            onError={() => {
              if (imgSrc !== LOCAL_HERO_FALLBACK) {
                setImgSrc(LOCAL_HERO_FALLBACK);
              }
            }}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/60 to-primary/20" />
        </div>
      )}
      {!imgSrc && (
        <div className="absolute inset-0 bg-gradient-to-b from-surface to-primary" />
      )}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-6 pb-16 sm:pb-20">
        {eyebrow && (
          <p className="text-gold text-[10px] sm:text-xs font-semibold tracking-[0.3em] uppercase mb-4 animate-fadeUp">
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-semibold text-ivory leading-tight mb-4 animate-fadeUp" style={{ animationDelay: '0.1s' }}>
          {title}
        </h1>
        {subtitle && (
          <p className="text-ivory/60 text-sm sm:text-base font-light max-w-xl leading-relaxed animate-fadeUp" style={{ animationDelay: '0.2s' }}>
            {subtitle}
          </p>
        )}
        {children}
      </div>
    </section>
  );
}
