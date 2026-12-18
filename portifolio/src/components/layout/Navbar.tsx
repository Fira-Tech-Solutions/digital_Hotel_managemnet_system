import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, Star, Search } from 'lucide-react';
import { useHotel } from '../../context/HotelContext';

const navItems = [
  { label: 'Home', href: '/' },
  { label: 'Rooms', href: '/rooms' },
  { label: 'Dining', href: '/dining' },
  { label: 'Health Club', href: '/wellness' },
  { label: 'Events', href: '/events' },
  { label: 'Services', href: '/services' },
  { label: 'Gallery', href: '/gallery' },
  { label: 'Contact', href: '/contact' },
];

function isActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  return pathname.startsWith(href);
}

export function Navbar() {
  const { hotel } = useHotel();
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  const hotelName = hotel?.name || 'Melka Adama Hotel';

  useEffect(() => {
    const handleScroll = () => {
      const heroEl = document.getElementById('hero-showcase');
      if (heroEl && location.pathname === '/') {
        setScrolled(heroEl.getBoundingClientRect().bottom <= 88);
      } else {
        setScrolled(window.scrollY > 40);
      }
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [location.pathname]);

  useEffect(() => {
    setIsOpen(false);
  }, [location]);

  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const renderDesktopLink = (item: (typeof navItems)[number]) => {
    const active = isActive(location.pathname, item.href);
    return (
      <Link
        key={item.href}
        to={item.href}
        className={`text-[11px] font-semibold tracking-[0.12em] uppercase transition-colors duration-200 whitespace-nowrap relative py-1 ${
          active
            ? scrolled
              ? 'text-[#162436]'
              : 'text-[#E89B4B]'
            : scrolled
              ? 'text-[#162436]/70 hover:text-[#162436]'
              : 'text-[#FFFFFF]/80 hover:text-[#FFFFFF]'
        }`}
      >
        {item.label}
        {active && (
          <span className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full bg-[#C26D1F]" />
        )}
      </Link>
    );
  };

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? 'bg-white/95 backdrop-blur-md border-b border-[#DCE2EA] shadow-sm'
            : 'bg-gradient-to-b from-[#162436]/80 via-[#162436]/40 to-transparent backdrop-blur-[2px]'
        }`}
      >
        <nav
          className="max-w-7xl mx-auto px-3.5 sm:px-8 lg:px-12 xl:px-16 h-16 sm:h-20 grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:gap-2 lg:gap-4"
          aria-label="Main navigation"
        >
          {/* Left: First half of desktop nav + mobile hamburger */}
          <div className="col-start-1 flex items-center justify-start">
            <button
              onClick={() => setIsOpen(true)}
              className={`lg:hidden p-2 rounded-xl transition-colors ${
                scrolled
                  ? 'text-[#162436] hover:bg-[#162436]/10'
                  : 'text-[#FFFFFF] hover:bg-white/10'
              }`}
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="hidden lg:flex items-center justify-start gap-3.5 xl:gap-6">
              {navItems.slice(0, 4).map(renderDesktopLink)}
            </div>
          </div>

          {/* Center: Brand Logo (centered via 3-column grid) */}
          <Link
            to="/"
            className="col-start-2 justify-self-center flex items-center justify-center gap-2 sm:gap-2.5 px-1 sm:px-2 xl:px-4 group"
            aria-label={`${hotelName} Home`}
          >
            <img
              src="/logo.png"
              alt={hotelName}
              className="w-8 h-8 sm:w-10 sm:h-10 xl:w-11 xl:h-11 rounded-xl bg-white p-0.5 object-contain shadow-sm border border-[#C26D1F]/40 shrink-0"
            />
            <div className="flex flex-col leading-none">
              <span
                className={`font-display text-[13px] sm:text-base xl:text-lg font-bold tracking-[0.04em] sm:tracking-[0.06em] whitespace-nowrap transition-colors ${
                  scrolled ? 'text-[#162436]' : 'text-[#FFFFFF]'
                }`}
              >
                Melka Adama
              </span>
              <span className="flex items-center gap-1 text-[8px] sm:text-[9px] font-semibold tracking-[0.14em] sm:tracking-[0.18em] uppercase text-[#C26D1F] mt-0.5 whitespace-nowrap">
                <Star className="w-2.5 h-2.5 fill-[#C26D1F] text-[#C26D1F]" />
                <span>3-Star Hotel</span>
              </span>
            </div>
          </Link>

          {/* Right: Second half of desktop nav + actions */}
          <div className="col-start-3 flex items-center justify-end gap-2 sm:gap-3 xl:gap-5">
            <div className="hidden lg:flex items-center gap-3 xl:gap-5">
              {navItems.slice(4).map(renderDesktopLink)}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <Link
                to="/booking/lookup"
                title="Find My Booking"
                aria-label="Find My Booking"
                className={`hidden sm:inline-flex items-center gap-1.5 p-2 xl:px-2.5 xl:py-2 rounded-xl text-[11px] font-semibold tracking-[0.08em] uppercase transition-colors whitespace-nowrap ${
                  scrolled
                    ? 'text-[#162436] hover:bg-[#162436]/10'
                    : 'text-[#FFFFFF]/85 hover:bg-white/10'
                }`}
              >
                <Search className="w-3.5 h-3.5 text-[#C26D1F] shrink-0" />
                <span className="hidden 2xl:inline">Find Stay</span>
              </Link>

              <Link
                to="/booking"
                className={`px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[10px] sm:text-[11px] font-semibold tracking-[0.1em] sm:tracking-[0.12em] uppercase transition-all duration-300 shadow-sm whitespace-nowrap ${
                  scrolled
                    ? 'bg-[#162436] text-[#FFFFFF] hover:bg-[#274060]'
                    : 'bg-[#C26D1F] text-white hover:bg-white hover:text-[#162436]'
                }`}
              >
                Book Stay
              </Link>
            </div>
          </div>
        </nav>
      </header>

      {/* Mobile drawer */}
      <div
        className={`fixed inset-0 z-[100] lg:hidden transition-all duration-300 ${
          isOpen ? 'opacity-100 visible' : 'opacity-0 invisible'
        }`}
      >
        <div
          className={`absolute inset-0 bg-[#162436]/70 backdrop-blur-sm transition-opacity duration-300 ${
            isOpen ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={() => setIsOpen(false)}
        />

        <div
          className={`absolute inset-y-0 left-0 w-[84%] max-w-sm bg-[#FFFFFF] border-r border-[#162436]/15 flex flex-col shadow-2xl transition-transform duration-300 ease-out ${
            isOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between px-6 h-16 bg-[#162436] text-[#FFFFFF]">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt={hotelName}
                className="w-9 h-9 rounded-xl bg-white p-0.5 object-contain border border-[#C26D1F]/30"
              />
              <span className="font-display text-lg font-semibold text-[#E89B4B]">
                Melka Adama
              </span>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-[#FFFFFF]/70 hover:text-white p-1"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-1">
            {navItems.map((item) => {
              const active = isActive(location.pathname, item.href);
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  className={`flex items-center justify-between py-3 px-3 rounded-xl font-display text-lg font-medium transition-colors ${
                    active
                      ? 'bg-[#162436]/10 text-[#162436] font-semibold'
                      : 'text-[#162436]/75 hover:bg-[#162436]/5 hover:text-[#162436]'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && <span className="w-2 h-2 rounded-full bg-[#C26D1F]" />}
                </Link>
              );
            })}
            <Link
              to="/booking/lookup"
              className="flex items-center gap-2 py-3 px-3 rounded-xl text-sm font-semibold text-[#274060] hover:bg-[#162436]/5"
            >
              <Search className="w-4 h-4" /> Find My Booking (OTP)
            </Link>
          </div>

          <div className="p-6 border-t border-[#162436]/15 bg-white">
            <Link
              to="/booking"
              className="block w-full text-center px-6 py-3.5 rounded-xl bg-[#162436] text-[#FFFFFF] text-xs tracking-[0.16em] uppercase font-semibold hover:bg-[#274060] transition-colors"
            >
              Check Availability &amp; Book
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
