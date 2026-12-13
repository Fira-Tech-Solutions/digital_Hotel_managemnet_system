import { Link } from 'react-router-dom';
import { useState, type FormEvent } from 'react';
import { useHotel } from '../../context/HotelContext';
import { createPublicInquiry } from '../../lib/api';

const footerLinks = [
  { label: 'Home', href: '/' },
  { label: 'Rooms & Suites', href: '/rooms' },
  { label: 'Dining', href: '/dining' },
  { label: 'Experiences', href: '/experiences' },
  { label: 'Wellness', href: '/wellness' },
  { label: 'Events', href: '/events' },
  { label: 'Gallery', href: '/gallery' },
  { label: 'Contact', href: '/contact' },
];

export function Footer() {
  const { hotel, menuAppUrl } = useHotel();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterMsg, setNewsletterMsg] = useState<string | null>(null);

  const hotelName = hotel?.name || 'Adama Hotel';
  const brandShort = hotelName.split(/\s+/)[0].toUpperCase();
  const description =
    hotel?.description ||
    'A sanctuary of refined elegance offering luxury suites, curated dining, and attentive hospitality.';
  const address = hotel?.address || 'Adama, Ethiopia';
  const phone = hotel?.contactPhone || '+251-22-111-0000';
  const email = hotel?.contactEmail || 'info@adama-hotel.com';

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    try {
      await createPublicInquiry({
        email: newsletterEmail.trim(),
        subject: 'Newsletter Subscription',
        message: `Guest subscribed to ${hotelName} updates & offers.`,
        serviceType: 'OTHER',
      });
      setNewsletterMsg('Subscribed! Thank you.');
      setNewsletterEmail('');
    } catch {
      setNewsletterMsg('Please enter a valid email.');
    }
  };

  return (
    <footer className="bg-primary border-t border-white/5">
      <div className="max-w-7xl mx-auto px-6 py-16 sm:py-20">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12 md:gap-8">
          {/* Brand */}
          <div className="md:col-span-1">
            <Link to="/" className="flex items-center gap-3 font-display text-2xl tracking-[0.2em] text-gold font-semibold">
              {hotel?.logoUrl && (
                <img src={hotel.logoUrl} alt={hotelName} className="w-8 h-8 rounded-full object-cover border border-gold/40" />
              )}
              <span>{brandShort}</span>
            </Link>
            <p className="text-ivory/40 text-sm font-light leading-relaxed mt-4 max-w-xs">
              {description.slice(0, 140)}
            </p>
            <a
              href={menuAppUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-block mt-4 text-[10px] tracking-[0.18em] uppercase text-gold hover:text-gold-light border-b border-gold/40 pb-0.5"
            >
              Open Live Digital Menu
            </a>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-[10px] font-semibold tracking-[0.2em] uppercase text-ivory/40 mb-5">Explore</h3>
            <ul className="space-y-3">
              {footerLinks.map((item) => (
                <li key={item.href}>
                  <Link to={item.href} className="text-sm text-ivory/50 hover:text-gold transition-colors duration-300">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-[10px] font-semibold tracking-[0.2em] uppercase text-ivory/40 mb-5">Contact</h3>
            <ul className="space-y-3 text-sm text-ivory/50">
              <li>{address}</li>
              <li><a href={`tel:${phone}`} className="hover:text-gold transition-colors">{phone}</a></li>
              <li><a href={`mailto:${email}`} className="hover:text-gold transition-colors">{email}</a></li>
              <li className="pt-2 text-ivory/30 text-xs">Reception: 24 Hours</li>
            </ul>
          </div>

          {/* Newsletter */}
          <div>
            <h3 className="text-[10px] font-semibold tracking-[0.2em] uppercase text-ivory/40 mb-5">Reservations</h3>
            <p className="text-ivory/40 text-xs leading-relaxed mb-6">
              Book rooms directly online with instant confirmation from our front desk.
            </p>
            <h3 className="text-[10px] font-semibold tracking-[0.2em] uppercase text-ivory/40 mb-3">Newsletter</h3>
            <form onSubmit={handleSubscribe} className="flex">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Your email"
                className="flex-1 bg-surface border border-white/10 px-4 py-2.5 text-xs text-ivory placeholder-ivory/30 focus:outline-none focus:border-gold/50 transition-colors"
                aria-label="Email for newsletter"
              />
              <button
                type="submit"
                className="px-4 py-2.5 bg-gold text-primary text-[10px] font-semibold tracking-wider uppercase hover:bg-gold-light transition-colors"
              >
                Join
              </button>
            </form>
            {newsletterMsg && (
              <p className="text-[11px] text-gold mt-2">{newsletterMsg}</p>
            )}
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-16 pt-8 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-ivory/25 text-xs">
            &copy; {new Date().getFullYear()} {hotelName}. All rights reserved.
          </p>
          <div className="flex gap-6">
            <Link to="/about" className="text-ivory/25 text-xs hover:text-ivory/50 transition-colors">About Property</Link>
            <Link to="/contact" className="text-ivory/25 text-xs hover:text-ivory/50 transition-colors">Contact Desk</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
