import React, { useState } from 'react';
import { X, Receipt, CreditCard, AlertCircle, Loader2, CheckCircle } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { FrontDeskBooking } from './CheckInModal';

interface CheckOutModalProps {
  booking: FrontDeskBooking;
  onClose: () => void;
  onSuccess: () => void;
}

function fmtMoney(amount: number | undefined, currency: string = 'ETB') {
  const num = Number(amount || 0);
  if (currency === 'USD') {
    return `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`;
  }
  return `ETB ${num.toLocaleString('en-US', { minimumFractionDigits: num % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
}

export const CheckOutModal: React.FC<CheckOutModalProps> = ({ booking, onClose, onSuccess }) => {
  const currency = booking.currency || 'ETB';
  const defaultGateway =
    booking.paymentGatewayMethod || (currency === 'USD' ? 'INTERNATIONAL_CARD' : 'CHAPA');

  const [paymentGatewayMethod, setPaymentGatewayMethod] = useState(defaultGateway);
  const [paymentGatewayRef, setPaymentGatewayRef] = useState(booking.paymentGatewayRef || '');
  const [fsNumber, setFsNumber] = useState(booking.fsNumber || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fsNumber.trim() || fsNumber.trim().length < 3) {
      setError('Ethiopian Fiscal Receipt / Cash Register FS Number is required at checkout.');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest(`/api/admin/bookings/${booking.id}/checkout`, {
        method: 'POST',
        body: {
          paymentGatewayMethod,
          paymentGatewayRef: paymentGatewayRef.trim() || undefined,
          fsNumber: fsNumber.trim(),
          markPaid: true,
        },
      });
      onSuccess();
    } catch (err: any) {
      setError(err?.message || 'Checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-[#3D4F24]/20 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#3D4F24]/15 bg-[#F4F5F2]">
          <div className="flex items-center gap-2.5">
            <Receipt className="w-5 h-5 text-blue-700" />
            <div>
              <h2 className="text-sm font-bold text-[#1F2912]">Fiscal Checkout &amp; Settlement</h2>
              <p className="text-[11px] text-[#5A634A]">
                Room {booking.room?.number || '—'} | {booking.guest.firstName} {booking.guest.lastName}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-[#5A634A] hover:text-[#1F2912] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleCheckout} className="p-6 space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Fiscal Breakdown */}
          <div className="p-4 rounded-xl bg-[#F4F5F2] border border-[#3D4F24]/15 space-y-2">
            <div className="flex justify-between text-[#5A634A]">
              <span>Base Room Rate</span>
              <span className="font-mono text-[#1F2912]">{fmtMoney(booking.baseRoomRate, currency)}</span>
            </div>
            <div className="flex justify-between text-[#5A634A]">
              <span>Service Charge (10%)</span>
              <span className="font-mono text-[#1F2912]">{fmtMoney(booking.serviceCharge, currency)}</span>
            </div>
            <div className="flex justify-between text-[#5A634A]">
              <span>VAT (15% on Room + Service)</span>
              <span className="font-mono text-[#1F2912]">{fmtMoney(booking.vatAmount, currency)}</span>
            </div>
            {(booking.withholdingTaxAmount || 0) > 0 && (
              <div className="flex justify-between text-[#C27B0E]">
                <span>Corporate Withholding (2%)</span>
                <span className="font-mono">-{fmtMoney(booking.withholdingTaxAmount, currency)}</span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-[#3D4F24]/15 text-sm font-bold text-[#1F2912]">
              <span>Net Payable ({currency})</span>
              <span className="font-mono text-[#C27B0E]">
                {fmtMoney(booking.netPayableAmount || booking.totalPayable || booking.totalPrice, currency)}
              </span>
            </div>
            {booking.isCorporate && (
              <p className="text-[11px] text-[#5A634A] pt-1">
                Corporate B2B: {booking.companyName} (TIN: {booking.companyTin})
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[#5A634A] mb-1">Settlement Channel</label>
              <select
                value={paymentGatewayMethod}
                onChange={(e) => setPaymentGatewayMethod(e.target.value)}
                className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded-lg px-3 py-2 text-[#1F2912]"
              >
                {currency === 'USD' ? (
                  <>
                    <option value="INTERNATIONAL_CARD">International Card (USD)</option>
                    <option value="CHAPA_USD">Chapa USD</option>
                    <option value="WIRE_TRANSFER">FX Wire Transfer</option>
                  </>
                ) : (
                  <>
                    <option value="CHAPA">Chapa (ETB)</option>
                    <option value="TELEBIRR">Telebirr</option>
                    <option value="CBE_BIRR">CBE Birr</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CASH">Cash (ETB)</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#5A634A] mb-1">Gateway / Bank Reference</label>
              <input
                type="text"
                value={paymentGatewayRef}
                onChange={(e) => setPaymentGatewayRef(e.target.value)}
                placeholder="Chapa / Bank Ref"
                className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded-lg px-3 py-2 text-[#1F2912] font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-[#3D4F24] font-semibold mb-1">
              Fiscal Cash Register Receipt Number (FS #) *
            </label>
            <input
              required
              type="text"
              value={fsNumber}
              onChange={(e) => setFsNumber(e.target.value)}
              placeholder="e.g. FS-00048291"
              className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded-lg px-3 py-2 text-[#1F2912] font-mono"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#3D4F24]/15">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[#F4F5F2] hover:bg-[#3D4F24]/10 text-[#3D4F24] font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-blue-500 hover:bg-blue-400 text-white font-bold cursor-pointer disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
              <span>Issue Fiscal Checkout</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
