import { useState, type FormEvent } from 'react';
import { MapPin, Phone, Mail, Clock, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { SectionHeader } from '../components/ui/SectionHeader';
import { Button } from '../components/ui/Button';
import { useHotel } from '../context/HotelContext';
import { createPublicInquiry } from '../lib/api';

export default function ContactPage() {
  const { hotel, operatingHours } = useHotel();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('Reservation Inquiry');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const address = hotel?.address || 'Adama, Ethiopia';
  const phoneDisplay = hotel?.contactPhone || '+251-22-111-0000';
  const emailDisplay = hotel?.contactEmail || 'info@adama-hotel.com';

  const todaySchedule = operatingHours[0];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmittedMsg(null);
    setSubmitError(null);
    try {
      const serviceType = subject.toLowerCase().includes('spa') ? 'SPA' : 'CONCIERGE';
      await createPublicInquiry({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        subject,
        message: message.trim(),
        serviceType,
        source: 'CONTACT_PAGE',
      });
      setSubmittedMsg('Thank you! Your inquiry has been sent to our Front Desk team.');
      setFirstName('');
      setLastName('');
      setEmail('');
      setPhone('');
      setMessage('');
    } catch (err: any) {
      setSubmitError(err?.message || 'Unable to send message. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHero
        eyebrow="Contact"
        title="Get in Touch"
        subtitle={`Reach ${hotel?.name || 'Adama Hotel'} directly — inquiries go straight to our live Front Desk team.`}
        image="https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=1200&q=80"
      />
      <section className="py-24 sm:py-32 px-6">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-12">
          {/* Contact Info */}
          <div>
            <SectionHeader eyebrow="Reach Us" title="Contact Information" align="left" />
            <div className="space-y-6 mb-10">
              <div className="flex items-start gap-4">
                <MapPin className="w-5 h-5 text-gold mt-0.5 shrink-0" />
                <div>
                  <p className="text-ivory text-sm font-medium mb-1">Address</p>
                  <p className="text-ivory/50 text-sm">{address}</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <Phone className="w-5 h-5 text-gold mt-0.5 shrink-0" />
                <div>
                  <p className="text-ivory text-sm font-medium mb-1">Phone</p>
                  <a
                    href={`tel:${phoneDisplay}`}
                    className="text-ivory/50 text-sm hover:text-gold transition-colors"
                  >
                    {phoneDisplay}
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <Mail className="w-5 h-5 text-gold mt-0.5 shrink-0" />
                <div>
                  <p className="text-ivory text-sm font-medium mb-1">Email</p>
                  <a
                    href={`mailto:${emailDisplay}`}
                    className="text-ivory/50 text-sm hover:text-gold transition-colors"
                  >
                    {emailDisplay}
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <Clock className="w-5 h-5 text-gold mt-0.5 shrink-0" />
                <div>
                  <p className="text-ivory text-sm font-medium mb-1">Dining &amp; Reception Hours</p>
                  <p className="text-ivory/50 text-sm">
                    Reception: 24/7
                    {todaySchedule
                      ? ` • Dining: ${todaySchedule.openTime} – ${todaySchedule.closeTime}`
                      : ''}
                  </p>
                </div>
              </div>
            </div>

            {operatingHours.length > 0 && (
              <div className="bg-surface border border-white/5 p-6 space-y-2.5">
                <p className="text-[10px] text-gold font-semibold uppercase tracking-[0.2em] mb-3">
                  Weekly Kitchen &amp; Dining Schedule
                </p>
                {operatingHours.map((h) => (
                  <div key={h.day} className="flex justify-between text-xs border-b border-white/5 pb-1.5 last:border-0">
                    <span className="text-ivory/70">{h.day}</span>
                    <span className="text-ivory/40 font-mono">
                      {h.isOpen ? `${h.openTime} – ${h.closeTime}` : 'Closed'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Contact Form */}
          <div>
            <SectionHeader eyebrow="Message" title="Send Us a Message" align="left" />

            {submittedMsg && (
              <div className="mb-4 p-4 bg-emerald-950/50 border border-emerald-500/40 text-emerald-200 text-xs flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{submittedMsg}</span>
              </div>
            )}
            {submitError && (
              <div className="mb-4 p-4 bg-red-950/50 border border-red-500/40 text-red-200 text-xs flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="grid grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder="First Name"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full bg-surface border border-white/10 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-gold/50 transition-colors"
                />
                <input
                  type="text"
                  placeholder="Last Name"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full bg-surface border border-white/10 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-gold/50 transition-colors"
                />
              </div>
              <input
                type="email"
                placeholder="Email Address"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-surface border border-white/10 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-gold/50 transition-colors"
              />
              <input
                type="tel"
                placeholder="Phone Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-surface border border-white/10 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-gold/50 transition-colors"
              />
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full bg-surface border border-white/10 px-4 py-3 text-sm text-ivory/80 focus:outline-none focus:border-gold/50 transition-colors"
              >
                <option value="Reservation Inquiry">Reservation Inquiry</option>
                <option value="General Inquiry">General Inquiry</option>
                <option value="Spa Booking">Spa Appointment</option>
                <option value="Event Planning">Event Planning</option>
                <option value="Feedback">Feedback</option>
              </select>
              <textarea
                placeholder="Your Message"
                rows={5}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full bg-surface border border-white/10 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-gold/50 transition-colors resize-none"
              />
              <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" /> Sending...
                  </>
                ) : (
                  'Send Message'
                )}
              </Button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
