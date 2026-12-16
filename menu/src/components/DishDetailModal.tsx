import { useState, useEffect, useRef, useMemo } from 'react';
import { X, Minus, Plus, Hourglass, Wine, ChefHat, Check, QrCode, Clock, Layers } from 'lucide-react';
import { Dish, CartItem, DishOption } from '../types';
import { formatETB } from '../lib/currency';

interface DishDetailModalProps {
  dish: Dish | null;
  isOpen: boolean;
  onClose: () => void;
  onAddToCart: (item: CartItem) => void;
  hasScannedQr: boolean;
  onRequestScanQr: () => void;
}

export function DishDetailModal({
  dish,
  isOpen,
  onClose,
  onAddToCart,
  hasScannedQr,
  onRequestScanQr,
}: DishDetailModalProps) {
  const defaultCut = dish?.cutSizes ? dish.cutSizes[0] : undefined;
  const [selectedCut, setSelectedCut] = useState<DishOption | undefined>(defaultCut);
  const [selectedTemp, setSelectedTemp] = useState<string | undefined>(
    dish?.cookingTemps ? dish.cookingTemps[1] || dish.cookingTemps[0] : undefined
  );
  const [selectedExtraOptions, setSelectedExtraOptions] = useState<Record<string, string[]>>({});
  const [quantity, setQuantity] = useState(1);
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [justAdded, setJustAdded] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const extraCustomizationGroups = useMemo(() => {
    if (!dish?.apiCustomizations) return [];
    return dish.apiCustomizations.filter((g) => {
      const lower = g.groupName.toLowerCase();
      const isSize =
        lower.includes('size') ||
        lower.includes('portion') ||
        lower.includes('cut') ||
        lower.includes('glass') ||
        lower.includes('bottle');
      const isTemp =
        lower.includes('temp') ||
        lower.includes('preparation') ||
        lower.includes('cook') ||
        lower.includes('doneness');
      return !isSize && !isTemp && g.options.length > 0;
    });
  }, [dish]);

  useEffect(() => {
    if (dish) {
      setSelectedCut(dish.cutSizes ? dish.cutSizes[0] : undefined);
      setSelectedTemp(
        dish.cookingTemps ? dish.cookingTemps[1] || dish.cookingTemps[0] : undefined
      );
      const defaults: Record<string, string[]> = {};
      for (const g of dish.apiCustomizations || []) {
        const lower = g.groupName.toLowerCase();
        const isSize =
          lower.includes('size') ||
          lower.includes('portion') ||
          lower.includes('cut') ||
          lower.includes('glass') ||
          lower.includes('bottle');
        const isTemp =
          lower.includes('temp') ||
          lower.includes('preparation') ||
          lower.includes('cook') ||
          lower.includes('doneness');
        if (!isSize && !isTemp && g.options.length > 0 && g.isRequired) {
          defaults[g.groupId] = [g.options[0].id];
        }
      }
      setSelectedExtraOptions(defaults);
      setQuantity(1);
      setSpecialInstructions('');
      setJustAdded(false);
    }
  }, [dish?.id, isOpen]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  if (!isOpen || !dish) return null;

  const basePrice = dish.price;
  const extraCutPrice = selectedCut ? selectedCut.extraPrice : 0;
  const extraCustomPrice = extraCustomizationGroups.reduce((sum, group) => {
    const pickedIds = selectedExtraOptions[group.groupId] || [];
    const groupSum = group.options
      .filter((o) => pickedIds.includes(o.id))
      .reduce((acc, o) => acc + (Number(o.priceDelta) || 0), 0);
    return sum + groupSum;
  }, 0);
  const unitPrice = basePrice + extraCutPrice + extraCustomPrice;
  const totalPrice = unitPrice * quantity;

  const toggleExtraOption = (groupId: string, optionId: string, allowMultiple?: boolean) => {
    setSelectedExtraOptions((prev) => {
      const current = prev[groupId] || [];
      if (allowMultiple) {
        const next = current.includes(optionId)
          ? current.filter((id) => id !== optionId)
          : [...current, optionId];
        return { ...prev, [groupId]: next };
      }
      const next = current.includes(optionId) ? [] : [optionId];
      return { ...prev, [groupId]: next };
    });
  };

  const findOptionIds = (): string[] => {
    if (!dish.apiCustomizations) return [];
    const ids: string[] = [];
    for (const group of dish.apiCustomizations) {
      const lower = group.groupName.toLowerCase();
      if (
        selectedCut &&
        (lower.includes('size') ||
          lower.includes('portion') ||
          lower.includes('cut') ||
          lower.includes('glass') ||
          lower.includes('bottle'))
      ) {
        const match = group.options.find(
          (o) => o.label === selectedCut.name && Number(o.priceDelta) === selectedCut.extraPrice
        );
        if (match) ids.push(match.id);
      }
      if (
        selectedTemp &&
        (lower.includes('temp') ||
          lower.includes('preparation') ||
          lower.includes('cook') ||
          lower.includes('doneness'))
      ) {
        const match = group.options.find((o) => o.label === selectedTemp);
        if (match) ids.push(match.id);
      }
    }
    for (const group of extraCustomizationGroups) {
      const picked = selectedExtraOptions[group.groupId] || [];
      ids.push(...picked);
    }
    return ids;
  };

  const handleAdd = () => {
    if (justAdded) return;
    const cartItem: CartItem = {
      cartId: `${dish.id}-${Date.now()}`,
      dish,
      quantity,
      selectedCutSize: selectedCut,
      selectedTemp,
      specialInstructions: specialInstructions.trim() || undefined,
      unitPrice,
      selectedOptionIds: findOptionIds(),
    };
    setJustAdded(true);
    onAddToCart(cartItem);
    closeTimerRef.current = window.setTimeout(() => {
      setJustAdded(false);
      onClose();
    }, 360);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-6 bg-[#162436]/70 backdrop-blur-sm transition-opacity duration-300 overscroll-none touch-none">
      <div className="absolute inset-0" onClick={onClose} />

      <div
        id="modal-dish-detail"
        className="relative z-10 w-full max-w-md md:max-w-3xl lg:max-w-4xl bg-[#FFFFFF] border-t md:border border-[#162436]/20 rounded-t-3xl md:rounded-3xl overflow-hidden shadow-2xl max-h-[92dvh] md:max-h-[85dvh] flex flex-col animate-in slide-in-from-bottom md:zoom-in-95 duration-300 touch-auto"
      >
        <div className="relative z-20 shrink-0 pt-3 pb-2 px-5 flex items-center justify-between bg-white border-b border-[#162436]/15">
          <div className="w-8" aria-hidden="true" />
          <div className="w-12 h-1 bg-[#162436]/25 rounded-full md:hidden" />
          <button
            type="button"
            onClick={onClose}
            className="relative z-30 w-8 h-8 rounded-full bg-[#FFFFFF] text-[#162436] hover:text-[#0F172A] hover:border-[#162436]/45 flex items-center justify-center border border-[#162436]/20 shadow-xs transition-colors active:scale-95 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative z-10 overflow-y-auto md:overflow-hidden overscroll-y-contain touch-pan-y px-5 pt-3 pb-6 space-y-5 md:space-y-0 md:p-0 md:grid md:grid-cols-12 md:flex-1 md:min-h-0 flex-1">
          <div className="md:col-span-5 md:p-6 md:pr-0 md:flex md:flex-col md:justify-center">
            <div className="relative rounded-2xl overflow-hidden bg-[#162436] shadow-md border border-[#162436]/15 aspect-[16/11] md:aspect-[4/5] md:max-h-[420px]">
              <img
                src={dish.image}
                alt={dish.name}
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#162436]/50 via-transparent to-black/15" />

              {dish.dietaryTags && dish.dietaryTags.length > 0 && (
                <div className="absolute top-3 left-3 flex gap-1.5">
                  {dish.dietaryTags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-0.5 rounded-full bg-[#274060]/90 backdrop-blur-md text-[10px] font-semibold text-[#FFFFFF]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-5 md:col-span-7 md:overflow-y-auto md:p-6">

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="dish-detail-title"
                className="font-serif-luxury text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight leading-tight"
              >
                {dish.name}
              </h2>
              {typeof dish.prepTimeMins === 'number' && dish.prepTimeMins > 0 && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#162436]/10 border border-[#162436]/20 text-[11px] font-semibold text-[#162436]">
                  <Clock className="w-3 h-3 text-[#C26D1F]" />
                  <span>{dish.prepTimeMins} min prep</span>
                </span>
              )}
            </div>
            <p className="text-xs sm:text-[13px] text-[#475569] leading-relaxed font-sans">
              {dish.longDescription || dish.description}
            </p>
          </div>

          {dish.pairing && (
            <div className="p-3.5 rounded-xl bg-white border border-[#162436]/15 flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-[#162436]/10 flex items-center justify-center text-[#C26D1F] shrink-0">
                <Wine className="w-4 h-4" />
              </div>
              <div className="text-xs">
                <p className="text-[#475569] font-semibold text-[10px] uppercase tracking-wider">
                  Recommended Beverage Pairing
                </p>
                <p className="text-[#0F172A] font-semibold mt-0.5">{dish.pairing}</p>
              </div>
            </div>
          )}

          {dish.cutSizes && dish.cutSizes.length > 0 && (
            <div className="space-y-2.5 pt-1">
              <label className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#162436] uppercase">
                <Hourglass className="w-3.5 h-3.5 text-[#C26D1F]" />
                <span>Portion / Cut Option</span>
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {dish.cutSizes.map((cut) => {
                  const isSelected = selectedCut?.id === cut.id;
                  return (
                    <button
                      key={cut.id}
                      type="button"
                      onClick={() => setSelectedCut(cut)}
                      className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition-all text-center border cursor-pointer ${
                        isSelected
                          ? 'bg-[#162436] border-[#162436] text-[#FFFFFF] ring-2 ring-[#C26D1F]/50'
                          : 'bg-white border-[#162436]/15 text-[#162436] hover:border-[#162436]/45'
                      }`}
                    >
                      <span>{cut.name}</span>
                      {hasScannedQr && cut.extraPrice > 0 && (
                        <span className={`block text-[10px] mt-0.5 ${isSelected ? 'text-[#E89B4B]' : 'text-[#C26D1F]'}`}>
                          +{formatETB(cut.extraPrice)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {dish.cookingTemps && dish.cookingTemps.length > 0 && (
            <div className="space-y-2.5 pt-1">
              <label className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#162436] uppercase">
                <ChefHat className="w-3.5 h-3.5 text-[#162436]" />
                <span>Preparation / Preference</span>
              </label>

              <div className="grid grid-cols-2 gap-2">
                {dish.cookingTemps.map((temp) => {
                  const isSelected = selectedTemp === temp;
                  return (
                    <button
                      key={temp}
                      type="button"
                      onClick={() => setSelectedTemp(temp)}
                      className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition-all text-center border cursor-pointer ${
                        isSelected
                          ? 'bg-[#162436] border-[#162436] text-[#FFFFFF] ring-2 ring-[#C26D1F]/50'
                          : 'bg-white border-[#162436]/15 text-[#162436] hover:border-[#162436]/45'
                      }`}
                    >
                      {temp}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {extraCustomizationGroups.map((group) => {
            const picked = selectedExtraOptions[group.groupId] || [];
            return (
              <div key={group.groupId} className="space-y-2.5 pt-1">
                <label className="flex items-center justify-between text-xs font-semibold tracking-wider text-[#162436] uppercase">
                  <span className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#C26D1F]" />
                    <span>{group.groupName}</span>
                  </span>
                  <span className="text-[10px] font-medium text-[#475569]">
                    {group.allowMultiple ? 'Select multiple' : group.isRequired ? 'Required' : 'Optional'}
                  </span>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  {group.options.map((opt) => {
                    const isSelected = picked.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          toggleExtraOption(group.groupId, opt.id, group.allowMultiple)
                        }
                        className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition-all text-center border cursor-pointer ${
                          isSelected
                            ? 'bg-[#162436] border-[#162436] text-[#FFFFFF] ring-2 ring-[#C26D1F]/50'
                            : 'bg-white border-[#162436]/15 text-[#162436] hover:border-[#162436]/45'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {hasScannedQr && opt.priceDelta > 0 && (
                          <span className={`block text-[10px] mt-0.5 ${isSelected ? 'text-[#E89B4B]' : 'text-[#C26D1F]'}`}>
                            +{formatETB(opt.priceDelta)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {hasScannedQr && (
            <div className="space-y-1.5 pt-1">
              <label className="text-[11px] font-semibold tracking-wider text-[#162436] uppercase">
                Kitchen Notes &amp; Allergies (Optional)
              </label>
              <input
                type="text"
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                placeholder="e.g. mild spice, no onions..."
                className="w-full px-3.5 py-2.5 bg-[#F4F6F9] border border-[#DCE2EA] rounded-xl text-xs text-[#0F172A] placeholder-[#475569]/65 focus:outline-none focus:border-[#162436]"
              />
            </div>
          )}
          </div>
        </div>

        <div className="p-4 md:px-6 bg-white border-t border-[#DCE2EA] flex items-center gap-3">
          {hasScannedQr ? (
            <>
              <div className="flex items-center bg-[#F4F6F9] border border-[#DCE2EA] rounded-xl px-2 py-1 h-12">
                <button
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  className="w-8 h-full flex items-center justify-center text-[#162436] hover:text-[#0F172A] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-8 text-center text-sm font-bold text-[#0F172A] tabular-nums">
                  {quantity}
                </span>
                <button
                  onClick={() => setQuantity((q) => q + 1)}
                  className="w-8 h-full flex items-center justify-center text-[#162436] hover:text-[#0F172A] transition-colors cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                id="btn-confirm-add-cart"
                onClick={handleAdd}
                disabled={justAdded}
                className={`flex-1 h-12 rounded-xl font-bold text-sm transition-colors duration-200 flex items-center justify-center gap-2 font-sans tracking-wide cursor-pointer tabular-nums ${
                  justAdded
                    ? 'bg-[#274060] text-white'
                    : 'bg-[#C26D1F] hover:bg-[#162436] hover:text-white text-[#0F172A]'
                }`}
              >
                {justAdded ? (
                  <>
                    <Check className="w-4 h-4 stroke-[2.8]" />
                    <span>Added to Cart</span>
                  </>
                ) : (
                  <>
                    <span>Add to Cart</span>
                    <span className="opacity-40">|</span>
                    <span className="font-bold">{formatETB(totalPrice)}</span>
                  </>
                )}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestScanQr();
              }}
              className="w-full h-12 rounded-xl bg-[#C26D1F] hover:bg-[#162436] hover:text-white text-[#0F172A] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              <span>Scan Table / Room QR to View Price &amp; Order</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
