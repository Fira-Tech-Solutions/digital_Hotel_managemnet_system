import { useState, useMemo, useEffect } from 'react';
import { Search, SlidersHorizontal, Plus, Sparkles, QrCode, Eye, Clock } from 'lucide-react';
import { Dish, CategoryId } from '../types';
import { formatETB } from '../lib/currency';

const CATEGORY_LABELS: Record<string, string> = {
  starters: 'Starters',
  mains: 'Mains',
  wine: 'Wine Cellar',
  desserts: 'Desserts',
  cocktails: 'Cocktails',
};

interface ExploreViewProps {
  dishes: Dish[];
  categories?: { id: string; name: string }[];
  onSelectDish: (dish: Dish) => void;
  onOpenFilters: () => void;
  activeFilterCount: number;
  hasScannedQr: boolean;
  onRequestScanQr: () => void;
}

export function ExploreView({
  dishes,
  categories,
  onSelectDish,
  onOpenFilters,
  activeFilterCount,
  hasScannedQr,
  onRequestScanQr,
}: ExploreViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>('mains');
  const [searchQuery, setSearchQuery] = useState('');

  const availableCategories = useMemo(() => {
    const catSet = new Set<string>();
    dishes.forEach((d) => catSet.add(d.category));

    if (categories && categories.length > 0) {
      const seen = new Set<string>();
      const list: { id: string; name: string }[] = [];
      for (const c of categories) {
        if (!seen.has(c.id) && (catSet.has(c.id) || categories.some((x) => x.id === c.id))) {
          // Include categories that have items (after current filters or overall)
          if (catSet.has(c.id)) {
            seen.add(c.id);
            list.push({ id: c.id, name: c.name });
          }
        }
      }
      for (const id of catSet) {
        if (!seen.has(id)) {
          seen.add(id);
          list.push({ id, name: CATEGORY_LABELS[id] || id });
        }
      }
      return list;
    }

    const order: CategoryId[] = ['starters', 'mains', 'wine', 'desserts', 'cocktails'];
    const ordered = order.filter((c) => catSet.has(c)).map((c) => ({
      id: c,
      name: CATEGORY_LABELS[c] || c,
    }));
    for (const id of catSet) {
      if (!ordered.some((c) => c.id === id)) {
        ordered.push({ id, name: CATEGORY_LABELS[id] || id });
      }
    }
    return ordered;
  }, [dishes, categories]);

  useEffect(() => {
    if (
      availableCategories.length > 0 &&
      !availableCategories.some((c) => c.id === selectedCategory)
    ) {
      setSelectedCategory(availableCategories[0].id);
    }
  }, [availableCategories, selectedCategory]);

  const filteredDishes = useMemo(() => {
    return dishes.filter((dish) => {
      const matchesCategory =
        searchQuery.trim().length > 0 ? true : dish.category === selectedCategory;

      const matchesSearch =
        searchQuery.trim().length === 0 ||
        dish.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        dish.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (dish.longDescription &&
          dish.longDescription.toLowerCase().includes(searchQuery.toLowerCase()));

      return matchesCategory && matchesSearch;
    });
  }, [dishes, selectedCategory, searchQuery]);

  return (
    <div id="adama-explore-view" className="min-h-full pb-24 pt-3 px-4 max-w-md mx-auto md:max-w-6xl lg:max-w-7xl md:px-8 lg:px-10 md:pt-8 md:pb-14">
      <div className="mb-4 md:mb-6 md:flex md:items-center md:justify-between md:gap-4">
        <div className="relative flex-1 md:max-w-md lg:max-w-lg">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8a7e6d]" />
          <input
            id="input-menu-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search the menu..."
            className="w-full pl-11 pr-4 py-3 bg-[#171411] border border-[#2d271f] rounded-full text-sm text-[#f0eadf] placeholder-[#7d7160] focus:outline-none focus:border-[#d4af37]/70 transition-colors shadow-inner"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-[#9d8e78] hover:text-[#e5c365]"
            >
              Clear
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenFilters}
          aria-label="Open filters"
          className="hidden md:inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#171411] hover:bg-[#211d18] active:scale-95 border border-[#d4af37]/40 hover:border-[#e5be52] text-xs font-semibold text-[#f3da8e] shadow-md transition-all cursor-pointer shrink-0"
        >
          <SlidersHorizontal className="w-4 h-4 text-[#e5be52]" />
          <span>Dietary &amp; Filters</span>
          {activeFilterCount > 0 && (
            <span className="w-5 h-5 bg-[#e5be52] text-[#0e0d0b] rounded-full text-[10px] font-bold flex items-center justify-center">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {!hasScannedQr && (
        <div className="mb-4 md:mb-6 p-4 md:px-6 md:py-5 rounded-2xl bg-[#181410] border border-[#e5be52]/45 shadow-lg flex flex-col md:flex-row md:items-center md:justify-between gap-3 md:gap-6">
          <div className="flex items-start md:items-center gap-3">
            <div className="w-9 h-9 md:w-11 md:h-11 rounded-xl bg-[#292015] border border-[#e5be52]/50 flex items-center justify-center text-[#e5be52] shrink-0">
              <QrCode className="w-4 h-4 md:w-5 md:h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-xs md:text-sm font-bold text-[#f7eedc]">
                Explore Mode • Scan QR to View Prices &amp; Order
              </p>
              <p className="text-[11px] md:text-xs text-[#b0a08c] leading-relaxed">
                To order food (even with a Family Plan discount), please scan a valid QR code at your dining table or hotel room so we know where to serve you.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRequestScanQr}
            className="w-full md:w-auto md:px-6 py-2.5 md:py-3 rounded-xl bg-[#e5be52] hover:bg-[#f3cc5e] active:scale-[0.98] text-[#0e0d0b] text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all shrink-0 cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            <span>Scan Table / Room QR Code</span>
          </button>
        </div>
      )}

      <div className="mb-5 md:mb-7 overflow-x-auto no-scrollbar touch-pan-x -mx-4 px-4 md:mx-0 md:px-0 md:flex-wrap flex items-center gap-2.5">
        {availableCategories.map((category) => {
          const isActive = selectedCategory === category.id && !searchQuery;
          return (
            <button
              key={category.id}
              id={`cat-btn-${category.id}`}
              onClick={() => {
                setSelectedCategory(category.id as CategoryId);
                setSearchQuery('');
              }}
              className={`px-5 py-2 rounded-full text-xs font-medium tracking-wide whitespace-nowrap transition-all duration-200 cursor-pointer ${
                isActive
                  ? 'bg-[#e5be52] text-[#0e0d0b] font-semibold shadow-md ring-1 ring-[#f3da8e]/40 scale-105'
                  : 'bg-[#181512] text-[#b8a791] border border-[#312b23] hover:border-[#524637] hover:text-[#eae0d2]'
              }`}
            >
              {category.name}
            </button>
          );
        })}
      </div>

      {searchQuery && (
        <div className="mb-4 px-2 flex items-center justify-between text-xs text-[#a0907a]">
          <span>Found {filteredDishes.length} items for "{searchQuery}"</span>
          <button
            onClick={() => setSearchQuery('')}
            className="text-[#e5c365] hover:underline"
          >
            Show All
          </button>
        </div>
      )}

      <div className="space-y-5 md:space-y-0 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-6">
        {filteredDishes.length === 0 ? (
          <div className="py-16 md:col-span-full text-center text-[#8d7e6c] space-y-2">
            <p className="text-sm font-medium">No dishes match your selection.</p>
            <p className="text-xs text-[#706456]">Try adjusting your search or dietary filters.</p>
          </div>
        ) : (
          filteredDishes.map((dish) => (
            <div
              key={dish.id}
              id={`dish-card-${dish.id}`}
              onClick={() => onSelectDish(dish)}
              className="group cursor-pointer rounded-2xl bg-[#171411] border border-[#29241d] overflow-hidden hover:border-[#4d4233] transition-all duration-300 shadow-lg hover:shadow-2xl flex flex-col"
            >
              <div className="relative h-48 sm:h-52 md:h-56 w-full overflow-hidden bg-[#110f0d] shrink-0">
                <img
                  src={dish.image}
                  alt={dish.name}
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700 ease-out filter brightness-[0.92]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#171411] via-transparent to-black/30" />

                <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 z-10">
                  {dish.dietaryTags?.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded bg-black/60 backdrop-blur-md border border-white/10 text-[10px] font-semibold text-[#f0e4d0] tracking-wider"
                    >
                      {tag}
                    </span>
                  ))}
                  {dish.isPopular && (
                    <span className="px-2 py-0.5 rounded bg-[#996e1b]/80 backdrop-blur-md border border-[#f3d37a]/30 text-[10px] font-medium text-[#fff3cf] flex items-center gap-1">
                      <Sparkles className="w-2.5 h-2.5 text-[#ffeaa8]" />
                      Signature
                    </span>
                  )}
                  {typeof dish.prepTimeMins === 'number' && dish.prepTimeMins > 0 && (
                    <span className="px-2 py-0.5 rounded bg-black/60 backdrop-blur-md border border-white/10 text-[10px] font-medium text-[#e5d6be] flex items-center gap-1">
                      <Clock className="w-2.5 h-2.5 text-[#e5be52]" />
                      {dish.prepTimeMins}m
                    </span>
                  )}
                </div>
              </div>

              <div className="p-4 pt-3 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-serif-luxury text-xl sm:text-[22px] font-bold text-[#f7f2ea] group-hover:text-[#f8df95] transition-colors leading-tight">
                    {dish.name}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#a89984] mt-1.5 line-clamp-2 leading-relaxed font-sans">
                    {dish.description}
                  </p>
                </div>

                <div className="flex items-center justify-between mt-4 pt-1">
                  {hasScannedQr ? (
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-serif-luxury text-xl font-bold text-[#e5be52]">
                        {formatETB(dish.price)}
                      </span>
                      {dish.cutSizes && (
                        <span className="text-[10px] text-[#8e806e]">from</span>
                      )}
                    </div>
                  ) : (
                    <span className="text-[11px] font-medium text-[#b5a38c] px-2.5 py-1 rounded-full bg-[#1e1914] border border-[#32291f]">
                      Available • Scan QR for price
                    </span>
                  )}

                  <button
                    id={`btn-add-${dish.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectDish(dish);
                    }}
                    aria-label={hasScannedQr ? `Customize ${dish.name}` : `View ${dish.name}`}
                    className={`w-10 h-10 rounded-full flex items-center justify-center active:scale-90 transition-all shadow-md ${
                      hasScannedQr
                        ? 'bg-[#e5be52] text-[#0e0d0b] hover:bg-[#f3cc5e] group-hover:shadow-[0_0_12px_rgba(229,190,82,0.4)]'
                        : 'bg-[#221d17] text-[#e5be52] border border-[#3d3326] hover:border-[#e5be52]/60'
                    }`}
                  >
                    {hasScannedQr ? (
                      <Plus className="w-5 h-5 stroke-[2.5]" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="md:hidden fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-0 right-0 z-30 max-w-md mx-auto px-4 pointer-events-none flex justify-end">
        <button
          id="btn-open-filters"
          onClick={onOpenFilters}
          aria-label="Open filters"
          className="pointer-events-auto relative flex items-center gap-2 px-4 py-3 rounded-full bg-[#171411]/95 hover:bg-[#211d18] active:scale-95 backdrop-blur-md border border-[#d4af37]/40 hover:border-[#e5be52] text-xs font-semibold text-[#f3da8e] shadow-[0_8px_24px_rgba(0,0,0,0.65)] transition-all group"
        >
          <SlidersHorizontal className="w-4 h-4 text-[#e5be52] group-hover:scale-110 transition-transform" />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="w-5 h-5 bg-[#e5be52] text-[#0e0d0b] rounded-full text-[10px] font-bold flex items-center justify-center shadow-sm">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
