import { useState } from 'react';
import {
  Minus,
  Plus,
  ArrowRight,
  Utensils,
  Loader2,
  ShieldCheck,
  AlertCircle,
  Mail,
  QrCode,
  Tag,
  X,
  Sparkles,
} from 'lucide-react';
import { CartItem, FamilyPlan } from '../types';
import { computeCartBreakdown, formatETB } from '../lib/currency';

interface CartViewProps {
  cart: CartItem[];
  onUpdateQuantity: (cartId: string, newQuantity: number) => void;
  onRemoveItem: (cartId: string) => void;
  onClearCart: () => void;
  onSubmitOrder: (specialRequests: string, customerEmail?: string) => void | Promise<void>;
  onBackToMenu: () => void;
  tableNumber: string;
  hasScannedQr: boolean;
  onRequestScanQr: () => void;
  familyPlan: FamilyPlan | null;
  onApplyFamilyPlan: (code: string) => Promise<void>;
  onClearFamilyPlan: () => void;
  familyPlanError?: string | null;
  paymentError?: string | null;
}

export function CartView({
  cart,
  onUpdateQuantity,
  onRemoveItem: _onRemoveItem,
  onClearCart: _onClearCart,
  onSubmitOrder,
  onBackToMenu,
  tableNumber,
  hasScannedQr,
  onRequestScanQr,
  familyPlan,
  onApplyFamilyPlan,
  onClearFamilyPlan,
  familyPlanError,
  paymentError,
}: CartViewProps) {
  const [specialRequests, setSpecialRequests] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [familyCodeInput, setFamilyCodeInput] = useState('');
  const [isVerifyingPlan, setIsVerifyingPlan] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!hasScannedQr) {
    return (
      <div
        id="adama-cart-scan-required"
        className="min-h-full flex flex-col items-center justify-center px-6 text-center py-12 max-w-md mx-auto space-y-4"
      >
        <div className="w-16 h-16 rounded-full bg-[#1c1813] border border-[#e5be52]/40 flex items-center justify-center text-[#e5be52]">
          <QrCode className="w-7 h-7 stroke-[1.8]" />
        </div>
        <h2 className="font-serif-luxury text-2xl font-bold text-[#f5ebd6]">
          Scan Table or Room QR First
        </h2>
        <p className="text-xs text-[#a0907c] max-w-xs leading-relaxed">
          Please scan a valid hotel QR code at your dining table or room before placing an order—even with a Family Plan discount code, we need your QR location to serve your meal.
        </p>
        <button
          type="button"
          onClick={onRequestScanQr}
          className="mt-2 px-6 py-3 rounded-full bg-[#e5be52] text-[#0e0d0b] font-bold text-xs tracking-wider uppercase hover:bg-[#f3cc5e] transition-all shadow-md active:scale-95 flex items-center gap-2"
        >
          <QrCode className="w-4 h-4" />
          <span>Scan QR Code</span>
        </button>
      </div>
    );
  }

  const rawSubtotal = cart.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const discountPercent = familyPlan?.discountPercent || 0;
  const { subtotal, discountAmount, serviceCharge, vatAmount, total } = computeCartBreakdown(
    rawSubtotal,
    discountPercent
  );

  const handleApplyCode = async () => {
    if (!familyCodeInput.trim() || isVerifyingPlan) return;
    setIsVerifyingPlan(true);
    try {
      await onApplyFamilyPlan(familyCodeInput.trim());
      setFamilyCodeInput('');
    } finally {
      setIsVerifyingPlan(false);
    }
  };

  const handleSubmit = async () => {
    if (cart.length === 0 || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onSubmitOrder(specialRequests, customerEmail.trim() || undefined);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div
        id="adama-cart-empty-view"
        className="min-h-full flex flex-col items-center justify-center px-6 text-center py-12 max-w-md mx-auto"
      >
        <div className="w-16 h-16 rounded-full bg-[#1c1813] border border-[#362e22] flex items-center justify-center text-[#e5be52] mb-4">
          <Utensils className="w-7 h-7 stroke-[1.6]" />
        </div>
        <h2 className="font-serif-luxury text-2xl font-bold text-[#f5ebd6]">
          Your Tasting List is Empty
        </h2>
        <p className="text-xs text-[#a0907c] mt-2 max-w-xs leading-relaxed">
          Explore our seasonal menu to select your culinary courses, wines, and pairing experiences.
        </p>
        <button
          onClick={onBackToMenu}
          className="mt-6 px-6 py-3 rounded-full bg-[#e5be52] text-[#0e0d0b] font-semibold text-xs tracking-wider uppercase hover:bg-[#f3cc5e] transition-all shadow-md active:scale-95"
        >
          Explore Menu
        </button>
      </div>
    );
  }

  return (
    <div id="adama-cart-view" className="min-h-full pb-10 pt-2 px-4 max-w-md mx-auto md:max-w-5xl lg:max-w-6xl md:px-8 md:pt-8 md:pb-14 space-y-5 md:space-y-6">
      <div className="pt-2">
        <h2
          id="cart-title"
          className="font-serif-luxury text-3xl font-bold text-[#f7eedc] tracking-tight"
        >
          Order Review
        </h2>
        <p className="text-xs md:text-sm text-[#9e8f7c] mt-1 font-sans">
          Serving to <span className="text-[#e5be52] font-semibold">{tableNumber}</span>. Pay in ETB via Chapa to send to the kitchen.
        </p>
      </div>

      {paymentError && (
        <div className="p-3.5 rounded-2xl bg-red-950/50 border border-red-500/40 flex items-start gap-2.5 text-xs text-red-200">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{paymentError}</span>
        </div>
      )}

      <div className="space-y-5 md:space-y-0 md:grid md:grid-cols-12 md:gap-8 md:items-start">
      <div className="space-y-5 md:col-span-7">
      <div className="space-y-3">
        {cart.map((item) => (
          <div
            key={item.cartId}
            id={`cart-item-${item.cartId}`}
            className="p-3.5 rounded-2xl bg-[#161310] border border-[#2b251d] flex items-center gap-3.5 shadow-md"
          >
            <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-[#201b15] shrink-0 border border-[#382f24]">
              <img
                src={item.dish.image}
                alt={item.dish.name}
                className="w-full h-full object-cover object-center filter brightness-95"
              />
            </div>

            <div className="flex-1 min-w-0 pr-1">
              <h3 className="font-serif-luxury text-base sm:text-lg font-bold text-[#f3ebde] truncate leading-tight">
                {item.dish.name}
              </h3>

              <div className="text-[11px] text-[#9c8e7b] mt-0.5 space-y-0.5">
                {item.selectedCutSize && <p>{item.selectedCutSize.name}</p>}
                {item.selectedTemp && <p>{item.selectedTemp}</p>}
                {item.specialInstructions && (
                  <p className="italic text-[#baa890] truncate">
                    "{item.specialInstructions}"
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col items-end justify-between shrink-0 h-full py-0.5 gap-2">
              <span className="font-serif-luxury text-sm font-bold text-[#e5be52] whitespace-nowrap">
                {formatETB(item.unitPrice * item.quantity)}
              </span>

              <div className="flex items-center bg-[#201b16] border border-[#362e24] rounded-lg px-1.5 py-0.5">
                <button
                  onClick={() => onUpdateQuantity(item.cartId, item.quantity - 1)}
                  className="p-1 text-[#b8a791] hover:text-white transition-colors"
                  aria-label="Decrease"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="w-5 text-center text-xs font-semibold text-[#f0e7d8]">
                  {item.quantity}
                </span>
                <button
                  onClick={() => onUpdateQuantity(item.cartId, item.quantity + 1)}
                  className="p-1 text-[#b8a791] hover:text-white transition-colors"
                  aria-label="Increase"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Family Plan Unique Code Card */}
      <div className="p-4 rounded-2xl bg-[#161310] border border-[#2b251d] space-y-2.5">
        <label className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#d4af37] uppercase font-sans">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Family Plan Package Code (Optional)</span>
        </label>

        {familyPlan ? (
          <div className="p-3 rounded-xl bg-emerald-950/35 border border-emerald-500/40 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-emerald-300 truncate">
                {familyPlan.familyName} • {familyPlan.discountPercent}% Off
              </p>
              <p className="text-[11px] text-emerald-200/75 truncate">
                {familyPlan.packageName} ({familyPlan.stayDays}d) • {familyPlan.code}
              </p>
            </div>
            <button
              type="button"
              onClick={onClearFamilyPlan}
              className="p-1.5 rounded-lg bg-emerald-950/60 text-emerald-200 hover:text-white shrink-0"
              aria-label="Remove family plan"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 text-[#7d7160] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="input-family-plan-code"
                  type="text"
                  value={familyCodeInput}
                  onChange={(e) => setFamilyCodeInput(e.target.value.toUpperCase())}
                  placeholder="e.g. FAM-ADAMA-10"
                  className="w-full pl-9 pr-3 py-2.5 bg-[#110e0c] border border-[#2d261e] rounded-xl text-xs text-[#eae2d5] placeholder-[#6e6354] focus:outline-none focus:border-[#d4af37]/60 font-mono uppercase"
                />
              </div>
              <button
                type="button"
                id="btn-apply-family-plan"
                onClick={handleApplyCode}
                disabled={isVerifyingPlan || !familyCodeInput.trim()}
                className="px-4 py-2.5 rounded-xl bg-[#292015] border border-[#e5be52]/60 text-[#e5be52] text-xs font-semibold hover:bg-[#332a1a] disabled:opacity-40 transition-colors flex items-center gap-1"
              >
                {isVerifyingPlan ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Apply'}
              </button>
            </div>
            {familyPlanError && (
              <p className="text-[11px] text-red-400">{familyPlanError}</p>
            )}
          </>
        )}
      </div>

      <div className="p-4 rounded-2xl bg-[#161310] border border-[#2b251d] space-y-3">
        <div>
          <label
            htmlFor="input-receipt-email"
            className="block text-[11px] font-semibold tracking-wider text-[#d4af37] uppercase font-sans mb-1.5"
          >
            Receipt Email (Optional)
          </label>
          <div className="relative">
            <Mail className="w-3.5 h-3.5 text-[#7d7160] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="input-receipt-email"
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="guest@example.com"
              className="w-full pl-9 pr-3 py-2.5 bg-[#110e0c] border border-[#2d261e] rounded-xl text-xs text-[#eae2d5] placeholder-[#6e6354] focus:outline-none focus:border-[#d4af37]/60 font-sans"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="textarea-special-requests"
            className="block text-[11px] font-semibold tracking-wider text-[#d4af37] uppercase font-sans mb-1.5"
          >
            Special Requests
          </label>
          <textarea
            id="textarea-special-requests"
            rows={2}
            value={specialRequests}
            onChange={(e) => setSpecialRequests(e.target.value)}
            placeholder="Dietary requirements or preferences..."
            className="w-full p-3 bg-[#110e0c] border border-[#2d261e] rounded-xl text-xs text-[#eae2d5] placeholder-[#6e6354] focus:outline-none focus:border-[#d4af37]/60 resize-none font-sans"
          />
        </div>
      </div>
      </div>

      <div className="p-5 md:p-6 rounded-2xl bg-[#161310] border border-[#2b251d] space-y-4 shadow-xl md:col-span-5 md:sticky md:top-6">
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between text-[#a0907c]">
            <span>Subtotal</span>
            <span className="font-medium text-[#d9cebe]">{formatETB(subtotal)}</span>
          </div>
          {discountAmount > 0 && (
            <div className="flex items-center justify-between text-emerald-400">
              <span>Family Plan ({discountPercent}% • {familyPlan?.code})</span>
              <span className="font-medium">-{formatETB(discountAmount)}</span>
            </div>
          )}
          <div className="flex items-center justify-between text-[#a0907c]">
            <span>Service Charge (12.5%)</span>
            <span className="font-medium text-[#d9cebe]">{formatETB(serviceCharge)}</span>
          </div>
          <div className="flex items-center justify-between text-[#a0907c]">
            <span>VAT (15%)</span>
            <span className="font-medium text-[#d9cebe]">{formatETB(vatAmount)}</span>
          </div>
        </div>

        <div className="pt-2 border-t border-[#29231b] flex items-baseline justify-between">
          <span className="font-serif-luxury text-2xl font-bold text-[#f5ebd6]">
            Total (ETB)
          </span>
          <span className="font-serif-luxury text-2xl sm:text-3xl font-bold text-[#e5be52]">
            {formatETB(total)}
          </span>
        </div>

        <button
          id="btn-submit-order"
          onClick={handleSubmit}
          disabled={isSubmitting}
          className="w-full py-4 rounded-xl bg-[#e5be52] hover:bg-[#f3cc5e] active:scale-[0.98] text-[#0e0d0b] font-serif-luxury font-bold text-lg sm:text-xl tracking-wide transition-all duration-200 flex items-center justify-center gap-2 shadow-lg shadow-[#e5be52]/20 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Redirecting to Chapa...</span>
            </>
          ) : (
            <>
              <span>Pay Now • {formatETB(total)}</span>
              <ArrowRight className="w-5 h-5 stroke-[2.5]" />
            </>
          )}
        </button>

        <div className="flex items-center justify-center gap-1.5 text-[10px] tracking-wider text-[#9e8f7a] uppercase font-medium pt-1 text-center">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>Secured by Chapa (ETB) • Sent to kitchen after verification</span>
        </div>
      </div>
      </div>
    </div>
  );
}
