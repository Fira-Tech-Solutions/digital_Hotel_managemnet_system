import { Star } from 'lucide-react';

interface LandingViewProps {
  onViewMenu: () => void;
}

export function LandingView({ onViewMenu }: LandingViewProps) {
  return (
    <div
      id="adama-landing-view"
      className="relative min-h-full w-full flex flex-col justify-between overflow-hidden bg-[#1F2912]"
    >
      {/* Background Hero Image */}
      <div className="absolute inset-0 z-0">
        <img
          src="https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1600&q=85"
          alt="Melka Adama Hotel Restaurant, Bar and Lounge"
          className="w-full h-full object-cover object-center brightness-[0.6]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1F2912] via-[#1F2912]/45 to-[#1F2912]/75" />
      </div>

      <div className="pt-20" />

      {/* Center Callout */}
      <div className="relative z-10 flex flex-col items-center justify-center px-6 text-center">
        <div className="space-y-4 md:space-y-5 max-w-xs sm:max-w-sm md:max-w-2xl flex flex-col items-center">
          <img
            src="/logo.png"
            alt="Melka Adama Hotel"
            className="w-20 h-20 md:w-24 md:h-24 rounded-2xl bg-white p-1.5 object-contain shadow-xl border border-white/30"
          />

          <h2
            id="landing-hero-tagline"
            className="font-serif-luxury text-3xl sm:text-4xl md:text-5xl font-bold text-white tracking-tight leading-tight"
          >
            Restaurant, Bar &amp; Lounge
          </h2>

          <p className="text-xs sm:text-sm md:text-base text-white/85 max-w-md leading-relaxed">
            Authentic Ethiopian and international cuisine, fresh breakfast service, and room dining at Melka Adama Hotel.
          </p>

          <div className="pt-2 w-full flex justify-center">
            <button
              id="btn-view-menu"
              onClick={onViewMenu}
              className="px-8 md:px-10 py-3.5 md:py-4 rounded-xl bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white text-[#1F2912] font-bold text-xs md:text-sm tracking-[0.14em] uppercase transition-colors flex items-center justify-center shadow-lg cursor-pointer"
            >
              Explore Digital Menu
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Footer Info */}
      <div className="relative z-10 pb-10 pt-6 text-center space-y-1">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#F6CE55]">
          <Star className="w-3 h-3 fill-[#F6CE55]" />
          <span>Oromia Tourism 3-Star Hospitality | Opposite Aba Gadaa Conference Center</span>
        </p>
        <p className="font-serif-luxury text-sm font-semibold text-white/90">
          Melka Adama Hotel
        </p>
      </div>
    </div>
  );
}
