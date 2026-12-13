import { useState, useEffect, useRef, useMemo } from 'react';
import { X, Minus, Plus, Hourglass, Wine, Sparkles, Check, QrCode, Clock, Layers } from 'lucide-react';
import { motion } from 'motion/react';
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
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-6 bg-black/80 backdrop-blur-sm transition-opacity duration-300 overscroll-none touch-none">
      <div className="absolute inset-0" onClick={onClose} />

      <div
        id="modal-dish-detail"
        className="relative z-10 w-full max-w-md md:max-w-3xl lg:max-w-4xl bg-[#13110e] border-t md:border border-[#31291f] rounded-t-3xl md:rounded-3xl overflow-hidden shadow-2xl max-h-[92dvh] md:max-h-[85dvh] flex flex-col animate-in slide-in-from-bottom md:zoom-in-95 duration-300 touch-auto"
      >
        <div className="relative z-20 shrink-0 pt-3 pb-2 px-5 flex items-center justify-between bg-[#13110e] border-b border-[#241f18]/70">
          <div className="w-8" aria-hidden="true" />
          <div className="w-12 h-1 bg-[#3a3227] rounded-full md:hidden" />
          <button
            type="button"
            onClick={onClose}
            className="relative z-30 w-8 h-8 rounded-full bg-[#201c16] text-[#d6c6b0] hover:text-white hover:border-[#e5be52]/60 flex items-center justify-center border border-[#3a3227] shadow-md transition-colors active:scale-95 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative z-10 overflow-y-auto md:overflow-hidden overscroll-y-contain touch-pan-y px-5 pt-3 pb-6 space-y-5 md:space-y-0 md:p-0 md:grid md:grid-cols-12 md:flex-1 md:min-h-0 flex-1">
          <div className="md:col-span-5 md:p-6 md:pr-0 md:flex md:flex-col md:justify-center">
            <div className="relative rounded-2xl overflow-hidden bg-[#1a1714] shadow-md border border-[#2b251d] aspect-[16/11] md:aspect-[4/5] md:max-h-[420px]">
              <img
                src={dish.image}
                alt={dish.name}
                className="w-full h-full object-cover object-center filter brightness-95"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#13110e]/60 via-transparent to-black/20" />

              {dish.dietaryTags && dish.dietaryTags.length > 0 && (
                <div className="absolute top-3 left-3 flex gap-1.5">
                  {dish.dietaryTags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded bg-black/70 backdrop-blur-md border border-white/10 text-[10px] font-semibold text-[#f5ebd9]"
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
                className="font-serif-luxury text-2xl sm:text-3xl font-bold text-[#f5ebd6] tracking-tight leading-tight"
              >
                {dish.name}
              </h2>
              {typeof dish.prepTimeMins === 'number' && dish.prepTimeMins > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1b1712] border border-[#332b21] text-[11px] font-medium text-[#e5be52]">
                  <Clock className="w-3 h-3" />
                  <span>{dish.prepTimeMins} min prep</span>
                </span>
              )}
            </div>
            <p className="text-xs sm:text-[13px] text-[#baa892] leading-relaxed font-sans">
              {dish.longDescription || dish.description}
            </p>
          </div>

          {dish.pairing && (
            <div className="p-3 rounded-xl bg-[#1b1712] border border-[#332b21] flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-[#2a2217] flex items-center justify-center text-[#e5be52] shrink-0">
                <Wine className="w-4 h-4" />
              </div>
              <div className="text-xs">
                <p className="text-[#8e7e6b] font-medium text-[11px] uppercase tracking-wider">
                  Sommelier Pairing Suggestion
                </p>
                <p className="text-[#e8dac7] font-medium mt-0.5">{dish.pairing}</p>
              </div>
            </div>
          )}

          {dish.cutSizes && dish.cutSizes.length > 0 && (
            <div className="space-y-2.5 pt-1">
              <label className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#9f8f7a] uppercase">
                <Hourglass className="w-3.5 h-3.5 text-[#e5c365]" />
                <span>Cut Size</span>
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {dish.cutSizes.map((cut) => {
                  const isSelected = selectedCut?.id === cut.id;
                  return (
                    <button
                      key={cut.id}
                      type="button"
                      onClick={() => setSelectedCut(cut)}
                      className={`py-2.5 px-3 rounded-xl text-xs font-medium transition-all text-center border ${
                        isSelected
                          ? 'bg-[#292218] border-[#e5be52] text-[#f7e096] ring-1 ring-[#e5be52]/50'
                          : 'bg-[#181511] border-[#2c261e] text-[#b0a08c] hover:border-[#473c2f]'
                      }`}
                    >
                      <span>{cut.name}</span>
                      {hasScannedQr && cut.extraPrice > 0 && (
                        <span className="block text-[10px] text-[#d4af37] mt-0.5">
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
              <label className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#9f8f7a] uppercase">
                <Sparkles className="w-3.5 h-3.5 text-[#e5c365]" />
                <span>Preparation / Temperature</span>
              </label>

              <div className="grid grid-cols-2 gap-2">
                {dish.cookingTemps.map((temp) => {
                  const isSelected = selectedTemp === temp;
                  return (
                    <button
                      key={temp}
                      type="button"
                      onClick={() => setSelectedTemp(temp)}
                      className={`py-2 px-3 rounded-xl text-xs font-medium transition-all text-center border ${
                        isSelected
                          ? 'bg-[#292218] border-[#e5be52] text-[#f7e096] ring-1 ring-[#e5be52]/50'
                          : 'bg-[#181511] border-[#2c261e] text-[#b0a08c] hover:border-[#473c2f]'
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
                <label className="flex items-center justify-between text-xs font-semibold tracking-wider text-[#9f8f7a] uppercase">
                  <span className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#e5c365]" />
                    <span>{group.groupName}</span>
                  </span>
                  <span className="text-[10px] font-normal text-[#80705e]">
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
                        className={`py-2 px-3 rounded-xl text-xs font-medium transition-all text-center border ${
                          isSelected
                            ? 'bg-[#292218] border-[#e5be52] text-[#f7e096] ring-1 ring-[#e5be52]/50'
                            : 'bg-[#181511] border-[#2c261e] text-[#b0a08c] hover:border-[#473c2f]'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {hasScannedQr && opt.priceDelta > 0 && (
                          <span className="block text-[10px] text-[#d4af37] mt-0.5">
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
              <label className="text-[11px] font-medium tracking-wider text-[#8a7a67] uppercase">
                Chef Notes & Allergies (Optional)
              </label>
              <input
                type="text"
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                placeholder="e.g. sauce on the side, no chives..."
                className="w-full px-3.5 py-2.5 bg-[#171411] border border-[#2d261e] rounded-xl text-xs text-[#eae2d5] placeholder-[#6e6354] focus:outline-none focus:border-[#d4af37]/60"
              />
            </div>
          )}
          </div>
        </div>

        <div className="p-4 md:px-6 bg-[#100e0c] border-t border-[#262018] flex items-center gap-3">
          {hasScannedQr ? (
            <>
              <div className="flex items-center bg-[#1b1713] border border-[#31291f] rounded-xl px-2 py-1 h-12">
                <button
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  className="w-8 h-full flex items-center justify-center text-[#b8a791] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-8 text-center text-sm font-semibold text-[#f0e7d8]">
                  {quantity}
                </span>
                <button
                  onClick={() => setQuantity((q) => q + 1)}
                  className="w-8 h-full flex items-center justify-center text-[#b8a791] hover:text-white transition-colors"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <motion.button
                id="btn-confirm-add-cart"
                onClick={handleAdd}
                disabled={justAdded}
                animate={justAdded ? { scale: [1, 1.03, 1] } : { scale: 1 }}
                transition={{ duration: 0.28 }}
                className={`flex-1 h-12 rounded-xl font-semibold text-sm transition-all duration-200 flex items-center justify-center gap-2 shadow-lg font-sans tracking-wide ${
                  justAdded
                    ? 'bg-emerald-500 text-[#09120d] shadow-emerald-500/25'
                    : 'bg-[#e5be52] hover:bg-[#f3cc5e] active:scale-[0.98] text-[#0e0d0b] shadow-[#e5be52]/20'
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
              </motion.button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestScanQr();
              }}
              className="w-full h-12 rounded-xl bg-[#e5be52] hover:bg-[#f3cc5e] active:scale-[0.98] text-[#0e0d0b] font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-[#e5be52]/20"
            >
              <QrCode className="w-4 h-4" />
              <span>Scan Table / Room QR to View Price & Order</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
