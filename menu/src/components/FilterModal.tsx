import { X, Check } from 'lucide-react';
import { DietaryTag } from '../types';

interface FilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedTags: DietaryTag[];
  onToggleTag: (tag: DietaryTag) => void;
  onResetFilters: () => void;
  priceSort: 'all' | 'under50' | 'under100' | 'high';
  onSelectPriceSort: (val: 'all' | 'under50' | 'under100' | 'high') => void;
  showPrices: boolean;
}

export function FilterModal({
  isOpen,
  onClose,
  selectedTags,
  onToggleTag,
  onResetFilters,
  priceSort,
  onSelectPriceSort,
  showPrices,
}: FilterModalProps) {
  if (!isOpen) return null;

  const dietaryOptions: { tag: DietaryTag; label: string; desc: string }[] = [
    { tag: 'GF', label: 'Gluten-Free (GF)', desc: 'Prepared without gluten-containing ingredients' },
    { tag: 'DF', label: 'Halal / Dairy-Free', desc: 'Prepared to Halal & dairy-free preferences' },
    { tag: 'VG', label: 'Vegetarian / Fasting (VG)', desc: 'Plant-forward & traditional Ethiopian fasting dishes' },
    { tag: 'SIGNATURE', label: 'Spiced / House Signature', desc: 'Traditional berbere & Melka Adama specialties' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-6 bg-[#1F2912]/70 backdrop-blur-sm transition-opacity overscroll-none touch-none">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative z-10 w-full max-w-md md:max-w-lg bg-[#F4F5F2] border-t md:border border-[#3D4F24]/20 rounded-t-3xl md:rounded-3xl p-5 md:p-6 pb-8 md:pb-6 space-y-6 max-h-[85dvh] overflow-y-auto overscroll-y-contain touch-pan-y animate-in slide-in-from-bottom md:zoom-in-95 duration-300 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#3D4F24]/15 pb-3">
          <h3 className="font-serif-luxury text-2xl font-bold text-[#1F2912]">
            Filter Menu
          </h3>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white text-[#3D4F24] hover:text-[#1F2912] flex items-center justify-center border border-[#3D4F24]/20 cursor-pointer"
            aria-label="Close filters"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <label className="block text-[11px] font-bold tracking-wider text-[#3D4F24] uppercase font-sans">
            Dietary Preferences
          </label>
          <div className="space-y-2">
            {dietaryOptions.map((opt) => {
              const isChecked = selectedTags.includes(opt.tag);
              return (
                <button
                  key={opt.tag}
                  type="button"
                  onClick={() => onToggleTag(opt.tag)}
                  className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                    isChecked
                      ? 'bg-[#3D4F24] border-[#3D4F24] text-[#F4F5F2]'
                      : 'bg-white border-[#3D4F24]/15 text-[#1F2912] hover:border-[#3D4F24]/45'
                  }`}
                >
                  <div>
                    <span className="font-semibold text-xs block">
                      {opt.label}
                    </span>
                    <span className={`text-[11px] block ${isChecked ? 'text-[#F4F5F2]/80' : 'text-[#5A634A]'}`}>
                      {opt.desc}
                    </span>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 transition-colors ${
                      isChecked
                        ? 'bg-[#E59A1C] border-[#E59A1C] text-[#1F2912]'
                        : 'border-[#3D4F24]/25 bg-[#F4F5F2]'
                    }`}
                  >
                    {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {showPrices && (
          <div className="space-y-3">
            <label className="block text-[11px] font-bold tracking-wider text-[#3D4F24] uppercase font-sans">
              Price Range (ETB)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'all', label: 'All Selections' },
                { id: 'under50', label: 'Under ETB 350' },
                { id: 'under100', label: 'ETB 350 – 600' },
                { id: 'high', label: 'ETB 600+ Mains' },
              ].map((p) => {
                const isSelected = priceSort === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => onSelectPriceSort(p.id as any)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-semibold border text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#3D4F24] border-[#3D4F24] text-[#F4F5F2]'
                        : 'bg-white border-[#3D4F24]/15 text-[#3D4F24] hover:border-[#3D4F24]/45'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="pt-2 flex items-center gap-3">
          <button
            onClick={onResetFilters}
            className="px-4 py-3 rounded-xl bg-white hover:bg-[#F4F5F2] text-[#3D4F24] text-xs font-semibold tracking-wider uppercase transition-colors border border-[#3D4F24]/20 cursor-pointer"
          >
            Reset
          </button>
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-xl bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white text-[#1F2912] text-xs font-bold tracking-wider uppercase transition-colors cursor-pointer"
          >
            Apply Filters
          </button>
        </div>
      </div>
    </div>
  );
}
