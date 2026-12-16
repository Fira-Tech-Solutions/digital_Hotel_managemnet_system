import { useState, type FormEvent, type ReactNode } from 'react';
import { Heart, Presentation, PartyPopper, MapPin, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { Button } from '../components/ui/Button';
import { events } from '../data/siteData';
import { useHotel } from '../context/HotelContext';
import { createPublicInquiry } from '../lib/api';

const iconMap: Record<string, ReactNode> = {
  Heart: <Heart className="w-6 h-6 text-[#E59A1C]" />,
  Presentation: <Presentation className="w-6 h-6 text-[#E59A1C]" />,
  PartyPopper: <PartyPopper className="w-6 h-6 text-[#E59A1C]" />,
};

export default function EventsPage() {
  const { venues } = useHotel();
  const [activeFormId, setActiveFormId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [eventType, setEventType] = useState('Conference');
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
    <div className="bg-[#F4F5F2] text-[#1F2912]">
      <PageHero
        eyebrow="Opposite Aba Gadaa Conference Center"
        title="Conference, Meeting & Wedding Halls"
        subtitle="Multi-purpose halls in Adama ideal for workshops, corporate retreats, summits, and wedding celebrations."
        image="https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=1200&q=80"
      />

      <section className="py-20 sm:py-28 px-6">
        <div className="max-w-7xl mx-auto space-y-12">
          {events.map((event) => {
            const venuesToDisplay = liveEventSpaces.length > 0 ? liveEventSpaces : event.venues;
            return (
              <div
                key={event.id}
                className="grid md:grid-cols-2 gap-10 items-start rounded-2xl bg-white border border-[#3D4F24]/15 shadow-sm p-6 sm:p-10"
              >
                <div>
                  <div className="w-12 h-12 rounded-xl bg-[#3D4F24]/10 flex items-center justify-center mb-4">
                    {iconMap[event.icon]}
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl text-[#1F2912] font-semibold mb-4">
                    {event.name}
                  </h3>
                  <p className="text-[#5A634A] text-sm leading-relaxed mb-6">
                    {event.description}
                  </p>
                  <h4 className="text-[11px] text-[#E59A1C] font-semibold tracking-[0.2em] uppercase mb-3">
                    Available Halls &amp; Spaces
                  </h4>
                  <ul className="space-y-2.5 mb-4">
                    {venuesToDisplay.map((v) => (
                      <li key={v} className="text-[#3D4F24] text-sm font-medium flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-[#E59A1C] shrink-0" /> {v}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl bg-[#F4F5F2] border border-[#3D4F24]/15 p-6 sm:p-8">
                  <h4 className="font-display text-xl text-[#1F2912] font-semibold mb-4">
                    Request Venue Availability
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
                      className="w-full rounded-xl bg-white border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] placeholder-[#5A634A]/60 focus:outline-none focus:border-[#3D4F24]"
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
                      className="w-full rounded-xl bg-white border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] placeholder-[#5A634A]/60 focus:outline-none focus:border-[#3D4F24]"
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
                      className="w-full rounded-xl bg-white border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] placeholder-[#5A634A]/60 focus:outline-none focus:border-[#3D4F24]"
                    />
                    <select
                      value={activeFormId === event.id ? eventType : event.name}
                      onFocus={() => setActiveFormId(event.id)}
                      onChange={(e) => {
                        setActiveFormId(event.id);
                        setEventType(e.target.value);
                      }}
                      className="w-full rounded-xl bg-white border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                    >
                      <option value="Conference">Conference / Workshop</option>
                      <option value="Wedding">Wedding &amp; Banquet</option>
                      <option value="Corporate Retreat">Corporate Retreat</option>
                      <option value="Private Event">Private Celebration</option>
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
                        className="w-full rounded-xl bg-white border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] placeholder-[#5A634A]/60 focus:outline-none focus:border-[#3D4F24]"
                      />
                      <input
                        type="date"
                        value={activeFormId === event.id ? eventDate : ''}
                        onFocus={() => setActiveFormId(event.id)}
                        onChange={(e) => {
                          setActiveFormId(event.id);
                          setEventDate(e.target.value);
                        }}
                        className="w-full rounded-xl bg-white border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                      />
                    </div>
                    <textarea
                      required
                      placeholder="Tell us about your seating, catering, or AV needs..."
                      rows={3}
                      value={activeFormId === event.id ? notes : ''}
                      onFocus={() => setActiveFormId(event.id)}
                      onChange={(e) => {
                        setActiveFormId(event.id);
                        setNotes(e.target.value);
                      }}
                      className="w-full rounded-xl bg-white border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] placeholder-[#5A634A]/60 focus:outline-none focus:border-[#3D4F24] resize-none"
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
