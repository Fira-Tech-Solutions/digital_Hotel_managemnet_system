import { useState, FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Search, ShieldCheck, KeyRound, Loader2, AlertCircle } from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { Button } from '../components/ui/Button';
import { useHotel } from '../context/HotelContext';
import { requestBookingLookupOtp, verifyBookingLookupOtp } from '../lib/api';

const FALLBACK_BOOKING_HERO_IMG =
  'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=1200&q=80';

export default function BookingLookupPage() {
  const navigate = useNavigate();
  const { rooms } = useHotel();

  const [step, setStep] = useState<'REQUEST' | 'VERIFY'>('REQUEST');
  const [bookingReference, setBookingReference] = useState('');
  const [contact, setContact] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  const handleRequestOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setLoading(true);
    try {
      const res = await requestBookingLookupOtp({
        bookingReference: bookingReference.trim().toUpperCase(),
        contact: contact.trim(),
      });
      if (res.success) {
        setStep('VERIFY');
        setInfoMessage(res.message || 'Verification code sent.');
        setDevOtpHint(res.data?.devOtpPreview || null);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to match booking reference and phone/email.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await verifyBookingLookupOtp({
        bookingReference: bookingReference.trim().toUpperCase(),
        contact: contact.trim(),
        otp: otp.trim(),
      });
      if (res.success && res.data?.accessToken) {
        navigate(
          `/booking/confirmation?ref=${encodeURIComponent(
            res.data.bookingReference
          )}&token=${encodeURIComponent(res.data.accessToken)}`
        );
      }
    } catch (err: any) {
      setError(err?.message || 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <PageHero
        eyebrow="No-Account Guest Access"
        title="Find My Booking"
        subtitle="Lost your magic link? Verify your booking reference via a one-time 6-digit SMS/Email code to view your QR ticket and receipt."
        image={rooms[0]?.images?.[0] || FALLBACK_BOOKING_HERO_IMG}
      />

      <section className="py-16 sm:py-24 px-6">
        <div className="max-w-lg mx-auto rounded-2xl bg-white border border-[#3D4F24]/15 shadow-sm p-8 sm:p-10 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-[#3D4F24]/15">
            <div className="w-10 h-10 bg-gold/10 border border-gold/30 flex items-center justify-center text-gold">
              {step === 'REQUEST' ? <Search className="w-5 h-5" /> : <KeyRound className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="font-display text-xl text-ivory font-semibold">
                {step === 'REQUEST' ? 'Retrieve Reservation Pass' : 'Enter 6-Digit Verification Code'}
              </h2>
              <p className="text-xs text-ivory/45">No password or registration required.</p>
            </div>
          </div>

          {error && (
            <div className="p-3.5 bg-red-500/10 border border-red-400/30 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {infoMessage && (
            <div className="p-3.5 bg-emerald-500/10 border border-emerald-400/30 text-emerald-700 text-xs space-y-1">
              <p>{infoMessage}</p>
              {devOtpHint && (
                <p className="font-mono text-gold">
                  Development SMS/Email preview OTP: <strong>{devOtpHint}</strong>
                </p>
              )}
            </div>
          )}

          {step === 'REQUEST' ? (
            <form onSubmit={handleRequestOtp} className="space-y-5">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.15em] text-ivory/50 mb-2">
                  Booking Reference
                </label>
                <input
                  type="text"
                  required
                  value={bookingReference}
                  onChange={(e) => setBookingReference(e.target.value)}
                  placeholder="e.g. HTL-2026-84921"
                  className="w-full rounded-xl bg-[#F4F5F2] border border-[#E2E5DE] px-4 py-3 text-sm font-mono uppercase text-ivory focus:outline-none focus:border-[#3D4F24]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.15em] text-ivory/50 mb-2">
                  Registered Phone or Email
                </label>
                <input
                  type="text"
                  required
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="+251911000000 or guest@example.com"
                  className="w-full rounded-xl bg-[#F4F5F2] border border-[#E2E5DE] px-4 py-3 text-sm text-ivory focus:outline-none focus:border-[#3D4F24]"
                />
              </div>

              <Button type="submit" variant="primary" className="w-full justify-center" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Sending Verification Code...
                  </>
                ) : (
                  'Send 6-Digit Code'
                )}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-5">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.15em] text-ivory/50 mb-2">
                  6-Digit One-Time Code
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  pattern="\d{6}"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="w-full rounded-xl bg-[#F4F5F2] border border-[#E2E5DE] px-4 py-3.5 text-center font-mono text-2xl tracking-[0.35em] text-gold tabular-nums focus:outline-none focus:border-[#3D4F24]"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setStep('REQUEST');
                    setOtp('');
                    setError(null);
                  }}
                  className="px-4 py-3 border border-[#3D4F24]/25 text-xs uppercase tracking-wider text-ivory/60 hover:text-ivory cursor-pointer"
                >
                  Back
                </button>
                <Button type="submit" variant="primary" className="flex-1 justify-center" disabled={loading || otp.length !== 6}>
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      Verifying...
                    </>
                  ) : (
                    'Open My Booking & Ticket'
                  )}
                </Button>
              </div>
            </form>
          )}

          <div className="pt-4 border-t border-[#3D4F24]/15 flex items-center justify-between text-xs text-ivory/45">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-gold" />
              Proclamation No. 1321/2024 Protected
            </span>
            <Link to="/booking" className="text-gold hover:underline">
              New Booking
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
