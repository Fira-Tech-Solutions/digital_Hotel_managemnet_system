import { useState } from 'react';
import {
  Minus,
  Plus,
  Utensils,
  Loader2,
  ShieldCheck,
  AlertCircle,
  Mail,
  QrCode,
  Tag,
  X,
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
        <div className="w-16 h-16 rounded-full bg-[#F4F6F9] border border-[#DCE2EA] flex items-center justify-center text-[#162436]">
          <QrCode className="w-7 h-7 stroke-[1.8]" />
        </div>
        <h2 className="font-serif-luxury text-2xl font-bold text-[#162436]">
          Scan Table or Room QR First
        </h2>
        <p className="text-xs text-[#475569] max-w-xs leading-relaxed">
          Please scan a valid Melka Adama Hotel QR code at your dining table or room before placing an order—even with a Family Plan discount code, we need your QR location to serve you.
        </p>
        <button
          type="button"
          onClick={onRequestScanQr}
          className="mt-2 px-6 py-3 rounded-xl bg-[#C26D1F] text-white font-bold text-xs tracking-wider uppercase hover:bg-[#162436] hover:text-white transition-colors shadow-sm flex items-center gap-2 cursor-pointer"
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
        <div className="w-16 h-16 rounded-full bg-[#162436]/10 border border-[#162436]/20 flex items-center justify-center text-[#162436] mb-4">
          <Utensils className="w-7 h-7 stroke-[1.6]" />
        </div>
        <h2 className="font-serif-luxury text-2xl font-bold text-[#162436]">
          Your Order List is Empty
        </h2>
        <p className="text-xs text-[#475569] mt-2 max-w-xs leading-relaxed">
          Explore Melka Adama&apos;s Restaurant, Bar &amp; Lounge menu to select your dishes and beverages.
        </p>
        <button
          onClick={onBackToMenu}
          className="mt-6 px-6 py-3 rounded-full bg-[#162436] text-[#FFFFFF] font-semibold text-xs tracking-wider uppercase hover:bg-[#274060] transition-all shadow-md active:scale-95 cursor-pointer"
        >
          Explore Menu
        </button>
      </div>
    );
  }

  return (
    <div
      id="adama-cart-view"
      className="min-h-full pb-12 pt-3 px-4 max-w-md mx-auto md:max-w-5xl lg:max-w-6xl md:px-8 md:pt-8 md:pb-14 space-y-5 md:space-y-6"
    >
      <div className="pt-2">
        <h2
          id="cart-title"
          className="font-serif-luxury text-3xl font-bold text-[#162436] tracking-tight"
        >
          Order Review
        </h2>
        <p className="text-xs md:text-sm text-[#475569] mt-1 font-sans">
          Serving to <span className="text-[#162436] font-bold">{tableNumber}</span>. Pay securely in ETB via Chapa to dispatch to the Kitchen/Bar.
        </p>
      </div>

      {paymentError && (
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{paymentError}</span>
        </div>
      )}

      <div className="space-y-5 md:space-y-0 md:grid md:grid-cols-12 md:gap-8 md:items-start">
        <div className="space-y-5 md:col-span-7">
          {/* Items List */}
          <div className="space-y-3">
            {cart.map((item) => (
              <div
                key={item.cartId}
                id={`cart-item-${item.cartId}`}
                className="p-3.5 rounded-2xl bg-white border border-[#162436]/15 flex items-center gap-3.5 shadow-xs"
              >
                <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-[#FFFFFF] shrink-0 border border-[#162436]/15">
                  <img
                    src={item.dish.image}
                    alt={item.dish.name}
                    className="w-full h-full object-cover object-center"
                  />
                </div>

                <div className="flex-1 min-w-0 pr-1">
                  <h3 className="font-serif-luxury text-base sm:text-lg font-bold text-[#162436] truncate leading-tight">
                    {item.dish.name}
                  </h3>

                  <div className="text-[11px] text-[#475569] mt-0.5 space-y-0.5">
                    {item.selectedCutSize && <p>{item.selectedCutSize.name}</p>}
                    {item.selectedTemp && <p>{item.selectedTemp}</p>}
                    {item.specialInstructions && (
                      <p className="italic text-[#162436] truncate">
                        &ldquo;{item.specialInstructions}&rdquo;
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-end justify-between shrink-0 h-full py-0.5 gap-2">
                  <span className="font-serif-luxury text-sm font-bold text-[#162436] whitespace-nowrap">
                    {formatETB(item.unitPrice * item.quantity)}
                  </span>

                  <div className="flex items-center bg-[#FFFFFF] border border-[#162436]/20 rounded-lg px-1.5 py-0.5">
                    <button
                      onClick={() => onUpdateQuantity(item.cartId, item.quantity - 1)}
                      className="p-1 text-[#162436] hover:text-[#162436] transition-colors cursor-pointer"
                      aria-label="Decrease"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-5 text-center text-xs font-bold text-[#162436]">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => onUpdateQuantity(item.cartId, item.quantity + 1)}
                      className="p-1 text-[#162436] hover:text-[#162436] transition-colors cursor-pointer"
                      aria-label="Increase"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Upgraded Family Plan Discount Banner */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#162436] text-white border border-[#162436] space-y-3">
            <label className="flex items-center justify-between text-[11px] font-bold tracking-wider text-[#E89B4B] uppercase font-sans">
              <span className="flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5" />
                <span>Family Plan Stay Discount</span>
              </span>
              <span className="text-[10px] font-medium text-white/75 normal-case">
                Optional repeat-visit code
              </span>
            </label>

            {familyPlan ? (
              <div className="p-3 rounded-xl bg-[#274060]/35 border border-[#E89B4B]/50 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#E89B4B] truncate tabular-nums">
                    {familyPlan.familyName} | {familyPlan.discountPercent}% Off Applied
                  </p>
                  <p className="text-[11px] text-white/85 truncate tabular-nums">
                    {familyPlan.packageName} ({familyPlan.stayDays}d) | {familyPlan.code}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClearFamilyPlan}
                  className="p-1.5 rounded-lg bg-[#162436] text-white hover:bg-white hover:text-[#162436] transition-colors shrink-0 cursor-pointer"
                  aria-label="Remove family plan"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-[#E89B4B] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="input-family-plan-code"
                      type="text"
                      value={familyCodeInput}
                      onChange={(e) => setFamilyCodeInput(e.target.value.toUpperCase())}
                      placeholder="e.g. FAM-ADAMA-10"
                      className="w-full pl-9 pr-3 py-2.5 bg-white/10 border border-white/20 rounded-xl text-xs text-[#FFFFFF] placeholder-[#FFFFFF]/50 focus:outline-none focus:border-white font-mono uppercase"
                    />
                  </div>
                  <button
                    type="button"
                    id="btn-apply-family-plan"
                    onClick={handleApplyCode}
                    disabled={isVerifyingPlan || !familyCodeInput.trim()}
                    className="px-4 py-2.5 rounded-xl bg-[#C26D1F] text-white text-xs font-bold hover:bg-white hover:text-[#162436] disabled:opacity-40 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    {isVerifyingPlan ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Apply'}
                  </button>
                </div>
                {familyPlanError && (
                  <p className="text-[11px] text-amber-200">{familyPlanError}</p>
                )}
              </>
            )}
          </div>

          {/* Receipt Email & Notes */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#162436]/15 space-y-3 shadow-xs">
            <div>
              <label
                htmlFor="input-receipt-email"
                className="block text-[11px] font-semibold tracking-wider text-[#162436] uppercase font-sans mb-1.5"
              >
                Receipt Email (Optional)
              </label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="input-receipt-email"
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="guest@example.com"
                  className="w-full pl-9 pr-3 py-2.5 bg-[#FFFFFF] border border-[#162436]/20 rounded-xl text-xs text-[#162436] placeholder-[#475569]/60 focus:outline-none focus:border-[#162436] font-sans"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="textarea-special-requests"
                className="block text-[11px] font-semibold tracking-wider text-[#162436] uppercase font-sans mb-1.5"
              >
                Special Requests
              </label>
              <textarea
                id="textarea-special-requests"
                rows={2}
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
                placeholder="Dietary requirements or serving notes..."
                className="w-full p-3 bg-[#FFFFFF] border border-[#162436]/20 rounded-xl text-xs text-[#162436] placeholder-[#475569]/60 focus:outline-none focus:border-[#162436] resize-none font-sans"
              />
            </div>
          </div>
        </div>

        {/* Sticky ETB Checkout Card */}
        <div className="p-5 md:p-6 rounded-2xl bg-white border border-[#162436]/20 space-y-4 shadow-md md:col-span-5 md:sticky md:top-6">
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between text-[#475569]">
              <span>Subtotal</span>
              <span className="font-semibold text-[#162436]">{formatETB(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex items-center justify-between text-[#274060] font-semibold tabular-nums">
                <span>Family Plan ({discountPercent}% | {familyPlan?.code})</span>
                <span>-{formatETB(discountAmount)}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-[#475569] tabular-nums">
              <span>Service Charge (12.5%)</span>
              <span className="font-semibold text-[#162436]">{formatETB(serviceCharge)}</span>
            </div>
            <div className="flex items-center justify-between text-[#475569] tabular-nums">
              <span>VAT (15%)</span>
              <span className="font-semibold text-[#162436]">{formatETB(vatAmount)}</span>
            </div>
          </div>

          <div className="pt-3 border-t border-[#DCE2EA] flex items-baseline justify-between">
            <span className="font-serif-luxury text-2xl font-bold text-[#162436]">
              Total (ETB)
            </span>
            <span className="font-serif-luxury text-2xl sm:text-3xl font-bold text-[#162436] tabular-nums">
              {formatETB(total)}
            </span>
          </div>

          <button
            id="btn-submit-order"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="w-full py-4 rounded-xl bg-[#C26D1F] hover:bg-[#162436] hover:text-white text-white font-serif-luxury font-bold text-lg sm:text-xl tracking-wide transition-colors duration-200 flex items-center justify-center gap-2 shadow-md disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer tabular-nums"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Redirecting to Chapa...</span>
              </>
            ) : (
              <span>Pay Now | {formatETB(total)}</span>
            )}
          </button>

          <div className="flex items-center justify-center gap-1.5 text-[10px] tracking-wider text-[#475569] uppercase font-semibold pt-1 text-center">
            <ShieldCheck className="w-3.5 h-3.5 text-[#274060] shrink-0" />
            <span>Secured by Chapa (ETB) | Dispatched on verification</span>
          </div>
        </div>
      </div>
    </div>
  );
}
