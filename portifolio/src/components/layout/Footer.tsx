import { Link } from 'react-router-dom';
import { useState, type FormEvent } from 'react';
import { MapPin, Phone, Mail, Clock, Star, ExternalLink } from 'lucide-react';
import { useHotel } from '../../context/HotelContext';
import { createPublicInquiry } from '../../lib/api';
import { hotel as staticHotel } from '../../data/siteData';

const footerLinks = [
  { label: 'Home', href: '/' },
  { label: 'Rooms & Suites', href: '/rooms' },
  { label: 'Dining & Lounge', href: '/dining' },
  { label: 'Health Club & Spa', href: '/wellness' },
  { label: 'Conferences & Weddings', href: '/events' },
  { label: 'Guest Conveniences', href: '/services' },
  { label: 'About Us', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

export function Footer() {
  const { hotel, menuAppUrl } = useHotel();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterMsg, setNewsletterMsg] = useState<string | null>(null);

  const hotelName = hotel?.name || staticHotel.name;
  const description =
    hotel?.description || staticHotel.description;
  const address = hotel?.address || staticHotel.address;
  const phone = hotel?.contactPhone || `${staticHotel.phone} / ${staticHotel.secondaryPhone}`;
  const email = hotel?.contactEmail || staticHotel.email;

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    try {
      await createPublicInquiry({
        email: newsletterEmail.trim(),
        subject: 'Newsletter & Hospitality Updates',
        message: `Guest subscribed to ${hotelName} updates & seasonal packages.`,
        serviceType: 'OTHER',
        source: 'FOOTER_NEWSLETTER',
      });
      setNewsletterMsg('Thank you! You are subscribed to Melka Adama Hotel updates.');
      setNewsletterEmail('');
    } catch {
      setNewsletterMsg('Please enter a valid email address.');
    }
  };

  return (
    <footer className="bg-[#162436] text-[#FFFFFF] border-t border-[#C26D1F]/25">
      <div className="max-w-7xl mx-auto px-6 py-16 sm:py-20">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-12">
          {/* Brand */}
          <div className="md:col-span-4 space-y-4">
            <Link to="/" className="inline-flex items-center gap-3">
              <img
                src="/logo.png"
                alt={hotelName}
                className="w-12 h-12 rounded-xl bg-white p-1 object-contain shadow-md border border-[#C26D1F]/40"
              />
              <div>
                <span className="font-display text-2xl font-semibold text-[#E89B4B] block leading-tight">
                  {hotelName}
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] tracking-[0.2em] uppercase text-[#C26D1F] font-semibold">
                  <Star className="w-3 h-3 fill-[#C26D1F]" />
                  Oromia Tourism 3-Star Award Winner
                </span>
              </div>
            </Link>

            <p className="text-[#FFFFFF]/70 text-sm font-light leading-relaxed max-w-sm">
              {description.slice(0, 180)}
            </p>

            <div className="flex items-center gap-3 pt-1">
              <a
                href={staticHotel.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Facebook ${staticHotel.facebook}`}
                title={`Facebook (${staticHotel.facebook})`}
                className="w-10 h-10 rounded-xl bg-[#162436]/60 border border-[#274060]/50 flex items-center justify-center text-[#FFFFFF]/85 hover:bg-[#162436] hover:border-white/50 hover:text-white transition-colors"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                  <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.6-1.5h1.6V4.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1V11H7.6v3h2.7v8h3.2z" />
                </svg>
              </a>
              <a
                href={staticHotel.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Instagram ${staticHotel.instagram}`}
                title={`Instagram (${staticHotel.instagram})`}
                className="w-10 h-10 rounded-xl bg-[#162436]/60 border border-[#274060]/50 flex items-center justify-center text-[#FFFFFF]/85 hover:bg-[#162436] hover:border-white/50 hover:text-white transition-colors"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </a>
              <a
                href={staticHotel.tiktokUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`TikTok ${staticHotel.tiktok}`}
                title={`TikTok (${staticHotel.tiktok})`}
                className="w-10 h-10 rounded-xl bg-[#162436]/60 border border-[#274060]/50 flex items-center justify-center text-[#FFFFFF]/85 hover:bg-[#162436] hover:border-white/50 hover:text-white transition-colors"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                  <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.3a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.71a8.21 8.21 0 0 0 4.77 1.52V6.78a4.85 4.85 0 0 1-1.01-.09z" />
                </svg>
              </a>
            </div>

            <div className="pt-2">
              <a
                href={menuAppUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs tracking-[0.14em] uppercase font-semibold text-[#E89B4B] hover:text-white border-b border-[#C26D1F]/40 pb-1 transition-colors"
              >
                <span>Open Live Digital Menu</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Explore */}
          <div className="md:col-span-2">
            <h3 className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#C26D1F] mb-5">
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
            <h3 className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#C26D1F] mb-5">
              Location &amp; Contact
            </h3>
            <ul className="space-y-3 text-sm text-[#FFFFFF]/75">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#C26D1F] shrink-0 mt-0.5" />
                <span>{address}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[#C26D1F] shrink-0 mt-0.5" />
                <div className="flex flex-col">
                  <a href={`tel:${staticHotel.phone.replace(/\s+/g, '')}`} className="hover:text-white transition-colors">
                    {staticHotel.phone}
                  </a>
                  <a href={`tel:${staticHotel.secondaryPhone.replace(/\s+/g, '')}`} className="hover:text-white transition-colors text-xs text-[#FFFFFF]/60">
                    {staticHotel.secondaryPhone}
                  </a>
                </div>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#C26D1F] shrink-0" />
                <a href={`mailto:${email}`} className="hover:text-white transition-colors">
                  {email}
                </a>
              </li>
              <li className="flex items-start gap-2.5 pt-1 text-xs text-[#FFFFFF]/65">
                <Clock className="w-4 h-4 text-[#C26D1F] shrink-0 mt-0.5" />
                <span>
                  Check-in {staticHotel.checkIn} | Check-out {staticHotel.checkOut} | 24-Hour Front Desk | Min Age {staticHotel.minCheckInAge}
                </span>
              </li>
            </ul>
          </div>

          {/* Newsletter & Quick Actions */}
          <div className="md:col-span-3">
            <h3 className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#C26D1F] mb-4">
              Direct Reservations
            </h3>
            <p className="text-[#FFFFFF]/70 text-xs leading-relaxed mb-4">
              Reserve any of our 56 rooms &amp; suites online with ETB Chapa / Telebirr or USD settlement and instant digital e-ticket.
            </p>
            <div className="flex flex-wrap gap-2 mb-6">
              <Link
                to="/booking"
                className="px-4 py-2 rounded-xl bg-[#C26D1F] text-white text-[11px] font-semibold uppercase tracking-wider hover:bg-white hover:text-[#162436] transition-colors"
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

            <h3 className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#C26D1F] mb-2.5">
              Stay Updates
            </h3>
            <form onSubmit={handleSubscribe} className="flex rounded-xl overflow-hidden border border-[#274060]/50">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Your email"
                className="min-w-0 flex-1 bg-[#162436]/40 px-3.5 py-2.5 text-xs text-[#FFFFFF] placeholder-[#FFFFFF]/45 focus:outline-none"
                aria-label="Email for newsletter"
              />
              <button
                type="submit"
                className="px-4 py-2.5 bg-[#C26D1F] text-white text-[10px] font-bold tracking-wider uppercase hover:bg-white hover:text-[#162436] transition-colors cursor-pointer"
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
        <div className="mt-14 pt-8 pb-24 sm:pb-0 border-t border-[#FFFFFF]/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <p className="text-[#FFFFFF]/55 text-xs">
            &copy; {new Date().getFullYear()} {hotelName}. All rights reserved.
          </p>
          <div className="flex gap-6">
            <Link to="/about" className="text-[#FFFFFF]/60 text-xs hover:text-white transition-colors">
              About Property
            </Link>
            <Link to="/booking/lookup" className="text-[#FFFFFF]/60 text-xs hover:text-white transition-colors">
              Find Booking
            </Link>
            <Link to="/contact" className="text-[#FFFFFF]/60 text-xs hover:text-white transition-colors">
              24h Front Desk
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
