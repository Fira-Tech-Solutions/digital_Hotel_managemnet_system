import { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2,
  Loader2,
  XCircle,
  RefreshCw,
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
        <div className="w-16 h-16 rounded-full bg-[#162436] border-2 border-[#C26D1F] flex items-center justify-center text-[#E89B4B] shadow-md">
          <Loader2 className="w-8 h-8 animate-spin" />
        </div>
        <h2 className="font-serif-luxury text-2xl font-bold text-[#0F172A]">
          Verifying Chapa Payment
        </h2>
        <p className="text-xs text-[#475569] max-w-xs leading-relaxed">
          Confirming your ETB transaction with Chapa before dispatching your order to Dembel View Kitchen/Bar...
        </p>
        <p className="text-[11px] font-mono text-[#162436] bg-white px-3 py-1.5 rounded-lg border border-[#162436]/15">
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
        className="min-h-full pb-12 pt-4 px-4 max-w-md md:max-w-xl mx-auto md:pt-10 space-y-5"
      >
        <div className="p-6 rounded-2xl bg-[#162436] text-[#FFFFFF] border border-[#C26D1F]/40 text-center space-y-3 shadow-lg">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#274060]/35 border border-emerald-400/50 flex items-center justify-center text-emerald-300">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#E89B4B]">
              Payment Verified (ETB)
            </p>
            <h2 className="font-serif-luxury text-3xl font-bold text-white mt-1 tabular-nums">
              {formatETB(statusData.amount)}
            </h2>
            <p className="text-xs text-white/80 mt-1">
              Your order has been verified and sent directly to the kitchen.
            </p>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#162436]/15 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-[#162436]/15 pb-3">
            <div className="flex items-center gap-2 text-[#162436]">
              <Receipt className="w-4 h-4 text-[#C26D1F]" />
              <span className="text-[11px] font-bold uppercase tracking-wider">
                Official ETB Receipt
              </span>
            </div>
            {order?.table?.number && (
              <span className="text-xs font-semibold text-[#0F172A]">
                {order.table.number}
              </span>
            )}
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#475569]">Transaction Ref</span>
              <span className="font-mono text-[11px] text-[#0F172A] truncate max-w-[200px]">
                {statusData.txRef}
              </span>
            </div>
            {statusData.chapaReference && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#475569]">Chapa Reference</span>
                <span className="font-mono text-[11px] text-[#0F172A]">
                  {statusData.chapaReference}
                </span>
              </div>
            )}
            {statusData.paymentMethod && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#475569]">Payment Method</span>
                <span className="text-[#0F172A] uppercase font-medium">
                  {statusData.paymentMethod}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#475569]">Verified At</span>
              <span className="text-[#0F172A]">
                {statusData.verifiedAt
                  ? new Date(statusData.verifiedAt).toLocaleString()
                  : new Date().toLocaleString()}
              </span>
            </div>
          </div>

          {order?.items && order.items.length > 0 && (
            <div className="pt-3 border-t border-[#162436]/15 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#162436]">
                Items Ordered
              </p>
              {order.items.map((it) => (
                <div key={it.id} className="flex items-center justify-between text-xs gap-2">
                  <span className="text-[#0F172A] truncate">
                    {it.quantity}x {it.nameSnapshot}
                  </span>
                  <span className="text-[#162436] font-semibold whitespace-nowrap">
                    {formatETB(Number(it.priceSnapshot) * it.quantity)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {order && (
            <div className="pt-3 border-t border-[#162436]/15 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-[#475569]">
                <span>Subtotal</span>
                <span>{formatETB(order.subtotal)}</span>
              </div>
              {Number(order.discountAmount || 0) > 0 && (
                <div className="flex items-center justify-between text-[#274060] font-semibold">
                  <span>Family Plan ({order.familyPlanCode || 'Discount'})</span>
                  <span>-{formatETB(order.discountAmount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-[#475569]">
                <span>Service Charge (12.5%)</span>
                <span>{formatETB(order.serviceCharge)}</span>
              </div>
              <div className="flex items-center justify-between text-[#475569]">
                <span>VAT (15%)</span>
                <span>{formatETB(order.vatAmount)}</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#162436]/15 text-sm font-bold text-[#162436]">
                <span>Total Paid (ETB)</span>
                <span>{formatETB(order.total)}</span>
              </div>
            </div>
          )}
        </div>

        <button
          id="btn-track-verified-order"
          onClick={onTrackOrder}
          className="w-full py-4 rounded-xl bg-[#C26D1F] hover:bg-[#162436] hover:text-white text-[#0F172A] font-serif-luxury font-bold text-lg tracking-wide transition-colors flex items-center justify-center gap-2 shadow-md cursor-pointer"
        >
          <ChefHat className="w-5 h-5" />
          <span>Track Live Kitchen Order</span>
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-full flex flex-col items-center justify-center px-6 text-center py-12 max-w-md mx-auto space-y-5">
      <div className="w-16 h-16 rounded-full bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
        {isFailed ? <XCircle className="w-8 h-8" /> : <Loader2 className="w-8 h-8 animate-spin" />}
      </div>

      <div className="space-y-2">
        <h2 className="font-serif-luxury text-2xl font-bold text-[#0F172A]">
          {isFailed ? 'Payment Not Completed' : 'Payment Still Pending'}
        </h2>
        <p className="text-xs text-[#475569] max-w-xs mx-auto leading-relaxed">
          {error ||
            'Your order has not been sent to the kitchen because Chapa payment verification is not complete yet.'}
        </p>
        <p className="text-[11px] font-mono text-[#162436]">Ref: {txRef}</p>
      </div>

      <div className="w-full space-y-2.5 pt-2">
        <button
          onClick={handleManualRefresh}
          disabled={isPolling}
          className="w-full py-3 rounded-xl bg-white hover:bg-[#FFFFFF] border border-[#162436]/20 text-xs font-semibold text-[#162436] flex items-center justify-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 text-[#C26D1F] ${isPolling ? 'animate-spin' : ''}`} />
          <span>Verify Payment Status Again</span>
        </button>

        {statusData?.orderId && (
          <button
            onClick={handleRetry}
            disabled={isRetrying}
            className="w-full py-3.5 rounded-xl bg-[#C26D1F] hover:bg-[#162436] hover:text-white text-[#0F172A] text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {isRetrying ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>Retry Chapa Payment ({formatETB(statusData.amount)})</span>
          </button>
        )}

        <button
          onClick={onBackToCart}
          className="w-full py-3 rounded-xl bg-transparent text-[#475569] hover:text-[#0F172A] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Cart</span>
        </button>
      </div>
    </div>
  );
}
