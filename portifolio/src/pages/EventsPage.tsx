import { useState, type FormEvent, type ReactNode } from 'react';
import { Heart, Presentation, PartyPopper, MapPin, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { Button } from '../components/ui/Button';
import { events } from '../data/siteData';
import { useHotel } from '../context/HotelContext';
import { createPublicInquiry } from '../lib/api';

const iconMap: Record<string, ReactNode> = {
  Heart: <Heart className="w-6 h-6 text-gold" />,
  Presentation: <Presentation className="w-6 h-6 text-gold" />,
  PartyPopper: <PartyPopper className="w-6 h-6 text-gold" />,
};

export default function EventsPage() {
  const { venues } = useHotel();
  const [activeFormId, setActiveFormId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [eventType, setEventType] = useState('Wedding');
  const [guestCount, setGuestCount] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [notes, setNotes] = useState('');
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const liveEventSpaces = venues
    .filter((v) => ['CONFERENCE_HALL', 'EVENT_AREA', 'TERRACE'].includes(v.type))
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
    <div>
      <PageHero
        eyebrow="Celebrations"
        title="Events & Meetings"
        subtitle="Extraordinary venues and impeccable service for your most important occasions."
        image="https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=1200&q=80"
      />

      <section className="py-24 sm:py-32 px-6">
        <div className="max-w-7xl mx-auto space-y-16">
          {events.map((event) => {
            const venuesToDisplay = liveEventSpaces.length > 0 ? liveEventSpaces : event.venues;
            return (
              <div
                key={event.id}
                className="grid md:grid-cols-2 gap-12 items-start bg-surface border border-white/5 p-8 sm:p-10"
              >
                <div>
                  <div className="mb-4">{iconMap[event.icon]}</div>
                  <h3 className="font-display text-2xl sm:text-3xl text-ivory font-semibold mb-4">
                    {event.name}
                  </h3>
                  <p className="text-ivory/50 text-sm font-light leading-relaxed mb-6">
                    {event.description}
                  </p>
                  <h4 className="text-[10px] text-gold font-semibold tracking-[0.2em] uppercase mb-3">
                    Available Venues
                  </h4>
                  <ul className="space-y-2 mb-8">
                    {venuesToDisplay.map((v) => (
                      <li key={v} className="text-ivory/50 text-sm flex items-center gap-2">
                        <MapPin className="w-3 h-3 text-gold/60" /> {v}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="bg-primary border border-white/5 p-6 sm:p-8">
                  <h4 className="font-display text-lg text-ivory font-semibold mb-4">
                    Plan Your {event.name.replace(/s$/, '')}
                  </h4>

                  {successId === event.id && (
                    <div className="mb-4 p-3 bg-emerald-950/50 border border-emerald-500/40 text-emerald-200 text-xs flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Inquiry sent directly to our Events &amp; Front Desk team!</span>
                    </div>
                  )}
                  {errorMsg && activeFormId === event.id && (
                    <div className="mb-4 p-3 bg-red-950/50 border border-red-500/40 text-red-200 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <form
                    className="space-y-4"
                    onSubmit={(e) => {
                      setActiveFormId(event.id);
                      handleEventSubmit(e, event.id, event.name);
                    }}
                  >
                    <input
                      type="text"
                      required
                      placeholder="Your Name"
                      value={activeFormId === event.id ? name : ''}
                      onFocus={() => setActiveFormId(event.id)}
                      onChange={(e) => {
                        setActiveFormId(event.id);
                        setName(e.target.value);
                      }}
                      className="w-full bg-surface border border-white/10 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-gold/50 transition-colors"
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
                      className="w-full bg-surface border border-white/10 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-gold/50 transition-colors"
                    />
                    <input
                      type="tel"
                      placeholder="Phone Number"
                      value={activeFormId === event.id ? phone : ''}
                      onFocus={() => setActiveFormId(event.id)}
                      onChange={(e) => {
                        setActiveFormId(event.id);
                        setPhone(e.target.value);
                      }}
                      className="w-full bg-surface border border-white/10 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-gold/50 transition-colors"
                    />
                    <select
                      value={activeFormId === event.id ? eventType : event.name}
                      onFocus={() => setActiveFormId(event.id)}
                      onChange={(e) => {
                        setActiveFormId(event.id);
                        setEventType(e.target.value);
                      }}
                      className="w-full bg-surface border border-white/10 px-4 py-3 text-sm text-ivory/80 focus:outline-none focus:border-gold/50 transition-colors"
                    >
                      <option value="Wedding">Wedding</option>
                      <option value="Conference">Conference</option>
                      <option value="Private Event">Private Event</option>
                      <option value="Corporate Meeting">Corporate Meeting</option>
                    </select>
                    <input
                      type="number"
                      placeholder="Expected Guests"
                      value={activeFormId === event.id ? guestCount : ''}
                      onFocus={() => setActiveFormId(event.id)}
                      onChange={(e) => {
                        setActiveFormId(event.id);
                        setGuestCount(e.target.value);
                      }}
                      className="w-full bg-surface border border-white/10 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-gold/50 transition-colors"
                    />
                    <input
                      type="date"
                      value={activeFormId === event.id ? eventDate : ''}
                      onFocus={() => setActiveFormId(event.id)}
                      onChange={(e) => {
                        setActiveFormId(event.id);
                        setEventDate(e.target.value);
                      }}
                      className="w-full bg-surface border border-white/10 px-4 py-3 text-sm text-ivory/80 focus:outline-none focus:border-gold/50 transition-colors"
                    />
                    <textarea
                      required
                      placeholder="Tell us about your event..."
                      rows={3}
                      value={activeFormId === event.id ? notes : ''}
                      onFocus={() => setActiveFormId(event.id)}
                      onChange={(e) => {
                        setActiveFormId(event.id);
                        setNotes(e.target.value);
                      }}
                      className="w-full bg-surface border border-white/10 px-4 py-3 text-sm text-ivory placeholder-ivory/30 focus:outline-none focus:border-gold/50 transition-colors resize-none"
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      className="w-full"
                      disabled={submittingId === event.id}
                    >
                      {submittingId === event.id ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin mr-2" /> Sending...
                        </>
                      ) : (
                        'Send Inquiry'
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
