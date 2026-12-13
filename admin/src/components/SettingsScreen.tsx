import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Building2, 
  Clock, 
  PhoneCall, 
  Globe, 
  ShieldAlert,
  Languages,
  CheckCircle2,
  UploadCloud,
  Image as ImageIcon,
  Loader2,
  X
} from 'lucide-react';
import { HotelProfileConfig } from '../types';
import { getUploadStorageStatus, uploadImageFile, UploadStorageStatus } from '../lib/upload';

interface SettingsScreenProps {
  hotelProfile: HotelProfileConfig;
  onSaveProfile: (profile: HotelProfileConfig) => Promise<void>;
}

function isValidOptionalHttpUrl(val?: string): boolean {
  const trimmed = (val || '').trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  hotelProfile,
  onSaveProfile,
}) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'hours' | 'contact' | 'languages'>('profile');
  const [formData, setFormData] = useState<HotelProfileConfig>({ ...hotelProfile });
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('saved');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  const [storageStatus, setStorageStatus] = useState<UploadStorageStatus | null>(null);

  const debounceRef = useRef<number | null>(null);
  const latestDraftRef = useRef<HotelProfileConfig>(hotelProfile);
  const lastSavedRef = useRef<string>(JSON.stringify(hotelProfile));
  const onSaveProfileRef = useRef(onSaveProfile);
  onSaveProfileRef.current = onSaveProfile;

  useEffect(() => {
    const incoming = JSON.stringify(hotelProfile);
    if (incoming !== lastSavedRef.current && debounceRef.current === null) {
      lastSavedRef.current = incoming;
      latestDraftRef.current = { ...hotelProfile };
      setFormData({ ...hotelProfile });
    }
  }, [hotelProfile]);

  useEffect(() => {
    getUploadStorageStatus().then(setStorageStatus).catch(() => {});
  }, []);

  const persistProfile = useCallback(async (next: HotelProfileConfig) => {
    if (!next.hotelName.trim()) {
      setSaveError('Hotel & Restaurant Name cannot be empty.');
      setSaveState('idle');
      return;
    }
    if (!isValidOptionalHttpUrl(next.menuBaseUrl)) {
      setSaveError('Enter a valid URL starting with http:// or https://');
      setSaveState('idle');
      return;
    }
    const serialized = JSON.stringify(next);
    if (serialized === lastSavedRef.current) {
      setSaveState('saved');
      setSaveError(null);
      return;
    }

    setSaveState('saving');
    setSaveError(null);
    try {
      await onSaveProfileRef.current(next);
      lastSavedRef.current = serialized;
      setSaveState('saved');
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to save hotel settings.');
      setSaveState('idle');
    }
  }, []);

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
        debounceRef.current = null;
        void persistProfile(latestDraftRef.current);
      }
    };
  }, [persistProfile]);

  const applyImmediateChange = (
    updater: (prev: HotelProfileConfig) => HotelProfileConfig
  ) => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    setFormData((prev) => {
      const next = updater(prev);
      latestDraftRef.current = next;
      void persistProfile(next);
      return next;
    });
  };

  const applyDebouncedChange = (
    updater: (prev: HotelProfileConfig) => HotelProfileConfig
  ) => {
    setSaveState('saving');
    setSaveError(null);
    setFormData((prev) => {
      const next = updater(prev);
      latestDraftRef.current = next;
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
      debounceRef.current = window.setTimeout(() => {
        debounceRef.current = null;
        void persistProfile(latestDraftRef.current);
      }, 600);
      return next;
    });
  };

  const handleLogoUpload = async (file: File) => {
    setLogoUploadError(null);
    setIsUploadingLogo(true);
    try {
      const res = await uploadImageFile(file, 'hotel');
      applyImmediateChange((prev) => ({ ...prev, logoUrl: res.url }));
    } catch (err: any) {
      setLogoUploadError(err?.message || 'Logo upload failed.');
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleToggleDay = (dayIndex: number) => {
    applyImmediateChange((prev) => ({
      ...prev,
      operatingHours: prev.operatingHours.map((item, idx) =>
        idx === dayIndex ? { ...item, isOpen: !item.isOpen } : item
      ),
    }));
  };

  const handleHourChange = (
    dayIndex: number,
    field: 'openTime' | 'closeTime' | 'kitchenCutoff',
    val: string
  ) => {
    applyDebouncedChange((prev) => ({
      ...prev,
      operatingHours: prev.operatingHours.map((item, idx) =>
        idx === dayIndex ? { ...item, [field]: val } : item
      ),
    }));
  };

  const handleToggleLanguage = (code: string) => {
    applyImmediateChange((prev) => ({
      ...prev,
      languages: prev.languages.map((l) =>
        l.code === code ? { ...l, isEnabled: !l.isEnabled } : l
      ),
    }));
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#121417] text-slate-100 overflow-hidden">
      {/* Header */}
      <div className="p-4 sm:p-6 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-4 bg-[#111317]/50">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            Hotel & Restaurant Settings
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Changes save and apply automatically across the system as you edit.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {saveError && (
            <span className="text-xs text-red-400 font-semibold bg-red-500/10 border border-red-500/30 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>{saveError}</span>
            </span>
          )}
          {saveState === 'saving' ? (
            <span className="text-xs text-amber-300 font-semibold bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Saving changes...</span>
            </span>
          ) : !saveError ? (
            <span className="text-xs text-emerald-400 font-semibold bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>All changes saved</span>
            </span>
          ) : null}
        </div>
      </div>

      {/* Main split settings view matching Image 16.png */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
        {/* Left Settings Tabs */}
        <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-slate-800/80 bg-[#14181F] p-4 flex flex-col space-y-1.5 overflow-y-auto">
          <button
            id="tab-btn-profile"
            onClick={() => setActiveTab('profile')}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'profile'
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30 shadow-sm font-bold'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Hotel Profile</span>
          </button>

          <button
            id="tab-btn-hours"
            onClick={() => setActiveTab('hours')}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'hours'
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30 shadow-sm font-bold'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Operating Hours</span>
          </button>

          <button
            id="tab-btn-contact"
            onClick={() => setActiveTab('contact')}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'contact'
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30 shadow-sm font-bold'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <PhoneCall className="w-4 h-4" />
            <span>Contact Info</span>
          </button>

          <button
            id="tab-btn-languages"
            onClick={() => setActiveTab('languages')}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'languages'
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30 shadow-sm font-bold'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Languages className="w-4 h-4" />
            <span>Guest Menu Languages</span>
          </button>
        </div>

        {/* Right Settings Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {/* TAB 1: HOTEL PROFILE (Matches Image 16.png) */}
          {activeTab === 'profile' && (
            <div className="max-w-2xl space-y-6">
              <div>
                <h3 className="text-base font-bold text-white tracking-tight">
                  {formData.hotelName || 'Hotel'} Profile
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Configure your property details, branding tagline, and official address.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#16191F] border border-slate-800/90 shadow-lg space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-300">
                      Hotel Brand Logo
                    </label>
                    {storageStatus && (
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                          storageStatus.configured
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                            : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                        }`}
                      >
                        {storageStatus.configured
                          ? `Cloudinary CDN (${storageStatus.folder})`
                          : 'Local Storage (Add Cloudinary keys in api/.env)'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4">
                    {formData.logoUrl ? (
                      <div className="relative w-16 h-16 rounded-2xl overflow-hidden border border-slate-700 bg-slate-900 shrink-0">
                        <img
                          src={formData.logoUrl}
                          alt="Hotel logo"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => applyImmediateChange((prev) => ({ ...prev, logoUrl: '' }))}
                          className="absolute top-1 right-1 p-0.5 rounded-full bg-black/70 text-white hover:bg-red-500"
                          title="Remove logo"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="w-16 h-16 rounded-2xl border border-dashed border-slate-700 bg-slate-900/60 flex items-center justify-center text-slate-500 shrink-0">
                        <ImageIcon className="w-6 h-6" />
                      </div>
                    )}

                    <label className="flex-1 flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl border border-dashed border-slate-700 hover:border-amber-500/60 bg-slate-900/60 hover:bg-slate-900 text-xs font-semibold text-slate-300 hover:text-amber-300 cursor-pointer transition-colors">
                      {isUploadingLogo ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                          <span>Uploading Logo...</span>
                        </>
                      ) : (
                        <>
                          <UploadCloud className="w-4 h-4 text-amber-400" />
                          <span>Upload Hotel Logo (Max 5MB)</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                        className="hidden"
                        disabled={isUploadingLogo}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleLogoUpload(file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                  {logoUploadError && (
                    <p className="text-[11px] text-red-400 mt-1.5">{logoUploadError}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Hotel & Restaurant Name
                  </label>
                  <input
                    type="text"
                    id="setting-hotel-name"
                    value={formData.hotelName}
                    onChange={(e) =>
                      applyDebouncedChange((prev) => ({ ...prev, hotelName: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Brand Slogan / Tagline
                  </label>
                  <input
                    type="text"
                    id="setting-slogan"
                    value={formData.slogan}
                    onChange={(e) =>
                      applyDebouncedChange((prev) => ({ ...prev, slogan: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Primary Address
                  </label>
                  <textarea
                    rows={3}
                    id="setting-address"
                    value={formData.primaryAddress}
                    onChange={(e) =>
                      applyDebouncedChange((prev) => ({ ...prev, primaryAddress: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Official Website URL
                  </label>
                  <input
                    type="url"
                    id="setting-website"
                    value={formData.officialWebsite}
                    onChange={(e) =>
                      applyDebouncedChange((prev) => ({ ...prev, officialWebsite: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                {/* Live Guest Menu Domain for QR Codes */}
                <div className="pt-4 mt-2 border-t border-slate-800 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="setting-menu-base-url"
                      className="flex items-center gap-1.5 text-xs font-bold text-amber-400"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Live Guest Menu Domain (QR Code URL Base)</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const detected =
                          window.location.port === '3000'
                            ? `${window.location.protocol}//${window.location.hostname}:3001`
                            : window.location.origin;
                        applyImmediateChange((prev) => ({ ...prev, menuBaseUrl: detected }));
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 border border-slate-700 cursor-pointer"
                    >
                      Detect Local Menu URL
                    </button>
                  </div>
                  <input
                    type="url"
                    id="setting-menu-base-url"
                    value={formData.menuBaseUrl || ''}
                    onChange={(e) =>
                      applyDebouncedChange((prev) => ({ ...prev, menuBaseUrl: e.target.value }))
                    }
                    placeholder="https://menu.yourhotel.com  (or http://192.168.1.10:3001)"
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs sm:text-sm text-white font-mono focus:outline-none focus:border-amber-500"
                  />
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Every QR code and menu link in <span className="text-slate-200 font-semibold">QR Codes &amp; Tables</span> uses this domain automatically. Update it whenever your domain or tunnel URL changes so printed and scanned links never go stale.
                  </p>
                  {formData.menuBaseUrl && (
                    <div className="px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] font-mono text-emerald-400 truncate">
                      Preview: {formData.menuBaseUrl.trim().replace(/\/+$/, '')}/t/&lt;table-qr-token&gt;
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: OPERATING HOURS */}
          {activeTab === 'hours' && (
            <div className="max-w-3xl space-y-6">
              <div>
                <h3 className="text-base font-bold text-white tracking-tight">
                  Operating Hours & Kitchen Cutoff
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Define daily dining room openings and kitchen last-call order cutoffs.
                </p>
              </div>

              <div className="rounded-2xl bg-[#16191F] border border-slate-800/90 shadow-lg overflow-hidden divide-y divide-slate-800/80">
                {formData.operatingHours.map((schedule, idx) => (
                  <div key={schedule.day} className="p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3 w-32">
                      <button
                        onClick={() => handleToggleDay(idx)}
                        className={`w-8 h-4 rounded-full transition-colors relative ${
                          schedule.isOpen ? 'bg-amber-500' : 'bg-slate-700'
                        }`}
                      >
                        <span className={`absolute top-0.5 w-3 h-3 rounded-full bg-slate-950 transition-all ${
                          schedule.isOpen ? 'right-0.5' : 'left-0.5'
                        }`} />
                      </button>
                      <span className={`text-xs font-bold ${schedule.isOpen ? 'text-white' : 'text-slate-500'}`}>
                        {schedule.day}
                      </span>
                    </div>

                    {schedule.isOpen ? (
                      <div className="flex items-center gap-3 text-xs">
                        <div className="flex items-center gap-1.5 bg-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-700">
                          <span className="text-[10px] text-slate-400">Open:</span>
                          <input
                            type="text"
                            value={schedule.openTime}
                            onChange={(e) => handleHourChange(idx, 'openTime', e.target.value)}
                            className="w-20 bg-transparent text-white focus:outline-none font-mono"
                          />
                        </div>

                        <span className="text-slate-600">-</span>

                        <div className="flex items-center gap-1.5 bg-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-700">
                          <span className="text-[10px] text-slate-400">Close:</span>
                          <input
                            type="text"
                            value={schedule.closeTime}
                            onChange={(e) => handleHourChange(idx, 'closeTime', e.target.value)}
                            className="w-20 bg-transparent text-white focus:outline-none font-mono"
                          />
                        </div>

                        <div className="flex items-center gap-1.5 bg-amber-500/10 px-2.5 py-1.5 rounded-lg border border-amber-500/20">
                          <span className="text-[10px] text-amber-400 font-bold">Kitchen Last Call:</span>
                          <input
                            type="text"
                            value={schedule.kitchenCutoff}
                            onChange={(e) => handleHourChange(idx, 'kitchenCutoff', e.target.value)}
                            className="w-20 bg-transparent text-amber-300 focus:outline-none font-mono"
                          />
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">
                        Closed for Service
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: CONTACT INFO */}
          {activeTab === 'contact' && (
            <div className="max-w-2xl space-y-6">
              <div>
                <h3 className="text-base font-bold text-white tracking-tight">
                  Hotlines & Inquiries
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Emergency contact channels and concierge reservation numbers.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#16191F] border border-slate-800/90 shadow-lg space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Reservations Phone Line
                  </label>
                  <input
                    type="text"
                    value={formData.contactInfo.reservationsPhone}
                    onChange={(e) =>
                      applyDebouncedChange((prev) => ({
                        ...prev,
                        contactInfo: { ...prev.contactInfo, reservationsPhone: e.target.value },
                      }))
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Concierge Email
                  </label>
                  <input
                    type="email"
                    value={formData.contactInfo.conciergeEmail}
                    onChange={(e) =>
                      applyDebouncedChange((prev) => ({
                        ...prev,
                        contactInfo: { ...prev.contactInfo, conciergeEmail: e.target.value },
                      }))
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Emergency Duty Manager Contact
                  </label>
                  <input
                    type="text"
                    value={formData.contactInfo.emergencyManager}
                    onChange={(e) =>
                      applyDebouncedChange((prev) => ({
                        ...prev,
                        contactInfo: { ...prev.contactInfo, emergencyManager: e.target.value },
                      }))
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Official Social Handle (@)
                  </label>
                  <input
                    type="text"
                    value={formData.contactInfo.socialHandle}
                    onChange={(e) =>
                      applyDebouncedChange((prev) => ({
                        ...prev,
                        contactInfo: { ...prev.contactInfo, socialHandle: e.target.value },
                      }))
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: LANGUAGES */}
          {activeTab === 'languages' && (
            <div className="max-w-2xl space-y-6">
              <div>
                <h3 className="text-base font-bold text-white tracking-tight">
                  Guest Digital Menu Languages
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Enable international translations for foreign guests scanning table QR codes.
                </p>
              </div>

              <div className="rounded-2xl bg-[#16191F] border border-slate-800/90 shadow-lg divide-y divide-slate-800/80">
                {formData.languages.map((lang) => (
                  <div key={lang.code} className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-xl">{lang.flag}</span>
                      <div>
                        <span className="text-xs font-bold text-white flex items-center gap-2">
                          {lang.name}
                          {lang.isDefault && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px]">
                              Default
                            </span>
                          )}
                        </span>
                        <span className="text-[10px] text-slate-500 uppercase font-mono">
                          Locale: {lang.code}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleToggleLanguage(lang.code)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                        lang.isEnabled
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                          : 'bg-slate-800 text-slate-500 border-slate-700'
                      }`}
                    >
                      {lang.isEnabled ? 'Active' : 'Disabled'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
