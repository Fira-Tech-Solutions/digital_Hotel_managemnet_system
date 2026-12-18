import { useState, useMemo, useEffect } from 'react';
import { Search, SlidersHorizontal, Plus, QrCode, Eye, Clock } from 'lucide-react';
import { Dish, CategoryId } from '../types';
import { formatETB } from '../lib/currency';

const CATEGORY_LABELS: Record<string, string> = {
  starters: 'Starters',
  mains: 'Mains',
  wine: 'Wine & Tej',
  desserts: 'Desserts',
  cocktails: 'Drinks & Lounge',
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
        if (!seen.has(c.id) && catSet.has(c.id)) {
          seen.add(c.id);
          list.push({ id: c.id, name: c.name });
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
    <div
      id="adama-explore-view"
      className="min-h-full pb-24 pt-4 px-4 max-w-md mx-auto md:max-w-6xl lg:max-w-7xl md:px-8 lg:px-10 md:pt-8 md:pb-14"
    >
      {/* Search + Desktop Filters */}
      <div className="mb-4 md:mb-6 md:flex md:items-center md:justify-between md:gap-4">
        <div className="relative flex-1 md:max-w-md lg:max-w-lg">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#475569]" />
          <input
            id="input-menu-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search dishes, drinks, Ethiopian classics..."
            className="w-full pl-10 pr-14 py-2.5 bg-[#F4F6F9] border border-[#DCE2EA] rounded-xl text-sm text-[#162436] placeholder-[#475569]/70 focus:outline-none focus:border-[#162436] transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#162436] hover:text-[#274060] cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenFilters}
          aria-label="Open filters"
          className="hidden md:inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-[#F4F6F9] border border-[#DCE2EA] hover:border-[#162436]/45 text-xs font-semibold text-[#162436] transition-colors cursor-pointer shrink-0"
        >
          <SlidersHorizontal className="w-4 h-4 text-[#162436]" />
          <span>Dietary &amp; Filters</span>
          {activeFilterCount > 0 && (
            <span className="w-5 h-5 bg-[#162436] text-white rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* QR Scan Banner */}
      {!hasScannedQr && (
        <div className="mb-5 md:mb-6 p-4 md:px-6 md:py-5 rounded-2xl bg-[#162436] text-white border border-[#162436] flex flex-col md:flex-row md:items-center md:justify-between gap-3 md:gap-6">
          <div className="flex items-start md:items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#162436] flex items-center justify-center text-[#E89B4B] shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs md:text-sm font-semibold text-[#E89B4B]">
                Browse Mode | Scan Table or Room QR to Order
              </p>
              <p className="text-[11px] md:text-xs text-white/80 leading-relaxed">
                Scan the QR code at your dining table, bar lounge, or guest room to unlock ETB ordering, Family Plan discounts, and kitchen dispatch.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRequestScanQr}
            className="w-full md:w-auto md:px-5 py-2.5 rounded-xl bg-[#C26D1F] hover:bg-white hover:text-[#162436] text-white text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            <span>Scan Table / Room QR</span>
          </button>
        </div>
      )}

      {/* Category Tabs */}
      <div className="mb-5 md:mb-7 overflow-x-auto no-scrollbar touch-pan-x -mx-4 px-4 md:mx-0 md:px-0 md:flex-wrap flex items-center gap-2">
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
              className={`px-4 py-2 rounded-xl text-xs font-semibold tracking-wide whitespace-nowrap transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#162436] text-white border border-[#162436]'
                  : 'bg-[#F4F6F9] text-[#162436] border border-[#DCE2EA] hover:border-[#162436]/45 hover:bg-white'
              }`}
            >
              {category.name}
            </button>
          );
        })}
      </div>

      {searchQuery && (
        <div className="mb-4 px-1 flex items-center justify-between text-xs text-[#475569]">
          <span className="tabular-nums">
            Found {filteredDishes.length} items for &ldquo;{searchQuery}&rdquo;
          </span>
          <button
            onClick={() => setSearchQuery('')}
            className="text-[#162436] font-semibold hover:text-[#274060] cursor-pointer"
          >
            Show All
          </button>
        </div>
      )}

      {/* Dish Grid — crisp architectural cards matching portifolio */}
      <div className="space-y-4 md:space-y-0 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-6">
        {filteredDishes.length === 0 ? (
          <div className="py-16 md:col-span-full text-center text-[#475569] space-y-2">
            <p className="text-sm font-semibold text-[#162436]">No dishes match your selection.</p>
            <p className="text-xs">Try adjusting your search or dietary filters.</p>
          </div>
        ) : (
          filteredDishes.map((dish) => (
            <div
              key={dish.id}
              id={`dish-card-${dish.id}`}
              onClick={() => onSelectDish(dish)}
              className="group cursor-pointer rounded-2xl bg-white border border-[#DCE2EA] overflow-hidden hover:border-[#162436]/50 transition-colors flex flex-col"
            >
              <div className="relative h-48 sm:h-52 md:h-56 w-full overflow-hidden bg-[#162436] shrink-0">
                <img
                  src={dish.image}
                  alt={dish.name}
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#162436]/50 via-transparent to-transparent" />

                <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 z-10">
                  {dish.dietaryTags?.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-0.5 rounded-md bg-[#162436]/90 text-[10px] font-semibold text-white"
                    >
                      {tag}
                    </span>
                  ))}
                  {dish.isPopular && (
                    <span className="px-2.5 py-0.5 rounded-md bg-[#C26D1F] text-[10px] font-bold text-white">
                      Signature
                    </span>
                  )}
                  {typeof dish.prepTimeMins === 'number' && dish.prepTimeMins > 0 && (
                    <span className="px-2.5 py-0.5 rounded-md bg-[#162436]/85 text-[10px] font-medium text-white flex items-center gap-1 tabular-nums">
                      <Clock className="w-2.5 h-2.5 text-[#E89B4B]" />
                      {dish.prepTimeMins}m
                    </span>
                  )}
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-serif-luxury text-xl font-semibold text-[#162436] leading-snug">
                    {dish.name}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#475569] mt-1.5 line-clamp-2 leading-relaxed font-sans">
                    {dish.description}
                  </p>
                </div>

                <div className="flex items-center justify-between mt-4 pt-3.5 border-t border-[#DCE2EA]">
                  {hasScannedQr ? (
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-serif-luxury text-xl font-bold text-[#162436] tabular-nums">
                        {formatETB(dish.price)}
                      </span>
                      {dish.cutSizes && (
                        <span className="text-[10px] text-[#475569]">from</span>
                      )}
                    </div>
                  ) : (
                    <span className="text-[11px] font-medium text-[#475569] px-2.5 py-1 rounded-md bg-[#F4F6F9] border border-[#DCE2EA]">
                      Scan QR to Order
                    </span>
                  )}

                  <button
                    id={`btn-add-${dish.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectDish(dish);
                    }}
                    aria-label={hasScannedQr ? `Customize ${dish.name}` : `View ${dish.name}`}
                    className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                      hasScannedQr
                        ? 'bg-[#162436] text-white hover:bg-[#274060]'
                        : 'bg-[#F4F6F9] text-[#162436] border border-[#DCE2EA] hover:bg-[#162436] hover:text-white'
                    }`}
                  >
                    {hasScannedQr ? (
                      <Plus className="w-4 h-4 stroke-[2.2]" />
                    ) : (
                      <Eye className="w-4 h-4 stroke-[2]" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
