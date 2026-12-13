import { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2,
  Loader2,
  XCircle,
  RefreshCw,
  ArrowRight,
  Receipt,
  ChefHat,
  ArrowLeft,
} from 'lucide-react';
import { getPaymentStatus, PaymentStatusResult } from '../lib/api';
import { formatETB } from '../lib/currency';

interface PaymentCallbackViewProps {
  txRef: string;
  onPaymentVerified: (result: PaymentStatusResult) => void;
  onTrackOrder: () => void;
  onBackToCart: () => void;
  onRetryPayment: (orderId: string) => void | Promise<void>;
}

export function PaymentCallbackView({
  txRef,
  onPaymentVerified,
  onTrackOrder,
  onBackToCart,
  onRetryPayment,
}: PaymentCallbackViewProps) {
  const [statusData, setStatusData] = useState<PaymentStatusResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPolling, setIsPolling] = useState(true);
  const [isRetrying, setIsRetrying] = useState(false);

  const checkStatus = useCallback(async () => {
    try {
      const res = await getPaymentStatus(txRef);
      if (res.success && res.data) {
        setStatusData(res.data);
        setError(null);
        if (res.data.status === 'PAID') {
          setIsPolling(false);
          onPaymentVerified(res.data);
          return true;
        }
        if (res.data.status === 'FAILED') {
          setIsPolling(false);
          return true;
        }
      }
    } catch (err: any) {
      setError(err.message || 'Unable to verify payment status');
      setIsPolling(false);
      return true;
    }
    return false;
  }, [txRef, onPaymentVerified]);

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    let attempts = 0;

    async function poll() {
      if (!active) return;
      const done = await checkStatus();
      attempts++;
      if (!done && active && attempts < 20) {
        timer = window.setTimeout(poll, 2000);
      } else if (!done && active) {
        setIsPolling(false);
      }
    }

    poll();

    return () => {
      active = false;
      if (timer) window.clearTimeout(timer);
    };
  }, [checkStatus]);

  const handleManualRefresh = async () => {
    setIsPolling(true);
    setError(null);
    await checkStatus();
    setIsPolling(false);
  };

  const handleRetry = async () => {
    if (!statusData?.orderId || isRetrying) return;
    setIsRetrying(true);
    try {
      await onRetryPayment(statusData.orderId);
    } finally {
      setIsRetrying(false);
    }
  };

  if (!statusData && isPolling) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center px-6 text-center py-12 max-w-md mx-auto space-y-4">
        <div className="w-16 h-16 rounded-full bg-[#1c1813] border border-[#e5be52]/40 flex items-center justify-center text-[#e5be52] shadow-[0_0_25px_rgba(229,190,82,0.18)]">
          <Loader2 className="w-8 h-8 animate-spin" />
        </div>
        <h2 className="font-serif-luxury text-2xl font-bold text-[#f7eedc]">
          Verifying Chapa Payment
        </h2>
        <p className="text-xs text-[#a69784] max-w-xs leading-relaxed">
          Confirming your ETB transaction with Chapa before dispatching your order to the kitchen...
        </p>
        <p className="text-[11px] font-mono text-[#8c7e6b] bg-[#161310] px-3 py-1.5 rounded-lg border border-[#2b251d]">
          {txRef}
        </p>
      </div>
    );
  }

  const isPaid = statusData?.status === 'PAID';
  const isFailed = statusData?.status === 'FAILED' || !!error;
  const order = statusData?.order;

  if (isPaid && statusData) {
    return (
      <div
        id="adama-payment-receipt-view"
        className="min-h-full pb-10 pt-4 px-4 max-w-md md:max-w-xl mx-auto md:pt-10 space-y-5"
      >
        <div className="p-6 rounded-2xl bg-[#161310] border border-emerald-500/35 text-center space-y-3 shadow-xl">
          <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/15 border border-emerald-400/50 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-400">
              Payment Verified • ETB
            </p>
            <h2 className="font-serif-luxury text-3xl font-bold text-[#f7eedc] mt-1">
              {formatETB(statusData.amount)}
            </h2>
            <p className="text-xs text-[#a69784] mt-1">
              Your order has been verified and sent directly to the kitchen.
            </p>
          </div>
        </div>

        {/* Receipt Details */}
        <div className="p-5 rounded-2xl bg-[#161310] border border-[#2b251d] space-y-4 shadow-lg">
          <div className="flex items-center justify-between border-b border-[#241e17] pb-3">
            <div className="flex items-center gap-2 text-[#e5be52]">
              <Receipt className="w-4 h-4" />
              <span className="text-[11px] font-bold uppercase tracking-wider">
                Official ETB Receipt
              </span>
            </div>
            {order?.table?.number && (
              <span className="text-xs font-semibold text-[#d9cebe]">
                Table {order.table.number}
              </span>
            )}
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#8e806d]">Transaction Ref</span>
              <span className="font-mono text-[11px] text-[#e8dcc8] truncate max-w-[200px]">
                {statusData.txRef}
              </span>
            </div>
            {statusData.chapaReference && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#8e806d]">Chapa Reference</span>
                <span className="font-mono text-[11px] text-[#e8dcc8]">
                  {statusData.chapaReference}
                </span>
              </div>
            )}
            {statusData.paymentMethod && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#8e806d]">Payment Method</span>
                <span className="text-[#e8dcc8] uppercase">
                  {statusData.paymentMethod}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#8e806d]">Verified At</span>
              <span className="text-[#e8dcc8]">
                {statusData.verifiedAt
                  ? new Date(statusData.verifiedAt).toLocaleString()
                  : new Date().toLocaleString()}
              </span>
            </div>
          </div>

          {/* Itemized list */}
          {order?.items && order.items.length > 0 && (
            <div className="pt-3 border-t border-[#241e17] space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#d4af37]">
                Items Ordered
              </p>
              {order.items.map((it) => (
                <div key={it.id} className="flex items-center justify-between text-xs gap-2">
                  <span className="text-[#eae0d0] truncate">
                    {it.quantity}x {it.nameSnapshot}
                  </span>
                  <span className="text-[#c9bba6] whitespace-nowrap">
                    {formatETB(Number(it.priceSnapshot) * it.quantity)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Ethiopian Tax Breakdown */}
          {order && (
            <div className="pt-3 border-t border-[#241e17] space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-[#a0907c]">
                <span>Subtotal</span>
                <span>{formatETB(order.subtotal)}</span>
              </div>
              {Number(order.discountAmount || 0) > 0 && (
                <div className="flex items-center justify-between text-emerald-400">
                  <span>Family Plan ({order.familyPlanCode || 'Discount'})</span>
                  <span>-{formatETB(order.discountAmount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-[#a0907c]">
                <span>Service Charge (12.5%)</span>
                <span>{formatETB(order.serviceCharge)}</span>
              </div>
              <div className="flex items-center justify-between text-[#a0907c]">
                <span>VAT (15%)</span>
                <span>{formatETB(order.vatAmount)}</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#241e17] text-sm font-bold text-[#e5be52]">
                <span>Total Paid (ETB)</span>
                <span>{formatETB(order.total)}</span>
              </div>
            </div>
          )}
        </div>

        <button
          id="btn-track-verified-order"
          onClick={onTrackOrder}
          className="w-full py-4 rounded-xl bg-[#e5be52] hover:bg-[#f3cc5e] active:scale-[0.98] text-[#0e0d0b] font-serif-luxury font-bold text-lg tracking-wide transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#e5be52]/20"
        >
          <ChefHat className="w-5 h-5" />
          <span>Track Live Kitchen Order</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-full flex flex-col items-center justify-center px-6 text-center py-12 max-w-md mx-auto space-y-5">
      <div className="w-16 h-16 rounded-full bg-red-950/60 border border-red-500/40 flex items-center justify-center text-red-400">
        {isFailed ? <XCircle className="w-8 h-8" /> : <Loader2 className="w-8 h-8 animate-spin" />}
      </div>

      <div className="space-y-2">
        <h2 className="font-serif-luxury text-2xl font-bold text-[#f7eedc]">
          {isFailed ? 'Payment Not Completed' : 'Payment Still Pending'}
        </h2>
        <p className="text-xs text-[#a69784] max-w-xs mx-auto leading-relaxed">
          {error ||
            'Your order has not been sent to the kitchen because Chapa payment verification is not complete yet.'}
        </p>
        <p className="text-[11px] font-mono text-[#8c7e6b]">Ref: {txRef}</p>
      </div>

      <div className="w-full space-y-2.5 pt-2">
        <button
          onClick={handleManualRefresh}
          disabled={isPolling}
          className="w-full py-3 rounded-xl bg-[#1c1813] hover:bg-[#262019] border border-[#3a3125] text-xs font-semibold text-[#f3da8e] flex items-center justify-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${isPolling ? 'animate-spin' : ''}`} />
          <span>Verify Payment Status Again</span>
        </button>

        {statusData?.orderId && (
          <button
            onClick={handleRetry}
            disabled={isRetrying}
            className="w-full py-3.5 rounded-xl bg-[#e5be52] hover:bg-[#f3cc5e] text-[#0e0d0b] text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2"
          >
            {isRetrying ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>Retry Chapa Payment ({formatETB(statusData.amount)})</span>
          </button>
        )}

        <button
          onClick={onBackToCart}
          className="w-full py-3 rounded-xl bg-transparent text-[#a0907c] hover:text-white text-xs font-medium flex items-center justify-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Cart</span>
        </button>
      </div>
    </div>
  );
}
