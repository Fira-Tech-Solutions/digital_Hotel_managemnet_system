import { useState, type FormEvent, type ReactNode } from 'react';
import { Heart, Presentation, PartyPopper, MapPin, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { Button } from '../components/ui/Button';
import { events } from '../data/siteData';
import { useHotel } from '../context/HotelContext';
import { createPublicInquiry } from '../lib/api';

const iconMap: Record<string, ReactNode> = {
  Heart: <Heart className="w-6 h-6 text-[#C26D1F]" />,
  Presentation: <Presentation className="w-6 h-6 text-[#C26D1F]" />,
  PartyPopper: <PartyPopper className="w-6 h-6 text-[#C26D1F]" />,
};

export default function EventsPage() {
  const { venues } = useHotel();
  const [activeFormId, setActiveFormId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [eventType, setEventType] = useState('Workshop / Seminar');
  const [guestCount, setGuestCount] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [notes, setNotes] = useState('');
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const liveEventSpaces = venues
    .filter((v) => ['CONFERENCE_HALL', 'EVENT_AREA'].includes(v.type))
    .map((v) => `${v.name}${v.capacity ? ` (${v.capacity} guests)` : ''}`);

  const handleEventSubmit = async (e: FormEvent, cardId: string, categoryTitle: string) => {
    e.preventDefault();
    setSubmittingId(cardId);
    setSuccessId(null);
    setErrorMsg(null);
    try {
      await createPublicInquiry({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        subject: `Event Inquiry: ${eventType || categoryTitle}`,
        message: `Event: ${eventType} | Expected Guests: ${guestCount || 'TBD'} | Date: ${eventDate || 'TBD'} — ${notes.trim()}`,
        serviceType: 'CONCIERGE',
        source: 'EVENTS_PAGE',
      });
      setSuccessId(cardId);
      setName('');
      setEmail('');
      setPhone('');
      setGuestCount('');
      setEventDate('');
      setNotes('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not submit event inquiry.');
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="bg-[#F4F6F9] text-[#0F172A]">
      <PageHero
        eyebrow="Wenji Mazoria, Kebele 09 · Adama"
        title="Conference Room & Full-Package Event Hosting"
        subtitle="Dedicated conference and meeting halls hosting daily workshops, seminars, corporate trainings, and full-package event & catering deliveries."
        image="https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=1200&q=80"
      />

      <section className="py-20 sm:py-28 px-6">
        <div className="max-w-7xl mx-auto space-y-12">
          {events.map((event) => {
            const venuesToDisplay = liveEventSpaces.length > 0 ? liveEventSpaces : event.venues;
            return (
              <div
                key={event.id}
                className="grid md:grid-cols-2 gap-10 items-start rounded-2xl bg-white border border-[#DCE2EA] shadow-sm p-6 sm:p-10"
              >
                <div>
                  <div className="w-12 h-12 rounded-xl bg-[#162436]/8 flex items-center justify-center mb-4">
                    {iconMap[event.icon]}
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl text-[#0F172A] font-semibold mb-4">
                    {event.name}
                  </h3>
                  <p className="text-[#475569] text-sm leading-relaxed mb-6">
                    {event.description}
                  </p>
                  <h4 className="text-[11px] text-[#C26D1F] font-semibold tracking-[0.2em] uppercase mb-3">
                    Available Halls &amp; Hosting Options
                  </h4>
                  <ul className="space-y-2.5 mb-4">
                    {venuesToDisplay.map((v) => (
                      <li key={v} className="text-[#162436] text-sm font-medium flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-[#C26D1F] shrink-0" /> {v}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl bg-[#F4F6F9] border border-[#DCE2EA] p-6 sm:p-8">
                  <h4 className="font-display text-xl text-[#0F172A] font-semibold mb-4">
                    Request Conference or Event Package
                  </h4>

                  {successId === event.id && (
                    <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Inquiry sent directly to our Events &amp; Front Desk team!</span>
                    </div>
                  )}
                  {errorMsg && activeFormId === event.id && (
                    <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <form
                    className="space-y-3.5"
                    onSubmit={(e) => {
                      setActiveFormId(event.id);
                      handleEventSubmit(e, event.id, event.name);
                    }}
                  >
                    <input
                      type="text"
                      required
                      placeholder="Your Name / Organization"
                      value={activeFormId === event.id ? name : ''}
                      onFocus={() => setActiveFormId(event.id)}
                      onChange={(e) => {
                        setActiveFormId(event.id);
                        setName(e.target.value);
                      }}
                      className="w-full rounded-xl bg-white border border-[#DCE2EA] px-4 py-3 text-sm text-[#0F172A] placeholder-[#475569]/60 focus:outline-none focus:border-[#274060]"
                    />
                    <input
                      type="email"
                      required
                      placeholder="Email Address"
                      value={activeFormId === event.id ? email : ''}
                      onFocus={() => setActiveFormId(event.id)}
                      onChange={(e) => {
                        setActiveFormId(event.id);
                        setEmail(e.target.value);
                      }}
                      className="w-full rounded-xl bg-white border border-[#DCE2EA] px-4 py-3 text-sm text-[#0F172A] placeholder-[#475569]/60 focus:outline-none focus:border-[#274060]"
                    />
                    <input
                      type="tel"
                      placeholder="Phone Number (+251...)"
                      value={activeFormId === event.id ? phone : ''}
                      onFocus={() => setActiveFormId(event.id)}
                      onChange={(e) => {
                        setActiveFormId(event.id);
                        setPhone(e.target.value);
                      }}
                      className="w-full rounded-xl bg-white border border-[#DCE2EA] px-4 py-3 text-sm text-[#0F172A] placeholder-[#475569]/60 tabular-nums focus:outline-none focus:border-[#274060]"
                    />
                    <select
                      value={activeFormId === event.id ? eventType : event.name}
                      onFocus={() => setActiveFormId(event.id)}
                      onChange={(e) => {
                        setActiveFormId(event.id);
                        setEventType(e.target.value);
                      }}
                      className="w-full rounded-xl bg-white border border-[#DCE2EA] px-4 py-3 text-sm text-[#0F172A] focus:outline-none focus:border-[#274060]"
                    >
                      <option value="Workshop / Seminar">Daily Workshop / Seminar</option>
                      <option value="Full-Package Event & Catering">Full-Package Event &amp; Catering Delivery</option>
                      <option value="Corporate Meeting">Executive Meeting &amp; Room Block</option>
                      <option value="Banquet / Private Event">Banquet / Private Celebration</option>
                    </select>
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="number"
                        placeholder="Expected Guests"
                        value={activeFormId === event.id ? guestCount : ''}
                        onFocus={() => setActiveFormId(event.id)}
                        onChange={(e) => {
                          setActiveFormId(event.id);
                          setGuestCount(e.target.value);
                        }}
                        className="w-full rounded-xl bg-white border border-[#DCE2EA] px-4 py-3 text-sm text-[#0F172A] placeholder-[#475569]/60 tabular-nums focus:outline-none focus:border-[#274060]"
                      />
                      <input
                        type="date"
                        value={activeFormId === event.id ? eventDate : ''}
                        onFocus={() => setActiveFormId(event.id)}
                        onChange={(e) => {
                          setActiveFormId(event.id);
                          setEventDate(e.target.value);
                        }}
                        className="w-full rounded-xl bg-white border border-[#DCE2EA] px-4 py-3 text-sm text-[#0F172A] focus:outline-none focus:border-[#274060]"
                      />
                    </div>
                    <textarea
                      required
                      placeholder="Tell us about your seating, catering delivery, coffee breaks, or AV needs..."
                      rows={3}
                      value={activeFormId === event.id ? notes : ''}
                      onFocus={() => setActiveFormId(event.id)}
                      onChange={(e) => {
                        setActiveFormId(event.id);
                        setNotes(e.target.value);
                      }}
                      className="w-full rounded-xl bg-white border border-[#DCE2EA] px-4 py-3 text-sm text-[#0F172A] placeholder-[#475569]/60 focus:outline-none focus:border-[#274060] resize-none"
                    />
                    <Button
                      type="submit"
                      variant="gold"
                      className="w-full"
                      disabled={submittingId === event.id}
                    >
                      {submittingId === event.id ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin mr-2" /> Sending...
                        </>
                      ) : (
                        'Send Venue Inquiry'
                      )}
                    </Button>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
