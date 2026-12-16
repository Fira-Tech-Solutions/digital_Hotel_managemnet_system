import React, { useState } from 'react';
import { 
  Palette, 
  Type, 
  Layout, 
  UploadCloud, 
  Smartphone, 
  Check, 
  RotateCcw
} from 'lucide-react';
import { MenuItem, ThemeConfig } from '../types';
import { HotelLogo } from './HotelLogo';

interface ThemeScreenProps {
  theme: ThemeConfig;
  onUpdateTheme: (newTheme: Partial<ThemeConfig>) => void;
  onSaveTheme: (themeToSave: ThemeConfig) => Promise<void>;
  menuItems: MenuItem[];
}

export const ThemeScreen: React.FC<ThemeScreenProps> = ({
  theme,
  onUpdateTheme,
  onSaveTheme,
  menuItems,
}) => {
  const [selectedMobileCategory, setSelectedMobileCategory] = useState<string>('All');
  const [saveToast, setSaveToast] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const fontOptions = [
    { label: 'Inter (Default Sans)', value: 'Inter (Default)' },
    { label: 'Playfair Display (Luxury Serif)', value: 'Playfair Display' },
    { label: 'Cormorant Garamond (Fine Dining)', value: 'Cormorant Garamond' },
    { label: 'Cinzel (Classical Roman)', value: 'Cinzel' },
  ];

  const handleSaveTheme = async () => {
    setIsSaving(true);
    setSaveError(null);
    try {
      await onSaveTheme(theme);
      setSaveToast(true);
      setTimeout(() => setSaveToast(false), 2500);
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to save theme to server.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetDefaults = () => {
    onUpdateTheme({
      primaryColor: '#3D4F24',
      backgroundColor: '#F4F5F2',
      primaryFont: 'Plus Jakarta Sans',
      layoutTemplate: 'luxury-cards',
      tagline: 'Award-Winning 3-Star Hospitality',
    });
  };

  // Get active items for preview
  const displayItems = menuItems.filter((i) => 
    selectedMobileCategory === 'All' || i.category === selectedMobileCategory
  ).slice(0, 3);

  // Font family css mapping
  const getFontFamilyStyle = () => {
    if (theme.primaryFont.includes('Playfair')) return "'Playfair Display', serif";
    if (theme.primaryFont.includes('Cormorant')) return "'Cormorant Garamond', serif";
    if (theme.primaryFont.includes('Cinzel')) return "'Cinzel', serif";
    return "'Plus Jakarta Sans', sans-serif";
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#F4F5F2] text-[#1F2912] p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#3D4F24]/15">
        <div>
          <h2 className="text-xl font-bold text-[#1F2912] tracking-tight">
            Guest Experience & Branding
          </h2>
          <p className="text-xs text-[#5A634A] mt-0.5">
            Customize colors, typography, logos, and visual layout rendered on diners' mobile devices.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {saveToast && (
            <span className="text-xs text-[#5D7430] font-semibold bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-lg animate-fadeIn">
              ✓ Theme Saved to Database!
            </span>
          )}
          {saveError && (
            <span className="text-xs text-red-600 font-semibold bg-red-500/10 border border-red-500/30 px-3 py-1.5 rounded-lg">
              {saveError}
            </span>
          )}
          <button
            onClick={handleResetDefaults}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#5A634A] hover:text-[#1F2912] hover:bg-[#F4F5F2] border border-[#3D4F24]/15 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          <button
            onClick={handleSaveTheme}
            disabled={isSaving}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white disabled:opacity-60 text-[#1F2912] shadow-sm transition-colors cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving...' : 'Save & Publish'}</span>
          </button>
        </div>
      </div>

      {/* Split view: Config Panels on Left, iPhone Mockup on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 7 Columns: Form Controls */}
        <div className="lg:col-span-7 space-y-6">
          {/* Section 1: Brand Colors */}
          <div className="p-6 rounded-2xl bg-white border border-[#3D4F24]/15 shadow-lg space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1F2912] pb-3 border-b border-[#3D4F24]/15">
              <Palette className="w-4 h-4 text-[#C27B0E]" />
              <span>Brand Colors</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Primary Accent Color */}
              <div>
                <label className="block text-xs font-semibold text-[#3D4F24] mb-1.5">
                  Primary Accent Color
                </label>
                <div className="flex items-center gap-2 p-2 rounded-xl bg-white border border-[#3D4F24]/20">
                  <input
                    type="color"
                    value={theme.primaryColor}
                    onChange={(e) => onUpdateTheme({ primaryColor: e.target.value })}
                    className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                  />
                  <input
                    type="text"
                    value={theme.primaryColor}
                    onChange={(e) => onUpdateTheme({ primaryColor: e.target.value })}
                    className="flex-1 bg-transparent text-xs font-mono text-[#1F2912] focus:outline-none uppercase"
                  />
                </div>
                <span className="text-[11px] text-[#5A634A] mt-1 block">
                  Used for highlight buttons, badges, and prices
                </span>
              </div>

              {/* Background Canvas Color */}
              <div>
                <label className="block text-xs font-semibold text-[#3D4F24] mb-1.5">
                  Guest Canvas Background
                </label>
                <div className="flex items-center gap-2 p-2 rounded-xl bg-white border border-[#3D4F24]/20">
                  <input
                    type="color"
                    value={theme.backgroundColor}
                    onChange={(e) => onUpdateTheme({ backgroundColor: e.target.value })}
                    className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                  />
                  <input
                    type="text"
                    value={theme.backgroundColor}
                    onChange={(e) => onUpdateTheme({ backgroundColor: e.target.value })}
                    className="flex-1 bg-transparent text-xs font-mono text-[#1F2912] focus:outline-none uppercase"
                  />
                </div>
                <span className="text-[11px] text-[#5A634A] mt-1 block">
                  Background for mobile dining menu
                </span>
              </div>
            </div>
          </div>

          {/* Section 2: Typography & Identity */}
          <div className="p-6 rounded-2xl bg-white border border-[#3D4F24]/15 shadow-lg space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1F2912] pb-3 border-b border-[#3D4F24]/15">
              <Type className="w-4 h-4 text-[#C27B0E]" />
              <span>Typography & Identity</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3D4F24] mb-1.5">
                  Primary Display Font
                </label>
                <select
                  value={theme.primaryFont}
                  onChange={(e) => onUpdateTheme({ primaryFont: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#3D4F24]/20 rounded-xl text-xs text-[#1F2912] focus:outline-none focus:border-[#3D4F24] cursor-pointer"
                >
                  {fontOptions.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3D4F24] mb-1.5">
                  Guest Header Restaurant Name
                </label>
                <input
                  type="text"
                  value={theme.restaurantName}
                  onChange={(e) => onUpdateTheme({ restaurantName: e.target.value })}
                  className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-xs text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3D4F24] mb-1.5">
                Table Header Tagline
              </label>
              <input
                type="text"
                value={theme.tagline}
                onChange={(e) => onUpdateTheme({ tagline: e.target.value })}
                className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-xs text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
              />
            </div>
          </div>

          {/* Section 3: Layout Templates matching Image 12.png */}
          <div className="p-6 rounded-2xl bg-white border border-[#3D4F24]/15 shadow-lg space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1F2912] pb-3 border-b border-[#3D4F24]/15">
              <Layout className="w-4 h-4 text-[#C27B0E]" />
              <span>Layout Template</span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                { id: 'luxury-cards', title: 'Luxury Cards', desc: 'Full image hero cards with gold accents' },
                { id: 'classic-bistro', title: 'Classic Bistro', desc: 'Refined editorial typography with prices' },
                { id: 'modern-grid', title: 'Modern Grid', desc: 'Compact dual-column photo layout' },
              ].map((template) => {
                const isSelected = theme.layoutTemplate === template.id;

                return (
                  <button
                    key={template.id}
                    type="button"
                    onClick={() => onUpdateTheme({ layoutTemplate: template.id as any })}
                    className={`p-3.5 rounded-xl text-left border transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'border-amber-500/80 bg-[#E59A1C]/15 text-[#C27B0E] shadow-md'
                        : 'border-[#3D4F24]/15 bg-white hover:bg-[#F4F5F2] text-[#5A634A] hover:text-[#1F2912]'
                    }`}
                  >
                    <div>
                      <span className="text-xs font-bold block mb-1">{template.title}</span>
                      <span className="text-[10px] leading-tight text-[#5A634A] block">{template.desc}</span>
                    </div>
                    {isSelected && (
                      <span className="mt-3 inline-flex items-center gap-1 text-[10px] font-bold text-[#C27B0E]">
                        <Check className="w-3 h-3" /> Selected
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right 5 Columns: Realistic Live Mobile Phone Simulation Mockup */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="flex items-center gap-2 mb-3 text-xs font-semibold text-[#5A634A]">
            <Smartphone className="w-4 h-4 text-[#C27B0E]" />
            <span>Interactive Mobile Guest Preview</span>
          </div>

          {/* Phone Frame */}
          <div 
            id="mobile-preview-frame"
            className="w-[340px] sm:w-[360px] h-[640px] bg-black rounded-[44px] p-3 shadow-[0_25px_60px_rgba(0,0,0,0.8)] border-[6px] border-[#3D4F24]/20 relative overflow-hidden flex flex-col select-none"
          >
            {/* Dynamic Island / Speaker Notch */}
            <div className="w-28 h-4 bg-white rounded-full mx-auto mb-2 flex items-center justify-center">
              <div className="w-2.5 h-2.5 rounded-full bg-[#F4F5F2] mr-2" />
              <div className="w-2 h-2 rounded-full bg-blue-900/40" />
            </div>

            {/* Inner Guest Screen with User Theme Applied */}
            <div 
              className="flex-1 rounded-[32px] overflow-y-auto flex flex-col text-slate-900 transition-colors relative"
              style={{ 
                backgroundColor: theme.backgroundColor,
                fontFamily: getFontFamilyStyle()
              }}
            >
              {/* Mobile Top Navigation & Brand Header */}
              <div className="p-4 text-center border-b border-black/5 bg-white/70 backdrop-blur-md sticky top-0 z-10">
                <HotelLogo variant="badge" size="sm" className="scale-90 mb-1" />
                <h3 className="text-sm font-extrabold text-slate-900 tracking-tight">
                  {theme.restaurantName}
                </h3>
                <p className="text-[10px] text-[#5A634A] font-medium">
                  {theme.tagline}
                </p>

                {/* Categories Pills */}
                <div className="flex items-center justify-center gap-1.5 mt-3 overflow-x-auto no-scrollbar py-1">
                  {['All', 'Appetizers', 'Mains', 'Desserts', 'Drinks'].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedMobileCategory(cat)}
                      className={`px-3 py-1 rounded-full text-[10px] font-bold transition-all whitespace-nowrap ${
                        selectedMobileCategory === cat
                          ? 'text-[#1F2912] shadow-sm'
                          : 'bg-black/5 text-[#5A634A]'
                      }`}
                      style={{
                        backgroundColor: selectedMobileCategory === cat ? theme.primaryColor : undefined,
                      }}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dishes list */}
              <div className="p-4 space-y-3.5 flex-1">
                {displayItems.map((dish) => (
                  <div 
                    key={dish.id} 
                    className="p-3 bg-white rounded-2xl shadow-sm border border-black/5 flex gap-3 items-center group"
                  >
                    {dish.image && (
                      <img 
                        src={dish.image} 
                        alt={dish.name} 
                        className="w-16 h-16 rounded-xl object-cover flex-shrink-0"
                      />
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-1">
                        <h4 className="text-xs font-bold text-slate-900 truncate">
                          {dish.name}
                        </h4>
                      </div>
                      {dish.description && (
                        <p className="text-[10px] text-[#5A634A] line-clamp-1 mt-0.5">
                          {dish.description}
                        </p>
                      )}
                      <div className="flex items-center justify-between mt-2">
                        <span 
                          className="text-xs font-extrabold font-mono"
                          style={{ color: theme.primaryColor }}
                        >
                          ETB {dish.price.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
