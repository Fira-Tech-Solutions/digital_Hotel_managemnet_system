import React, { useState, useEffect, useCallback } from 'react';
import {
  Maximize2,
  Lock,
  Unlock,
  Delete,
  X,
  ShieldCheck,
} from 'lucide-react';
import { apiRequest } from '../lib/api';

export interface DisplayKioskLockState {
  isLocked: boolean;
  hasDbPin: boolean | null;
  isSetupLockOpen: boolean;
  setIsSetupLockOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setupPin: string;
  setSetupPin: React.Dispatch<React.SetStateAction<string>>;
  setupConfirmPin: string;
  setSetupConfirmPin: React.Dispatch<React.SetStateAction<string>>;
  setupError: string | null;
  isSavingPin: boolean;
  isUnlockModalOpen: boolean;
  setIsUnlockModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  unlockPin: string;
  setUnlockPin: React.Dispatch<React.SetStateAction<string>>;
  unlockError: string | null;
  setUnlockError: React.Dispatch<React.SetStateAction<string | null>>;
  isVerifyingPin: boolean;
  isNativeFullscreen: boolean;
  enterFullscreenSafely: () => Promise<void>;
  activateKioskLock: () => Promise<void>;
  handleOpenLockModal: () => Promise<void>;
  handleSavePinAndLock: (e: React.FormEvent) => Promise<void>;
  handleVerifyUnlock: (pinToCheck: string) => Promise<void>;
  handleUnlockDigit: (digit: string) => void;
}

/**
 * Shared fullscreen + staff PIN kiosk lock state for operational displays (Kitchen & Bar).
 */
