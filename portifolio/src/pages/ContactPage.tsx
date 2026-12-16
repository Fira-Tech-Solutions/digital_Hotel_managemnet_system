import { useState, type FormEvent } from 'react';
import { MapPin, Phone, Mail, Clock, CheckCircle2, AlertCircle, Loader2, ShieldCheck } from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { SectionHeader } from '../components/ui/SectionHeader';
import { Button } from '../components/ui/Button';
import { useHotel } from '../context/HotelContext';
import { createPublicInquiry } from '../lib/api';
import { hotel as staticHotel } from '../data/siteData';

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

  const hotelName = hotel?.name || staticHotel.name;
  const address = hotel?.address || staticHotel.address;
  const phoneDisplay = hotel?.contactPhone || `${staticHotel.phone} / ${staticHotel.secondaryPhone}`;
  const emailDisplay = hotel?.contactEmail || staticHotel.email;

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
      setSubmittedMsg('Thank you! Your inquiry has been sent to our 24-hour Front Desk team.');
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
    <div className="bg-[#F4F5F2] text-[#1F2912]">
      <PageHero
        eyebrow="24-Hour Front Desk"
        title="Contact Melka Adama Hotel"
        subtitle={`Reach ${hotelName} directly — inquiries go straight to our live Front Desk & Operations team.`}
        image="https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=1200&q=80"
      />

      <section className="py-20 sm:py-28 px-6">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-12">
          {/* Contact Info */}
          <div>
            <SectionHeader eyebrow="Reach Us" title="Location & Direct Channels" align="left" />
            <div className="space-y-5 mb-8">
              <div className="p-4 rounded-2xl bg-white border border-[#3D4F24]/15 flex items-start gap-4">
                <MapPin className="w-5 h-5 text-[#E59A1C] mt-0.5 shrink-0" />
                <div>
                  <p className="text-[#1F2912] text-sm font-semibold mb-1">Address</p>
                  <p className="text-[#5A634A] text-sm">{address}</p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-[#3D4F24]/15 flex items-start gap-4">
                <Phone className="w-5 h-5 text-[#E59A1C] mt-0.5 shrink-0" />
                <div>
                  <p className="text-[#1F2912] text-sm font-semibold mb-1">Phone</p>
                  <p className="text-[#5A634A] text-sm">{phoneDisplay}</p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-[#3D4F24]/15 flex items-start gap-4">
                <Mail className="w-5 h-5 text-[#E59A1C] mt-0.5 shrink-0" />
                <div>
                  <p className="text-[#1F2912] text-sm font-semibold mb-1">Email</p>
                  <a
                    href={`mailto:${emailDisplay}`}
                    className="text-[#3D4F24] text-sm font-medium hover:text-[#5D7430] transition-colors"
                  >
                    {emailDisplay}
                  </a>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-[#3D4F24]/15 flex items-start gap-4">
                <Clock className="w-5 h-5 text-[#E59A1C] mt-0.5 shrink-0" />
                <div>
                  <p className="text-[#1F2912] text-sm font-semibold mb-1">Check-in, Check-out &amp; Dining</p>
                  <p className="text-[#5A634A] text-sm">
                    24-Hour Front Desk | Check-in: 14:00 | Check-out: 11:00
                    {todaySchedule ? ` | Dining: ${todaySchedule.openTime} - ${todaySchedule.closeTime}` : ''}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-[#3D4F24]/15 flex items-start gap-4">
                <ShieldCheck className="w-5 h-5 text-[#5D7430] mt-0.5 shrink-0" />
                <div>
                  <p className="text-[#1F2912] text-sm font-semibold mb-1">Policies &amp; Social Channels</p>
                  <p className="text-[#5A634A] text-xs leading-relaxed">
                    Minimum check-in age: 18 | Facebook {staticHotel.facebook} | Instagram{' '}
                    {staticHotel.instagram} | TikTok {staticHotel.tiktok}
                  </p>
                </div>
              </div>
            </div>

            {operatingHours.length > 0 && (
              <div className="rounded-2xl bg-white border border-[#3D4F24]/15 p-6 space-y-2.5">
                <p className="text-[11px] text-[#E59A1C] font-semibold uppercase tracking-[0.2em] mb-3">
                  Weekly Kitchen &amp; Dining Schedule
                </p>
                {operatingHours.map((h) => (
                  <div
                    key={h.day}
                    className="flex justify-between text-xs border-b border-[#3D4F24]/10 pb-2 last:border-0 last:pb-0"
                  >
                    <span className="text-[#1F2912] font-medium">{h.day}</span>
                    <span className="text-[#5A634A] font-mono">
                      {h.isOpen ? `${h.openTime} – ${h.closeTime}` : 'Closed'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Contact Form */}
          <div className="rounded-2xl bg-white border border-[#3D4F24]/15 shadow-sm p-6 sm:p-10 h-fit">
            <SectionHeader eyebrow="Message Desk" title="Send Us a Message" align="left" />

            {submittedMsg && (
              <div className="mb-5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{submittedMsg}</span>
              </div>
            )}
            {submitError && (
              <div className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder="First Name"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full rounded-xl bg-[#F4F5F2] border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] placeholder-[#5A634A]/60 focus:outline-none focus:border-[#3D4F24]"
                />
                <input
                  type="text"
                  placeholder="Last Name"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full rounded-xl bg-[#F4F5F2] border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] placeholder-[#5A634A]/60 focus:outline-none focus:border-[#3D4F24]"
                />
              </div>
              <input
                type="email"
                placeholder="Email Address"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl bg-[#F4F5F2] border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] placeholder-[#5A634A]/60 focus:outline-none focus:border-[#3D4F24]"
              />
              <input
                type="tel"
                placeholder="Phone Number (+251...)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl bg-[#F4F5F2] border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] placeholder-[#5A634A]/60 focus:outline-none focus:border-[#3D4F24]"
              />
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-xl bg-[#F4F5F2] border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
              >
                <option value="Reservation Inquiry">Room Reservation Inquiry</option>
                <option value="Conference & Wedding Hall">Conference, Meeting or Wedding Hall</option>
                <option value="Health Club & Spa Booking">Health Club &amp; Spa (Gym / Sauna / Massage)</option>
                <option value="Restaurant & Group Dining">Restaurant, Bar &amp; Group Catering</option>
                <option value="General Inquiry">General Inquiry</option>
                <option value="Feedback">Guest Feedback</option>
              </select>
              <textarea
                placeholder="Your Message"
                rows={5}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-xl bg-[#F4F5F2] border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] placeholder-[#5A634A]/60 focus:outline-none focus:border-[#3D4F24] resize-none"
              />
              <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" /> Sending...
                  </>
                ) : (
                  'Send Message to Front Desk'
                )}
              </Button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
