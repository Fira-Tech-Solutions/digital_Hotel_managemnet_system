import { Link } from 'react-router-dom';
import { useState, type FormEvent } from 'react';
import { MapPin, Phone, Mail, Clock, Building2, ExternalLink } from 'lucide-react';
import { useHotel } from '../../context/HotelContext';
import { createPublicInquiry } from '../../lib/api';
import { hotel as staticHotel } from '../../data/siteData';

const footerLinks = [
  { label: 'Home', href: '/' },
  { label: 'Rooms & Suites', href: '/rooms' },
  { label: 'Dining & Lounge', href: '/dining' },
  { label: 'Conferences & Events', href: '/events' },
  { label: 'Business & Essentials', href: '/services' },
  { label: 'Stay Packages', href: '/experiences' },
  { label: 'About Us', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

export function Footer() {
  const { hotel, menuAppUrl } = useHotel();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterMsg, setNewsletterMsg] = useState<string | null>(null);

  const hotelName = hotel?.name || staticHotel.name;
  const description = hotel?.description || staticHotel.description;
  const address = hotel?.address || staticHotel.address;
  const email = hotel?.contactEmail || staticHotel.email;

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    try {
      await createPublicInquiry({
        email: newsletterEmail.trim(),
        subject: 'Newsletter & Corporate Rate Updates',
        message: `Guest subscribed to ${hotelName} updates & conference packages.`,
        serviceType: 'OTHER',
        source: 'FOOTER_NEWSLETTER',
      });
      setNewsletterMsg('Thank you! You are subscribed to Dembel View International Hotel updates.');
      setNewsletterEmail('');
    } catch {
      setNewsletterMsg('Please enter a valid email address.');
    }
  };

  return (
    <footer className="bg-[#162436] text-[#FFFFFF] border-t border-[#C26D1F]/35">
      <div className="max-w-7xl mx-auto px-6 py-16 sm:py-20">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-12">
          {/* Brand */}
          <div className="md:col-span-4 space-y-4">
            <Link to="/" className="inline-flex items-center gap-3">
              <img
                src="/logo.svg"
                alt={hotelName}
                className="w-12 h-12 rounded-xl bg-white p-1 object-contain shadow-md border border-[#C26D1F]/40"
              />
              <div>
                <span className="font-display text-xl font-semibold text-[#E89B4B] block leading-tight">
                  {hotelName}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[10px] tracking-[0.18em] uppercase text-[#FFFFFF]/75 font-semibold mt-0.5">
                  <Building2 className="w-3 h-3 text-[#C26D1F]" />
                  Wenji Mazoria, Kebele 09 · Adama
                </span>
              </div>
            </Link>

            <p className="text-[#FFFFFF]/75 text-sm font-light leading-relaxed max-w-sm">
              {description.slice(0, 190)}
            </p>

            <div className="pt-2">
              <a
                href={menuAppUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs tracking-[0.14em] uppercase font-semibold text-[#E89B4B] hover:text-white border-b border-[#C26D1F]/50 pb-1 transition-colors"
              >
                <span>Open Live Digital Menu</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Explore */}
          <div className="md:col-span-2">
            <h3 className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#E89B4B] mb-5">
              Explore
            </h3>
            <ul className="space-y-2.5">
              {footerLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    to={item.href}
                    className="text-sm text-[#FFFFFF]/75 hover:text-white transition-colors duration-200"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact & Policies */}
          <div className="md:col-span-3">
            <h3 className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#E89B4B] mb-5">
              Location &amp; Contact
            </h3>
            <ul className="space-y-3 text-sm text-[#FFFFFF]/80">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#C26D1F] shrink-0 mt-0.5" />
                <span>{address} (~1.5 km from Galma Abba Gadaa)</span>
              </li>
              <li className="flex items-start gap-2.5 tabular-nums">
                <Phone className="w-4 h-4 text-[#C26D1F] shrink-0 mt-0.5" />
                <div className="flex flex-col">
                  <a href={`tel:${staticHotel.phone.replace(/\s+/g, '')}`} className="hover:text-white transition-colors">
                    {staticHotel.phone}
                  </a>
                  <a href={`tel:${staticHotel.secondaryPhone.replace(/\s+/g, '')}`} className="hover:text-white transition-colors text-xs text-[#FFFFFF]/65">
                    {staticHotel.secondaryPhone}
                  </a>
                </div>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#C26D1F] shrink-0" />
                <a href={`mailto:${email}`} className="hover:text-white transition-colors break-all">
                  {email}
                </a>
              </li>
              <li className="flex items-start gap-2.5 pt-1 text-xs text-[#FFFFFF]/65 tabular-nums">
                <Clock className="w-4 h-4 text-[#C26D1F] shrink-0 mt-0.5" />
                <span>
                  Check-in {staticHotel.checkIn} | Check-out {staticHotel.checkOut} | 24-Hour Front Desk | Min Age {staticHotel.minCheckInAge}+
                </span>
              </li>
            </ul>
          </div>

          {/* Newsletter & Quick Actions */}
          <div className="md:col-span-3">
            <h3 className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#E89B4B] mb-4">
              Direct Reservations
            </h3>
            <p className="text-[#FFFFFF]/70 text-xs leading-relaxed mb-4">
              Reserve any of our 55 balcony rooms &amp; suites online with ETB Chapa / Telebirr or USD settlement and instant digital e-ticket.
            </p>
            <div className="flex flex-wrap gap-2 mb-6">
              <Link
                to="/booking"
                className="px-4 py-2 rounded-xl bg-[#C26D1F] text-[#FFFFFF] text-[11px] font-semibold uppercase tracking-wider hover:bg-white hover:text-[#162436] transition-colors"
              >
                Book Now
              </Link>
              <Link
                to="/booking/lookup"
                className="px-4 py-2 rounded-xl border border-[#FFFFFF]/25 text-[#FFFFFF] text-[11px] font-semibold uppercase tracking-wider hover:border-white hover:text-white transition-colors"
              >
                Find Booking
              </Link>
            </div>

            <h3 className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#E89B4B] mb-2.5">
              Stay Updates
            </h3>
            <form onSubmit={handleSubscribe} className="flex rounded-xl overflow-hidden border border-[#274060]">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Your email"
                className="flex-1 bg-[#274060]/45 px-3.5 py-2.5 text-xs text-[#FFFFFF] placeholder-[#FFFFFF]/50 focus:outline-none"
                aria-label="Email for newsletter"
              />
              <button
                type="submit"
                className="px-4 py-2.5 bg-[#C26D1F] text-[#FFFFFF] text-[10px] font-bold tracking-wider uppercase hover:bg-[#E89B4B] hover:text-[#0F172A] transition-colors cursor-pointer"
              >
                Join
              </button>
            </form>
            {newsletterMsg && (
              <p className="text-[11px] text-[#E89B4B] mt-2">{newsletterMsg}</p>
            )}
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-14 pt-8 border-t border-[#FFFFFF]/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-[#FFFFFF]/60 text-xs">
            &copy; {new Date().getFullYear()} {hotelName}. All rights reserved.
          </p>
          <div className="flex gap-6">
            <Link to="/about" className="text-[#FFFFFF]/65 text-xs hover:text-white transition-colors">
              About Property
            </Link>
            <Link to="/booking/lookup" className="text-[#FFFFFF]/65 text-xs hover:text-white transition-colors">
              Find Booking
            </Link>
            <Link to="/contact" className="text-[#FFFFFF]/65 text-xs hover:text-white transition-colors">
              24h Front Desk
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