export function useDisplayKioskLock(storageKey: string): DisplayKioskLockState {
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    return sessionStorage.getItem(storageKey) === '1';
  });
  const [hasDbPin, setHasDbPin] = useState<boolean | null>(null);
  const [isSetupLockOpen, setIsSetupLockOpen] = useState(false);
  const [setupPin, setSetupPin] = useState('');
  const [setupConfirmPin, setSetupConfirmPin] = useState('');
  const [setupError, setSetupError] = useState<string | null>(null);
  const [isSavingPin, setIsSavingPin] = useState(false);

  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);
  const [unlockPin, setUnlockPin] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [isVerifyingPin, setIsVerifyingPin] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState<boolean>(() =>
    Boolean(document.fullscreenElement)
  );

  useEffect(() => {
    apiRequest<{ hasPin?: boolean }>('/api/admin/auth/me')
      .then((me) => setHasDbPin(Boolean(me?.hasPin)))
      .catch(() => setHasDbPin(false));
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsNativeFullscreen(active);
      // Prompt for PIN if fullscreen is exited (e.g. via Esc) while locked
      if (!active && isLocked) {
        setUnlockPin('');
        setUnlockError(null);
        setIsUnlockModalOpen(true);
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, [isLocked]);

  const enterFullscreenSafely = useCallback(async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fallback: fixed full-viewport overlay still locks the UI
    }
  }, []);

  const exitFullscreenSafely = useCallback(async () => {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  }, []);

  const activateKioskLock = async () => {
    sessionStorage.setItem(storageKey, '1');
    setIsLocked(true);
    setIsSetupLockOpen(false);
    setSetupPin('');
    setSetupConfirmPin('');
    setSetupError(null);
    await enterFullscreenSafely();
  };

  const handleOpenLockModal = async () => {
    setSetupError(null);
    setSetupPin('');
    setSetupConfirmPin('');
    try {
      const me = await apiRequest<{ hasPin?: boolean }>('/api/admin/auth/me');
      setHasDbPin(Boolean(me?.hasPin));
    } catch {
      // keep cached value
    }
    setIsSetupLockOpen(true);
  };

  const handleSavePinAndLock = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError(null);
    if (!/^\d{4,6}$/.test(setupPin)) {
      setSetupError('PIN must be 4 to 6 digits.');
      return;
    }
    if (setupPin !== setupConfirmPin) {
      setSetupError('PIN confirmation does not match.');
      return;
    }
    setIsSavingPin(true);
    try {
      await apiRequest('/api/admin/auth/my-pin', {
        method: 'PATCH',
        body: { pin: setupPin },
      });
      setHasDbPin(true);
      await activateKioskLock();
    } catch (err: any) {
      setSetupError(err?.message || 'Failed to save PIN.');
    } finally {
      setIsSavingPin(false);
    }
  };

  const handleVerifyUnlock = useCallback(
    async (pinToCheck: string) => {
      if (!/^\d{4,6}$/.test(pinToCheck)) {
        setUnlockError('Enter your 4–6 digit staff PIN.');
        return;
      }
      setIsVerifyingPin(true);
      setUnlockError(null);
      try {
        await apiRequest('/api/admin/auth/verify-pin', {
          method: 'POST',
          body: { pin: pinToCheck },
        });
        sessionStorage.removeItem(storageKey);
        setIsLocked(false);
        setIsUnlockModalOpen(false);
        setUnlockPin('');
        await exitFullscreenSafely();
      } catch (err: any) {
        setUnlockError(err?.message || 'Incorrect PIN. Please try again.');
        setUnlockPin('');
      } finally {
        setIsVerifyingPin(false);
      }
    },
    [exitFullscreenSafely, storageKey]
  );

  const handleUnlockDigit = useCallback(
    (digit: string) => {
      if (isVerifyingPin) return;
      setUnlockError(null);
      setUnlockPin((prev) => (prev.length < 6 ? prev + digit : prev));
    },
    [isVerifyingPin]
  );

  useEffect(() => {
    if (!isUnlockModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleUnlockDigit(e.key);
      } else if (e.key === 'Backspace') {
        setUnlockPin((prev) => prev.slice(0, -1));
      } else if (e.key === 'Enter' && unlockPin.length >= 4) {
        handleVerifyUnlock(unlockPin);
      } else if (e.key === 'Escape') {
        setIsUnlockModalOpen(false);
        setUnlockPin('');
        setUnlockError(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isUnlockModalOpen, unlockPin, handleUnlockDigit, handleVerifyUnlock]);

  return {
    isLocked,
    hasDbPin,
    isSetupLockOpen,
    setIsSetupLockOpen,
    setupPin,
    setSetupPin,
    setupConfirmPin,
    setSetupConfirmPin,
    setupError,
    isSavingPin,
    isUnlockModalOpen,
    setIsUnlockModalOpen,
    unlockPin,
    setUnlockPin,
    unlockError,
    setUnlockError,
    isVerifyingPin,
    isNativeFullscreen,
    enterFullscreenSafely,
    activateKioskLock,
    handleOpenLockModal,
    handleSavePinAndLock,
    handleVerifyUnlock,
    handleUnlockDigit,
  };
}

export const DisplayKioskLockControls: React.FC<{
  lock: DisplayKioskLockState;
  idPrefix?: string;
}> = ({ lock, idPrefix = 'kds' }) => {
  if (lock.isLocked) {
    return (
      <div className="flex items-center gap-2">
        {!lock.isNativeFullscreen && (
          <button
            type="button"
            onClick={lock.enterFullscreenSafely}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white text-[#3D4F24] border border-[#3D4F24]/20 hover:bg-[#F4F5F2] cursor-pointer"
            title="Re-enter browser full screen"
          >
            <Maximize2 className="w-3.5 h-3.5 text-[#C27B0E]" />
            <span>Fullscreen</span>
          </button>
        )}
        <button
          id={`btn-unlock-${idPrefix}`}
          type="button"
          onClick={() => {
            lock.setUnlockPin('');
            lock.setUnlockError(null);
            lock.setIsUnlockModalOpen(true);
          }}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white text-[#1F2912] shadow-md shadow-amber-500/20 transition-all cursor-pointer"
        >
          <Unlock className="w-3.5 h-3.5" />
          <span>Unlock &amp; Exit</span>
        </button>
      </div>
    );
  }

  return (
    <button
      id={`btn-lock-fullscreen-${idPrefix}`}
      type="button"
      onClick={lock.handleOpenLockModal}
      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#E59A1C]/15 hover:bg-[#3D4F24] hover:text-white hover:border-[#3D4F24] text-[#C27B0E] border border-[#E59A1C]/35 transition-colors cursor-pointer"
      title="Enter full screen and lock display with PIN"
    >
      <Maximize2 className="w-3.5 h-3.5" />
      <Lock className="w-3 h-3" />
      <span>Full Screen &amp; Lock</span>
    </button>
  );
};

export const DisplayKioskLockModals: React.FC<{
  lock: DisplayKioskLockState;
  displayLabel: string;
}> = ({ lock, displayLabel }) => (
  <>
    {/* Modal 1: Enter Fullscreen & Lock Configuration */}
    {lock.isSetupLockOpen && (
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
        <div className="w-full max-w-md bg-white border border-[#3D4F24]/20 rounded-2xl shadow-2xl p-6 text-[#1F2912]">
          <div className="flex items-center justify-between pb-3 border-b border-[#3D4F24]/15 mb-4">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#C27B0E]" />
              <h3 className="text-base font-bold text-[#1F2912]">Full Screen &amp; PIN Lock</h3>
            </div>
            <button
              type="button"
              onClick={() => lock.setIsSetupLockOpen(false)}
              className="p-1 text-[#5A634A] hover:text-[#1F2912] rounded-lg hover:bg-[#F4F5F2]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-[#5A634A] mb-4">
            Locks this device on the {displayLabel} screen in full screen. Returning to the Admin navigation will require a verified staff PIN.
          </p>

          {lock.hasDbPin && (
            <div className="mb-4 p-4 rounded-xl bg-[#E59A1C]/15 border border-[#E59A1C]/35 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#C27B0E]">
                <ShieldCheck className="w-4 h-4" />
                <span>Your account already has a staff PIN configured.</span>
              </div>
              <button
                type="button"
                onClick={lock.activateKioskLock}
                className="w-full py-2.5 bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white text-[#1F2912] font-bold text-xs rounded-xl transition-all cursor-pointer"
              >
                Enter Full Screen &amp; Lock Now
              </button>
            </div>
          )}

          <form onSubmit={lock.handleSavePinAndLock} className="space-y-3">
            <div className="text-xs font-semibold text-[#3D4F24]">
              {lock.hasDbPin ? 'Or set a new 4–6 digit PIN before locking:' : 'Set a 4–6 digit unlock PIN before locking:'}
            </div>

            {lock.setupError && (
              <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 text-xs">
                {lock.setupError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#5A634A] mb-1">New PIN (4–6 digits)</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={lock.setupPin}
                  onChange={(e) => lock.setSetupPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full px-3 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-sm text-[#1F2912] tracking-widest font-mono focus:outline-none focus:border-[#3D4F24]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#5A634A] mb-1">Confirm PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={lock.setupConfirmPin}
                  onChange={(e) => lock.setSetupConfirmPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full px-3 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-sm text-[#1F2912] tracking-widest font-mono focus:outline-none focus:border-[#3D4F24]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => lock.setIsSetupLockOpen(false)}
                className="px-3.5 py-2 text-xs text-[#5A634A] hover:text-[#1F2912] rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={lock.isSavingPin}
                className="px-4 py-2 bg-[#3D4F24] hover:bg-[#5D7430] disabled:opacity-60 text-white border border-[#3D4F24] font-bold text-xs rounded-xl cursor-pointer"
              >
                {lock.isSavingPin ? 'Saving PIN...' : 'Save PIN & Lock'}
              </button>
            </div>
          </form>
        </div>
      </div>
    )}

    {/* Modal 2: Unlock PIN Pad */}
    {lock.isUnlockModalOpen && (
      <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
        <div className="w-full max-w-sm bg-white border border-[#3D4F24]/20 rounded-2xl shadow-2xl p-6 text-[#1F2912] flex flex-col items-center">
          <div className="w-12 h-12 rounded-2xl bg-[#E59A1C]/15 border border-[#E59A1C]/35 flex items-center justify-center mb-3 text-[#C27B0E]">
            <Lock className="w-6 h-6" />
          </div>

          <h3 className="text-base font-bold text-[#1F2912]">Enter PIN to Exit Display</h3>
          <p className="text-xs text-[#5A634A] text-center mt-1 mb-5">
            Verify your 4–6 digit staff or manager PIN to unlock navigation.
          </p>

          <div className="flex items-center justify-center gap-3 mb-4">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className={`w-3.5 h-3.5 rounded-full border transition-all ${
                  i < lock.unlockPin.length
                    ? 'bg-[#3D4F24] border-[#3D4F24]'
                    : i < 4
                      ? 'border-slate-500 bg-transparent'
                      : 'border-[#3D4F24]/20 bg-transparent opacity-40'
                }`}
              />
            ))}
          </div>

          {lock.unlockError && (
            <div className="w-full mb-3 p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-700 text-xs text-center">
              {lock.unlockError}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2.5 w-full mb-4">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => lock.handleUnlockDigit(digit)}
                className="h-12 rounded-xl bg-[#F4F5F2] hover:bg-[#3D4F24] border border-[#3D4F24]/15 text-lg font-bold text-[#1F2912] hover:text-white font-mono transition-colors cursor-pointer"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                lock.setUnlockPin((prev) => prev.slice(0, -1));
                lock.setUnlockError(null);
              }}
              className="h-12 rounded-xl bg-white hover:bg-[#F4F5F2] border border-[#3D4F24]/15 flex items-center justify-center text-[#5A634A] hover:text-[#1F2912] transition-colors cursor-pointer"
              aria-label="Backspace"
            >
              <Delete className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => lock.handleUnlockDigit('0')}
              className="h-12 rounded-xl bg-[#F4F5F2] hover:bg-[#3D4F24] border border-[#3D4F24]/15 text-lg font-bold text-[#1F2912] hover:text-white font-mono transition-colors cursor-pointer"
            >
              0
            </button>
            <button
              type="button"
              disabled={lock.unlockPin.length < 4 || lock.isVerifyingPin}
              onClick={() => lock.handleVerifyUnlock(lock.unlockPin)}
              className="h-12 rounded-xl bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white disabled:opacity-40 text-[#1F2912] font-bold text-xs transition-all cursor-pointer"
            >
              {lock.isVerifyingPin ? '...' : 'Unlock'}
            </button>
          </div>

          <div className="flex items-center gap-2 w-full">
            <button
              type="button"
              onClick={() => {
                lock.setIsUnlockModalOpen(false);
                lock.setUnlockPin('');
                lock.setUnlockError(null);
                lock.enterFullscreenSafely();
              }}
              className="flex-1 py-2.5 rounded-xl bg-[#F4F5F2] hover:bg-[#3D4F24]/10 text-[#1F2912] text-xs font-semibold cursor-pointer"
            >
              Stay Locked
            </button>
          </div>
        </div>
      </div>
    )}
  </>
);
