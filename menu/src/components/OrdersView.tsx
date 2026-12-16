import { Clock, Check, UtensilsCrossed, RefreshCw, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { Order, OrderStatusStep } from '../types';
import { formatETB } from '../lib/currency';

interface OrdersViewProps {
  order: Order | null;
  onOrderMore: () => void;
  onAdvanceStatus?: () => void;
}

export function OrdersView({
  order,
  onOrderMore,
  onAdvanceStatus,
}: OrdersViewProps) {
  if (!order) {
    return (
      <div
        id="adama-no-orders-view"
        className="min-h-full flex flex-col items-center justify-center px-6 text-center py-12 max-w-md mx-auto"
      >
        <div className="w-16 h-16 rounded-full bg-[#3D4F24]/10 border border-[#3D4F24]/20 flex items-center justify-center text-[#3D4F24] mb-4">
          <Clock className="w-7 h-7 stroke-[1.6]" />
        </div>
        <h2 className="font-serif-luxury text-2xl font-bold text-[#1F2912]">
          No Active Orders
        </h2>
        <p className="text-xs text-[#5A634A] mt-2 max-w-xs leading-relaxed">
          You haven&apos;t placed a dining or room-service order yet. Explore our menu to begin.
        </p>
        <button
          onClick={onOrderMore}
          className="mt-6 px-6 py-3 rounded-full bg-[#3D4F24] text-[#FFFFFF] font-semibold text-xs tracking-wider uppercase hover:bg-[#5D7430] transition-all shadow-md active:scale-95 cursor-pointer"
        >
          Explore Menu
        </button>
      </div>
    );
  }

  const getStatusHeadline = (status: OrderStatusStep) => {
    switch (status) {
      case 'received':
        return {
          title: 'Order Received',
          desc: 'Your ticket has arrived at Melka Adama Kitchen & Bar.',
        };
      case 'accepted':
        return {
          title: 'Accepted in Kitchen/Bar',
          desc: 'Our culinary & bar team has confirmed your ticket.',
        };
      case 'preparing':
        return {
          title: 'Preparing in Kitchen/Bar',
          desc: 'Your dishes and beverages are being freshly prepared.',
        };
      case 'ready':
        return {
          title: 'Ready / Out for Service',
          desc: 'Our dining waiter is delivering your order right now.',
        };
      case 'served':
        return {
          title: 'Delivered & Served',
          desc: 'Enjoy your meal! Let us know if you need anything else.',
        };
      default:
        return {
          title: 'Preparing in Kitchen/Bar',
          desc: 'Our team is preparing your order.',
        };
    }
  };

  const headline = getStatusHeadline(order.status);

  return (
    <div
      id="adama-orders-view"
      className="min-h-full pb-12 pt-4 px-4 max-w-md mx-auto md:max-w-5xl md:px-8 md:pt-8 md:pb-14 space-y-6 md:space-y-8"
    >
      {/* Top Status Icon & Heading */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center text-center pt-2 space-y-3"
      >
        <div className="w-14 h-14 rounded-full bg-[#3D4F24] border-2 border-[#E59A1C] flex items-center justify-center text-[#F6CE55] shadow-md">
          <Clock className="w-6 h-6 stroke-[1.8]" />
        </div>

        <div className="space-y-1.5 px-4">
          <h2
            id="order-status-heading"
            className="font-serif-luxury text-3xl md:text-4xl font-bold text-[#1F2912] tracking-tight leading-tight"
          >
            {headline.title}
          </h2>
          <p className="text-xs sm:text-[13px] text-[#5A634A] font-sans max-w-xs md:max-w-md mx-auto leading-relaxed">
            {headline.desc}
          </p>
        </div>

        <div className="pt-1">
          <div className="px-5 py-2 rounded-full bg-white border border-[#E2E5DE] text-xs font-semibold text-[#3D4F24] tracking-wide shadow-xs flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#E59A1C]" />
            <span>Estimated time: {order.estimatedMinutes}</span>
          </div>
        </div>
      </motion.div>

      <div className="space-y-6 md:space-y-0 md:grid md:grid-cols-12 md:gap-8 md:items-start">
        {/* Interactive Live Socket.IO Timeline */}
        <div className="p-5 md:col-span-6 md:p-6 rounded-2xl bg-white border border-[#E2E5DE] shadow-sm">
          <div className="relative pl-6 space-y-7 before:absolute before:left-3 before:top-3 before:bottom-3 before:w-[2px] before:bg-gradient-to-b before:from-[#E59A1C] before:via-[#5D7430] before:to-[#3D4F24]/20">
            {order.timeline.map((step) => {
              const isCompleted = step.completed;
              const isActive = step.active;
              const isPending = !isCompleted && !isActive;

              return (
                <div
                  key={step.step}
                  className={`relative flex items-start gap-4 transition-all duration-300 ${
                    isPending ? 'opacity-45' : 'opacity-100'
                  }`}
                >
                  <div
                    className={`absolute -left-[27px] top-0 w-6 h-6 rounded-full flex items-center justify-center transition-all ${
                      isCompleted
                        ? 'bg-[#5D7430] text-white shadow-sm'
                        : isActive
                        ? 'bg-white border-2 border-[#E59A1C] text-[#E59A1C]'
                        : 'bg-[#F4F5F2] border border-[#3D4F24]/25 text-transparent'
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    ) : isActive ? (
                      <span className="w-2 h-2 rounded-full bg-[#E59A1C]" />
                    ) : null}
                  </div>

                  <div className="flex-1 pt-0.5">
                    <div className="flex items-baseline justify-between">
                      <h4
                        className={`font-serif-luxury text-lg font-bold leading-tight ${
                          isCompleted || isActive ? 'text-[#1F2912]' : 'text-[#5A634A]'
                        }`}
                      >
                        {step.title}
                      </h4>
                      {step.time && (
                        <span className="text-[11px] text-[#5A634A] font-mono font-medium">
                          {step.time}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-xs mt-0.5 font-sans leading-relaxed ${
                        isActive
                          ? 'text-[#C27B0E] font-semibold'
                          : isCompleted
                          ? 'text-[#5D7430]'
                          : 'text-[#5A634A]'
                      }`}
                    >
                      {step.subtitle}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {onAdvanceStatus && (
          <div className="flex justify-center md:hidden -mt-2">
            <button
              onClick={onAdvanceStatus}
              className="text-[11px] px-3.5 py-1.5 rounded-full bg-white hover:bg-[#FFFFFF] text-[#3D4F24] border border-[#3D4F24]/20 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3 text-[#E59A1C]" />
              <span>Simulate Kitchen Next Stage</span>
            </button>
          </div>
        )}

        {/* Current Order Summary Card */}
        <div
          id="current-order-summary-card"
          className="p-5 md:p-6 rounded-2xl bg-white border border-[#3D4F24]/15 space-y-4 shadow-sm md:col-span-6 md:sticky md:top-6"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-bold tracking-wider text-[#3D4F24] uppercase font-sans">
              Current Order Summary
            </h3>
            {order.paymentStatus === 'COMPLETED' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-emerald-700">
                <ShieldCheck className="w-3 h-3" />
                Paid ({formatETB(order.total)})
              </span>
            )}
          </div>

          <div className="space-y-3 divide-y divide-[#3D4F24]/10">
            {order.items.map((item, idx) => (
              <div
                key={item.cartId || idx}
                className={`flex items-center justify-between gap-3 ${
                  idx > 0 ? 'pt-3' : ''
                }`}
              >
                <div className="flex-1 min-w-0">
                  <h4 className="font-serif-luxury text-base font-bold text-[#1F2912] truncate">
                    {item.dish.name}
                  </h4>
                  <p className="text-[11px] text-[#5A634A] font-sans truncate">
                    {item.selectedCutSize?.name ||
                      item.selectedTemp ||
                      item.dish.tagline ||
                      item.dish.description}
                  </p>
                </div>
                <span className="font-serif-luxury text-sm font-bold text-[#3D4F24] px-2.5 py-0.5 bg-[#FFFFFF] rounded-lg border border-[#3D4F24]/15">
                  ×{item.quantity}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[#3D4F24]/15 space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-[#5A634A]">
              <span>Subtotal</span>
              <span>{formatETB(order.subtotal)}</span>
            </div>
            {(order.discountAmount ?? 0) > 0 && (
              <div className="flex items-center justify-between text-[#5D7430] font-semibold">
                <span>Family Plan ({order.familyPlanCode || 'Applied'})</span>
                <span>-{formatETB(order.discountAmount)}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-[#5A634A]">
              <span>Service Charge (12.5%)</span>
              <span>{formatETB(order.serviceCharge)}</span>
            </div>
            <div className="flex items-center justify-between text-[#5A634A]">
              <span>VAT (15%)</span>
              <span>{formatETB(order.vatAmount ?? 0)}</span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[#3D4F24]/15 font-bold text-[#1F2912] text-sm">
              <span>Total Paid (ETB)</span>
              <span className="text-[#3D4F24]">{formatETB(order.total)}</span>
            </div>
          </div>

          <div className="pt-2">
            <button
              id="btn-order-more"
              onClick={onOrderMore}
              className="w-full py-3 rounded-xl bg-[#3D4F24] hover:bg-[#5D7430] text-white text-xs font-semibold tracking-widest uppercase transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <UtensilsCrossed className="w-3.5 h-3.5 text-[#F6CE55]" />
              <span>Order More</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
