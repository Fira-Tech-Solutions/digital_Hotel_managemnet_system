import React, { useState } from 'react';
import { Lock, ShieldCheck, CheckCircle2, X } from 'lucide-react';
import { UserProfile } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { HotelLogo } from './HotelLogo';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile | null;
  hotelName?: string;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  hotelName = 'Hotel Admin',
}) => {
  const { login, logout } = useAuth();
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authSuccess, setAuthSuccess] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const handleAuthenticate = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsLoading(true);
    try {
      await login(emailInput, passwordInput);
      setAuthSuccess(true);
      setPasswordInput('');
      setTimeout(() => {
        setAuthSuccess(false);
        onClose();
      }, 600);
    } catch (err: any) {
      setAuthError(err?.message || 'Login failed. Check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      {/* Modal Container */}
      <div
        id="auth-modal-card"
        className="relative w-full max-w-md bg-[#F4F5F2] border border-[#3D4F24]/20 rounded-2xl shadow-2xl overflow-hidden p-6 sm:p-8 text-[#1F2912]"
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-[#5A634A] hover:text-[#1F2912] p-1 rounded-lg hover:bg-[#F4F5F2] transition-colors"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-16 h-16 rounded-2xl bg-[#E59A1C]/15 border border-[#E59A1C]/35 flex items-center justify-center mb-3 shadow-[0_0_20px_rgba(245,158,11,0.15)]">
            <HotelLogo variant="icon" size="lg" />
          </div>
          <h2 className="text-xl font-bold text-[#1F2912] tracking-tight">
            {hotelName}
          </h2>
          <span className="text-xs font-semibold text-[#C27B0E] uppercase tracking-widest mt-0.5">
            Staff Account Session
          </span>
        </div>

        {/* Section title */}
        <div className="mb-5 text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F5F2] border border-[#3D4F24]/20 text-xs font-medium text-[#3D4F24] mb-2">
            <Lock className="w-3 h-3 text-[#C27B0E]" />
            <span>SECURE ACCESS</span>
          </div>
          <p className="text-xs text-[#5A634A]">
            Please authenticate to continue to the administrative dashboard.
          </p>
        </div>

        {/* Error message */}
        {authError && (
          <div className="mb-4 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-700 text-xs text-center">
            {authError}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleAuthenticate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#3D4F24] mb-1">
              Staff Email
            </label>
            <input
              type="email"
              id="auth-input-email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 bg-white border border-[#3D4F24]/20 rounded-xl text-sm text-[#1F2912] placeholder-[#5A634A]/60 focus:outline-none focus:border-[#3D4F24]"
              placeholder="Enter staff email"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-[#3D4F24]">
                Password
              </label>
            </div>
            <input
              type="password"
              id="auth-input-password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 bg-white border border-[#3D4F24]/20 rounded-xl text-sm text-[#1F2912] placeholder-[#5A634A]/60 focus:outline-none focus:border-[#3D4F24]"
              placeholder="Enter your password"
            />
          </div>

          <button
            type="submit"
            id="btn-auth-submit"
            disabled={isLoading}
            className="w-full py-3 px-4 bg-[#3D4F24] hover:bg-[#5D7430] text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            {authSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-white" />
                <span>Authorized! Loading terminal...</span>
              </>
            ) : isLoading ? (
              <span>Authenticating...</span>
            ) : (
              <>
                <span>Authenticate</span>
              </>
            )}
          </button>
        </form>

        {/* Currently logged in as */}
        {currentUser && (
          <div className="mt-6 pt-5 border-t border-[#3D4F24]/15">
            <p className="text-[11px] font-semibold text-[#5A634A] uppercase tracking-wider mb-2.5 text-center">
              Currently Logged In
            </p>
            <div className="flex items-center justify-center gap-3">
              {currentUser.avatar ? (
                <img src={currentUser.avatar} alt={currentUser.name} className="w-10 h-10 rounded-full object-cover border border-[#E59A1C]/35" />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#E59A1C]/15 text-[#C27B0E] font-bold text-sm flex items-center justify-center border border-[#E59A1C]/35">
                  {currentUser.initials || currentUser.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <span className="text-sm font-bold text-[#1F2912] block">{currentUser.name}</span>
                <span className="text-[11px] text-[#C27B0E]">{currentUser.role}</span>
              </div>
              <button
                onClick={() => {
                  logout();
                  onClose();
                }}
                className="ml-2 px-3 py-1 rounded-lg text-xs text-[#5A634A] hover:text-red-600 hover:bg-[#F4F5F2] transition-colors"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}

        {/* Footer Security Badge */}
        <div className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-[#5A634A]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#5D7430]" />
          <span>Secure 256-bit Encrypted Connection</span>
        </div>
      </div>
    </div>
  );
};
