import { useState, type FormEvent, type ReactNode } from 'react';
import { HeartPulse, Gem, Dumbbell, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { SectionHeader } from '../components/ui/SectionHeader';
import { Button } from '../components/ui/Button';
import { wellnessServices } from '../data/siteData';
import { formatETB, createPublicInquiry } from '../lib/api';

const iconMap: Record<string, ReactNode> = {
  HeartPulse: <HeartPulse className="w-5 h-5 text-[#3D4F24]" />,
  Gem: <Gem className="w-5 h-5 text-[#3D4F24]" />,
  Dumbbell: <Dumbbell className="w-5 h-5 text-[#3D4F24]" />,
};

export default function WellnessPage() {
  const [selectedPackage, setSelectedPackage] = useState('Signature Melka Relaxation Massage');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleBookWellness = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSuccessMsg(null);
    setErrorMsg(null);
    try {
      await createPublicInquiry({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        subject: `Health Club & Spa Booking: ${selectedPackage}`,
        message: `Package: ${selectedPackage} | Preferred Date/Time: ${preferredDate || 'Flexible'} — ${notes.trim()}`,
        serviceType: 'SPA',
        source: 'WELLNESS_PAGE',
      });
      setSuccessMsg('Appointment request sent to our Health Club & Spa desk!');
      setName('');
      setEmail('');
      setPhone('');
      setPreferredDate('');
      setNotes('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to submit appointment request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white text-[#1F2912]">
      <PageHero
        eyebrow="Health Club & Spa"
        title="Fitness, Steam, Sauna & Massage"
        subtitle="Recharge at Melka Adama Hotel's dedicated wellness wing featuring a modern gym, herbal steam, dry sauna, and massage therapy packages."
        image="https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=1200&q=80"
      />

      <section className="py-20 sm:py-28 px-6">
        <div className="max-w-7xl mx-auto">
          <SectionHeader
            eyebrow="Wellness Packages"
            title="Health Club & Spa Services"
            subtitle="Complimentary fitness center access for staying guests, plus steam, sauna, and therapeutic massage packages."
          />

          <div className="space-y-14">
            {wellnessServices.map((category) => (
              <div key={category.category}>
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-[#3D4F24]/10 flex items-center justify-center">
                    {iconMap[category.icon]}
                  </div>
                  <h3 className="font-display text-2xl text-[#1F2912] font-semibold">
                    {category.category}
                  </h3>
                </div>
                <div className="grid md:grid-cols-2 gap-6">
                  {category.services.map((service) => (
                    <div
                      key={service.name}
                      className="rounded-2xl bg-white border border-[#3D4F24]/15 p-6 hover:border-[#3D4F24]/45 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between mb-2">
                          <h4 className="text-[#1F2912] text-base font-semibold">
                            {service.name}
                          </h4>
                          <span className="text-[#3D4F24] text-sm font-bold whitespace-nowrap ml-4">
                            {service.price > 0 ? formatETB(service.price) : 'Complimentary'}
                          </span>
                        </div>
                        <p className="text-[#E59A1C] text-xs font-semibold mb-3">
                          {service.duration}
                        </p>
                        <p className="text-[#5A634A] text-sm leading-relaxed">
                          {service.description}
                        </p>
                      </div>
                      <div className="mt-4 pt-3 border-t border-[#3D4F24]/10 flex justify-end">
                        <a
                          href="#wellness-booking"
                          onClick={() => setSelectedPackage(service.name)}
                          className="text-xs font-semibold uppercase tracking-wider text-[#3D4F24] hover:text-[#5D7430] transition-colors"
                        >
                          Request This Package
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Wellness Booking Form */}
      <section id="wellness-booking" className="py-20 px-6 bg-white border-t border-[#E2E5DE]">
        <div className="max-w-2xl mx-auto">
          <SectionHeader
            title="Book Health Club & Spa"
            subtitle="Reserve your massage, steam, sauna, or day pass directly with our Spa & Front Desk team."
          />

          <div className="rounded-2xl bg-[#F4F5F2] border border-[#E2E5DE] p-6 sm:p-8 shadow-sm">
            {successMsg && (
              <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}
            {errorMsg && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleBookWellness} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#3D4F24] mb-1">
                  Package / Service
                </label>
                <select
                  value={selectedPackage}
                  onChange={(e) => setSelectedPackage(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                >
                  {wellnessServices.flatMap((g) => g.services).map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name} ({s.price > 0 ? formatETB(s.price) : 'Complimentary for Guests'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  placeholder="Your Full Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                />
                <input
                  type="email"
                  required
                  placeholder="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <input
                  type="tel"
                  placeholder="Phone Number (+251...)"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                />
                <input
                  type="date"
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                />
              </div>

              <textarea
                required
                rows={3}
                placeholder="Preferred time, room number (if staying), or special requests..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#3D4F24]/20 px-4 py-3 text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24] resize-none"
              />

              <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" /> Submitting...
                  </>
                ) : (
                  'Request Wellness Appointment'
                )}
              </Button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
