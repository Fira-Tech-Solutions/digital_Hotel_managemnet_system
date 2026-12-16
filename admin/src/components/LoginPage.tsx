import React, { useState, useEffect } from 'react';
import { ShieldCheck, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hotelName, setHotelName] = useState('Dembel View International Hotel');

  useEffect(() => {
    apiRequest<{ name: string }>('/api/public/hotel')
      .then((data) => {
        if (data?.name) setHotelName(data.name);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      await login(email, password);
    } catch (err: any) {
      setError(err?.message || 'Invalid credentials. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#FFFFFF] text-[#0F172A]">
      {/* Left Side: Pure Twilight Hotel Photography */}
      <div className="hidden lg:block lg:w-[60%] relative overflow-hidden">
        <img
          src="/images/hero-twilight-entrance.jpg"
          alt={hotelName}
          className="w-full h-full object-cover object-center select-none"
        />
      </div>

      {/* Right Side: Full Open Login Panel */}
      <div className="w-full lg:w-[40%] flex flex-col justify-center relative z-10 px-8 py-12 sm:px-14 lg:px-16 bg-[#FFFFFF]">
        {/* Mobile background image fallback */}
        <div
          className="absolute inset-0 lg:hidden bg-cover bg-center pointer-events-none"
          style={{
            backgroundImage: `url('/images/hero-twilight-entrance.jpg')`,
          }}
        >
          <div className="absolute inset-0 bg-[#FFFFFF]/92 backdrop-blur-md" />
        </div>

        <div className="relative w-full max-w-md mx-auto">
          <div className="mb-8 flex items-center gap-3.5">
            <img
              src="/logo.svg"
              alt={hotelName}
              className="w-14 h-14 rounded-xl bg-white p-1 object-contain border border-[#DCE2EA]"
            />
            <div>
              <span className="font-serif-luxury text-2xl sm:text-3xl font-bold text-[#0F172A] block leading-tight tracking-tight">
                {hotelName}
              </span>
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#475569]">
                Staff &amp; Operations Portal
              </span>
            </div>
          </div>

          <div className="mb-8">
            <h1 className="font-serif-luxury text-3xl font-semibold text-[#0F172A] leading-tight">
              Welcome Back
            </h1>
            <p className="text-sm text-[#475569] mt-1.5">
              Sign in with your staff email and password to manage hotel operations.
            </p>
          </div>

          {error && (
            <div className="mb-6 px-4 py-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm text-center">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block mb-2 text-xs uppercase tracking-[0.1em] font-bold text-[#162436]">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
                className="w-full px-4 py-3.5 rounded-xl bg-[#F4F6F9] border border-[#162436]/20 text-base text-[#0F172A] placeholder-[#475569]/60 focus:outline-none focus:bg-[#FFFFFF] focus:border-[#162436] transition-colors"
                placeholder="admin@adama-hotel.com"
              />
            </div>

            <div>
              <label className="block mb-2 text-xs uppercase tracking-[0.1em] font-bold text-[#162436]">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full px-4 py-3.5 pr-12 rounded-xl bg-[#F4F6F9] border border-[#162436]/20 text-base text-[#0F172A] placeholder-[#475569]/60 focus:outline-none focus:bg-[#FFFFFF] focus:border-[#162436] transition-colors"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#0F172A] cursor-pointer"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-4 rounded-xl bg-[#162436] hover:bg-[#274060] disabled:opacity-60 text-[#FFFFFF] text-xs font-bold tracking-[0.14em] uppercase transition-colors cursor-pointer"
              >
                {isLoading ? 'Authenticating...' : 'Sign In to Operations'}
              </button>
            </div>
          </form>

          <div className="mt-8 pt-6 border-t border-[#DCE2EA] text-center">
            <p className="flex items-center justify-center gap-2 text-sm text-[#475569]">
              <ShieldCheck className="w-4 h-4 text-[#162436]" />
              <span>Secured RBAC Hotel Operations</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
