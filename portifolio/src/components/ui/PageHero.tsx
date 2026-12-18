import { ReactNode, useEffect, useState } from 'react';

const LOCAL_HERO_FALLBACK = '/images/hero/hero-twilight-entrance.jpg';

interface PageHeroProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  image?: string;
  children?: ReactNode;
}

export function PageHero({ title, subtitle, image, children }: PageHeroProps) {
  const [imgSrc, setImgSrc] = useState(image || LOCAL_HERO_FALLBACK);

  useEffect(() => {
    setImgSrc(image || LOCAL_HERO_FALLBACK);
  }, [image]);

  return (
    <section className="relative h-[54vh] min-h-[380px] flex items-end overflow-hidden bg-white">
      {imgSrc && (
        <div className="absolute inset-0 overflow-hidden">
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
          <div className="absolute inset-0 bg-gradient-to-b from-[#162436]/60 via-[#162436]/45 to-[#162436]/25" />

          {/* Feathered bottom blur dissolving smoothly into crisp #FFFFFF page body */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 sm:h-32 backdrop-blur-md [mask-image:linear-gradient(to_top,black_0%,black_28%,transparent_100%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 sm:h-32 bg-gradient-to-t from-white via-white/60 to-transparent"
          />
        </div>
      )}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-6 pb-20 sm:pb-24 pt-24">
        <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-semibold text-white leading-tight mb-3 [text-shadow:0_2px_16px_rgba(11, 19, 30,0.65)]">
          {title}
        </h1>
        {subtitle && (
          <p className="text-white/90 text-sm sm:text-base font-normal max-w-2xl leading-relaxed [text-shadow:0_1px_10px_rgba(11, 19, 30,0.65)]">
            {subtitle}
          </p>
        )}
        {children}
      </div>
    </section>
  );
}
