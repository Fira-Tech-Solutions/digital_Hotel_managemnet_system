import { useState } from 'react';
import {
  X,
  MessageSquare,
  BedDouble,
  UtensilsCrossed,
  Presentation,
  CarFront,
  Search,
  PhoneCall,
  Briefcase,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const services = [
  { label: 'Reserve a Room (55 Rooms)', href: '/booking', icon: BedDouble },
  { label: 'Restaurant, Bar & Lounge Menu', href: '/dining', icon: UtensilsCrossed },
  { label: 'Conference & Full-Package Events', href: '/events', icon: Presentation },
  { label: 'Business Center & Guest Essentials', href: '/services', icon: Briefcase },
  { label: 'Free Private Parking & 24h Desk', href: '/about', icon: CarFront },
  { label: 'Find My Booking (OTP Lookup)', href: '/booking/lookup', icon: Search },
  { label: 'Contact 24-Hour Front Desk', href: '/contact', icon: PhoneCall },
];

export function ConciergeButton() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-5 py-3 rounded-full bg-[#162436] text-white border border-[#E89B4B]/40 text-[11px] font-semibold tracking-[0.12em] uppercase shadow-xl hover:bg-[#274060] transition-colors duration-200 cursor-pointer"
        aria-label="Open Dembel View Concierge"
      >
        <MessageSquare className="w-4 h-4 text-[#E89B4B]" />
        <span>24h Front Desk</span>
      </button>

      <div
        className={`fixed inset-0 z-[90] flex items-end sm:items-center justify-end p-0 sm:p-6 transition-opacity duration-300 ${
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="absolute inset-0 bg-[#162436]/65 backdrop-blur-sm" onClick={() => setIsOpen(false)} />
        <div
          className={`relative z-10 w-full sm:w-96 rounded-t-2xl sm:rounded-2xl bg-white border border-[#DCE2EA] shadow-2xl overflow-hidden transition-transform duration-300 ${
            isOpen ? 'translate-y-0' : 'translate-y-full sm:translate-y-0 sm:scale-95'
          }`}
        >
          <div className="flex items-center justify-between px-6 py-4 bg-[#162436] text-white">
            <div className="flex items-center gap-3">
              <img src="/logo.svg" alt="Dembel View International Hotel" className="w-9 h-9 rounded-lg bg-white p-0.5 object-contain" />
              <div>
                <h3 className="font-display text-lg text-[#E89B4B] font-semibold">Dembel View Desk</h3>
                <p className="text-white/75 text-xs">24-Hour Front Desk Assistance</p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-white/75 hover:text-white transition-colors p-1"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 space-y-1">
            {services.map((service) => {
              const Icon = service.icon;
              return (
                <Link
                  key={service.label}
                  to={service.href}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl text-[#0F172A] hover:bg-[#F4F6F9] transition-colors text-sm font-medium"
                >
                  <Icon className="w-4 h-4 text-[#C26D1F] shrink-0" />
                  <span>{service.label}</span>
                </Link>
              );
            })}
          </div>

          <div className="px-6 py-3.5 border-t border-[#DCE2EA] bg-[#F4F6F9]">
            <p className="text-[#475569] text-xs text-center tabular-nums">
              +251 93 030 3712 | Check-in 14:00 | Check-out 11:00
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
