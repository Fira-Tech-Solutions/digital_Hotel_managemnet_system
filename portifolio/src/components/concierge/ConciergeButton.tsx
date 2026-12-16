import { useState } from 'react';
import {
  X,
  MessageSquare,
  BedDouble,
  UtensilsCrossed,
  Dumbbell,
  Presentation,
  CarFront,
  Search,
  PhoneCall,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const services = [
  { label: 'Reserve a Room (56 Rooms)', href: '/booking', icon: BedDouble },
  { label: 'Restaurant, Bar & Lounge Menu', href: '/dining', icon: UtensilsCrossed },
  { label: 'Health Club & Spa (Gym / Sauna / Massage)', href: '/wellness', icon: Dumbbell },
  { label: 'Conference, Meeting & Wedding Halls', href: '/events', icon: Presentation },
  { label: 'Guest Conveniences & Parking', href: '/services', icon: CarFront },
  { label: 'Find My Booking (OTP Lookup)', href: '/booking/lookup', icon: Search },
  { label: 'Contact 24-Hour Front Desk', href: '/contact', icon: PhoneCall },
];

export function ConciergeButton() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-5 py-3 rounded-full bg-[#3D4F24] text-white border border-white/20 text-[11px] font-semibold tracking-[0.12em] uppercase shadow-xl hover:bg-[#5D7430] transition-colors duration-200 cursor-pointer"
        aria-label="Open Melka Adama Concierge"
      >
        <MessageSquare className="w-4 h-4 text-[#F6CE55]" />
        <span>24h Front Desk</span>
      </button>

      <div
        className={`fixed inset-0 z-[90] flex items-end sm:items-center justify-end p-0 sm:p-6 transition-opacity duration-300 ${
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="absolute inset-0 bg-[#1F2912]/60 backdrop-blur-sm" onClick={() => setIsOpen(false)} />
        <div
          className={`relative z-10 w-full sm:w-96 rounded-t-2xl sm:rounded-2xl bg-white border border-[#E2E5DE] shadow-2xl overflow-hidden transition-transform duration-300 ${
            isOpen ? 'translate-y-0' : 'translate-y-full sm:translate-y-0 sm:scale-95'
          }`}
        >
          <div className="flex items-center justify-between px-6 py-4 bg-[#1F2912] text-white">
            <div className="flex items-center gap-3">
              <img src="/logo.png" alt="Melka Adama Hotel" className="w-9 h-9 rounded-lg bg-white p-0.5 object-contain" />
              <div>
                <h3 className="font-display text-lg text-[#F6CE55] font-semibold">Melka Adama Concierge</h3>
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
                  className="flex items-center gap-3 px-4 py-3 rounded-xl text-[#1F2912] hover:bg-[#F4F5F2] transition-colors text-sm font-medium"
                >
                  <Icon className="w-4 h-4 text-[#3D4F24] shrink-0" />
                  <span>{service.label}</span>
                </Link>
              );
            })}
          </div>

          <div className="px-6 py-3.5 border-t border-[#E2E5DE] bg-[#F4F5F2]">
            <p className="text-[#5A634A] text-xs text-center tabular-nums">
              +251 96 992 9292 | Check-in 14:00 | Check-out 11:00
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
