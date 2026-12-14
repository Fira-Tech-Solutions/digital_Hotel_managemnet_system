import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ShieldCheck, Sparkles, CheckCircle2, Info, Loader2 } from 'lucide-react';
import {
  authorizeFayda,
  getFaydaSession,
  getFaydaStatus,
  FaydaStatus,
  FaydaVerifiedProfile,
} from '../lib/api';

interface FaydaVerifyButtonProps {
  targetType: 'CHECKOUT' | 'PRE_CHECKIN';
  bookingId?: string;
  onVerified: (profile: FaydaVerifiedProfile, sessionId: string) => void;
  onFocusManual?: () => void;
  alreadyVerified?: boolean;
  verifiedMaskedId?: string | null;
}

const DEFAULT_COMING_SOON_MESSAGE =
  'Verify with Fayda — Coming Soon! Automated Fayda digital ID verification is currently being integrated. For now, please continue entering your details manually below.';

export function FaydaVerifyButton({
  targetType,
  bookingId,
  onVerified,
  onFocusManual,
  alreadyVerified = false,
  verifiedMaskedId,
}: FaydaVerifyButtonProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [faydaStatus, setFaydaStatus] = useState<FaydaStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [showComingSoon, setShowComingSoon] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verifiedProfile, setVerifiedProfile] = useState<FaydaVerifiedProfile | null>(null);

  useEffect(() => {
    let active = true;
    getFaydaStatus()
      .then((res) => {
        if (active && res.success) {
          setFaydaStatus(res.data);
        }
      })
      .catch(() => {
        // Silent default to feature-flagged coming soon UX if status unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  // Handle VeriFayda 2.0 OIDC redirect callback (?fayda_session=... or ?fayda_status=...)
  useEffect(() => {
    const faydaSession = searchParams.get('fayda_session');
    const callbackStatus = searchParams.get('fayda_status');
    const faydaError = searchParams.get('fayda_error');

    if (callbackStatus === 'coming_soon') {
      setShowComingSoon(true);
      onFocusManual?.();
      return;
    }

    if (faydaError) {
      setErrorMsg(faydaError);
      return;
    }

    if (!faydaSession) return;

    let active = true;
    setLoading(true);
    getFaydaSession(faydaSession)
      .then((res) => {
        if (!active) return;
        if (res.success && res.data?.profile) {
          setVerifiedProfile(res.data.profile);
          setShowComingSoon(false);
          setErrorMsg(null);
          onVerified(res.data.profile, res.data.sessionId);

          const nextParams = new URLSearchParams(searchParams);
          nextParams.delete('fayda_session');
          nextParams.delete('fayda_status');
          setSearchParams(nextParams, { replace: true });
        }
      })
      .catch((err: any) => {
        if (active) setErrorMsg(err?.message || 'Unable to retrieve VeriFayda profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [searchParams, setSearchParams, onVerified, onFocusManual]);

  const handleClick = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const currentReturnUrl =
        typeof window !== 'undefined' ? window.location.href : undefined;

      const res = await authorizeFayda({
        targetType,
        bookingId,
        returnUrl: currentReturnUrl,
      });

      if (res.success && res.data?.live && res.data?.authorizationUrl) {
        window.location.href = res.data.authorizationUrl;
        return;
      }

      // Feature flag ENABLE_FAYDA_LIVE=false -> show friendly Coming Soon notice & focus manual fields
      setShowComingSoon(true);
      onFocusManual?.();
    } catch {
      // Never fail or dead-end when flag is off; degrade cleanly to Coming Soon + manual focus
      setShowComingSoon(true);
      onFocusManual?.();
    } finally {
      setLoading(false);
    }
  };

  if (alreadyVerified || verifiedProfile) {
    const mask =
      verifiedProfile?.faydaNumberMasked ||
      verifiedProfile?.faydaSubTokenMasked ||
      verifiedMaskedId;
    return (
      <div className="p-4 bg-emerald-500/10 border border-emerald-400/30 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <div className="text-xs">
            <p className="font-semibold text-emerald-300 uppercase tracking-wider">
              Verified via VeriFayda 2.0
            </p>
            <p className="text-ivory/70">
              Ethiopian National ID KYC verified{mask ? ` • FAN ${mask}` : ''}. Fields auto-populated cleanly.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const comingSoonText = faydaStatus?.comingSoonMessage || DEFAULT_COMING_SOON_MESSAGE;

  return (
    <div className="p-4 sm:p-5 bg-primary/80 border border-gold/25 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-gold/15 border border-gold/30 text-gold text-[10px] font-semibold uppercase tracking-widest">
              <Sparkles className="w-3 h-3" />
              VeriFayda 2.0 Digital ID
            </span>
            {!faydaStatus?.enabled && (
              <span className="text-[10px] font-mono uppercase tracking-wider text-amber-300/90">
                Coming Soon
              </span>
            )}
          </div>
          <p className="text-xs text-ivory/70">
            Verify instantly using your Ethiopian National ID (Fayda / FAN) via National ID Program eSignet.
          </p>
        </div>

        <button
          type="button"
          onClick={handleClick}
          disabled={loading}
          className="shrink-0 inline-flex items-center justify-center gap-2.5 px-5 py-3 bg-[#0E7490] hover:bg-[#0891B2] text-white font-semibold text-xs uppercase tracking-[0.12em] border border-cyan-300/30 transition-colors cursor-pointer disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <ShieldCheck className="w-4 h-4" />
          )}
          <span>Continue with Fayda</span>
        </button>
      </div>

      {showComingSoon && (
        <div
          role="status"
          className="p-3.5 bg-amber-500/10 border border-amber-400/35 text-amber-100 text-xs flex items-start gap-2.5 leading-relaxed"
        >
          <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <span>{comingSoonText}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 bg-red-500/10 border border-red-400/30 text-red-200 text-xs">
          {errorMsg}
        </div>
      )}
    </div>
  );
}
