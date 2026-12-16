import { Building2 } from 'lucide-react';

interface LandingViewProps {
  onViewMenu: () => void;
}

export function LandingView({ onViewMenu }: LandingViewProps) {
  return (
    <div
      id="adama-landing-view"
      className="relative min-h-full w-full flex flex-col justify-between overflow-hidden bg-[#162436]"
    >
      {/* Background Hero Image */}
      <div className="absolute inset-0 z-0">
        <img
          src="https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1600&q=85"
          alt="Dembel View International Hotel Restaurant, Bar and Lounge"
          className="w-full h-full object-cover object-center brightness-[0.6]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#162436] via-[#162436]/50 to-[#162436]/80" />
      </div>

      <div className="pt-20" />

      {/* Center Callout */}
      <div className="relative z-10 flex flex-col items-center justify-center px-6 text-center">
        <div className="space-y-4 md:space-y-5 max-w-xs sm:max-w-sm md:max-w-2xl flex flex-col items-center">
          <img
            src="/logo.svg"
            alt="Dembel View International Hotel"
            className="w-20 h-20 md:w-24 md:h-24 rounded-2xl bg-white p-1.5 object-contain shadow-xl border border-white/30"
          />

          <h2
            id="landing-hero-tagline"
            className="font-serif-luxury text-3xl sm:text-4xl md:text-5xl font-bold text-white tracking-tight leading-tight"
          >
            Restaurant, Bar &amp; Lounge
          </h2>

          <p className="text-xs sm:text-sm md:text-base text-white/85 max-w-md leading-relaxed">
            Ethiopian breakfast, lunch &amp; dinner, Ethiopian coffee ceremonies, and evening lounge service at Dembel View International Hotel.
          </p>

          <div className="pt-2 w-full flex justify-center">
            <button
              id="btn-view-menu"
              onClick={onViewMenu}
              className="px-8 md:px-10 py-3.5 md:py-4 rounded-xl bg-[#C26D1F] hover:bg-[#274060] text-white font-bold text-xs md:text-sm tracking-[0.14em] uppercase transition-colors flex items-center justify-center shadow-lg cursor-pointer"
            >
              Explore Digital Menu
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Footer Info */}
      <div className="relative z-10 pb-10 pt-6 text-center space-y-1">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#E89B4B]">
          <Building2 className="w-3.5 h-3.5 text-[#C26D1F]" />
          <span>Wenji Mazoria, Kebele 09 · Adama</span>
        </p>
        <p className="font-serif-luxury text-sm font-semibold text-white/90">
          Dembel View International Hotel
        </p>
      </div>
    </div>
  );
}
