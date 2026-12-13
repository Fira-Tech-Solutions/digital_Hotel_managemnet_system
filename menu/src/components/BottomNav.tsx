import { UtensilsCrossed, ShoppingBag, QrCode, BellRing } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export type TabType = 'landing' | 'explore' | 'cart' | 'orders' | 'concierge';

interface BottomNavProps {
  activeTab: TabType;
  onSelectTab: (tab: TabType) => void;
  cartCount: number;
  cartPulseKey?: number;
  hasActiveOrder?: boolean;
}

export function BottomNav({
  activeTab,
  onSelectTab,
  cartCount,
  cartPulseKey = 0,
  hasActiveOrder = true,
}: BottomNavProps) {
  const hasUnsentCart = cartCount > 0 && activeTab !== 'cart';

  const tabs = [
    {
      id: 'explore' as TabType,
      label: 'Explore',
      icon: UtensilsCrossed,
    },
    {
      id: 'cart' as TabType,
      label: 'Cart',
      icon: ShoppingBag,
      badge: cartCount > 0 ? cartCount : undefined,
    },
    {
      id: 'orders' as TabType,
      label: 'Orders',
      icon: QrCode,
      hasDot: hasActiveOrder,
    },
    {
      id: 'concierge' as TabType,
      label: 'Concierge',
      icon: BellRing,
    },
  ];

  return (
    <nav
      id="adama-bottom-navigation"
      aria-label="Main Navigation"
      className="md:hidden shrink-0 relative z-40 w-full bg-[#0e0d0b]/98 backdrop-blur-lg border-t border-[#231e17] px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] select-none"
    >
      <div className="flex items-center justify-around">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const isUnsentCartTab = tab.id === 'cart' && hasUnsentCart;

          return (
            <button
              key={tab.id}
              id={`nav-tab-${tab.id}`}
              onClick={() => onSelectTab(tab.id)}
              className={`flex flex-col items-center justify-center py-1 px-3 min-w-[68px] rounded-xl transition-all duration-200 group relative ${
                isActive
                  ? 'text-[#e5c365]'
                  : isUnsentCartTab
                    ? 'text-[#f3da8e]'
                    : 'text-[#847867] hover:text-[#c4b39b]'
              }`}
            >
              {/* Floating attention pill on Cart when unsent items exist */}
              <AnimatePresence>
                {isUnsentCartTab && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.9 }}
                    animate={{
                      opacity: 1,
                      y: [0, -3, 0],
                      scale: 1,
                    }}
                    exit={{ opacity: 0, y: 4, scale: 0.9 }}
                    transition={{
                      opacity: { duration: 0.2 },
                      scale: { duration: 0.2 },
                      y: { duration: 1.6, repeat: Infinity, ease: 'easeInOut' },
                    }}
                    className="absolute -top-8 left-1/2 -translate-x-1/2 pointer-events-none whitespace-nowrap"
                  >
                    <div className="px-2 py-0.5 rounded-full bg-[#1a1510]/95 border border-[#e5be52]/70 shadow-[0_4px_12px_rgba(229,190,82,0.28)] flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                      <span className="text-[9px] font-bold uppercase tracking-wider text-[#f7e096]">
                        Send Order
                      </span>
                    </div>
                    <div className="w-1.5 h-1.5 bg-[#1a1510] border-r border-b border-[#e5be52]/70 rotate-45 mx-auto -mt-1" />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Highlight background pill for active tab or subtle glow for unsent cart */}
              {isActive && (
                <div className="absolute inset-0 bg-[#251f15]/70 rounded-xl -z-10 border border-[#443825]/40" />
              )}
              {!isActive && isUnsentCartTab && (
                <motion.div
                  animate={{ opacity: [0.35, 0.75, 0.35] }}
                  transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute inset-0 bg-[#251f15]/55 rounded-xl -z-10 border border-[#e5be52]/40"
                />
              )}

              <div className="relative">
                {/* Burst ripple when item added to cart */}
                {tab.id === 'cart' && cartPulseKey > 0 && (
                  <motion.span
                    key={`ripple-${cartPulseKey}`}
                    initial={{ scale: 0.7, opacity: 0.85 }}
                    animate={{ scale: 2.3, opacity: 0 }}
                    transition={{ duration: 0.65, ease: 'easeOut' }}
                    className="absolute inset-0 rounded-full border-2 border-[#e5be52] pointer-events-none"
                  />
                )}

                {tab.id === 'cart' ? (
                  <motion.div
                    key={`icon-${cartPulseKey}`}
                    initial={cartPulseKey > 0 ? { scale: 1 } : false}
                    animate={
                      cartPulseKey > 0
                        ? { scale: [1, 1.35, 0.9, 1.08, 1], rotate: [0, -10, 10, -4, 0] }
                        : { scale: 1 }
                    }
                    transition={{ duration: 0.5, ease: 'easeOut' }}
                  >
                    <Icon
                      className={`w-5 h-5 transition-transform duration-200 ${
                        isActive || isUnsentCartTab
                          ? 'scale-110 stroke-[2.2]'
                          : 'stroke-[1.6] group-hover:scale-105'
                      }`}
                    />
                  </motion.div>
                ) : (
                  <Icon
                    className={`w-5 h-5 transition-transform duration-200 ${
                      isActive ? 'scale-110 stroke-[2.2]' : 'stroke-[1.6] group-hover:scale-105'
                    }`}
                  />
                )}

                {/* Number Badge */}
                {tab.badge !== undefined && (
                  <motion.span
                    key={tab.id === 'cart' ? `badge-${cartPulseKey}-${tab.badge}` : undefined}
                    initial={tab.id === 'cart' && cartPulseKey > 0 ? { scale: 0.5 } : false}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 450, damping: 18 }}
                    className="absolute -top-1.5 -right-2.5 bg-[#e5be52] text-[#0e0d0b] text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center shadow-md"
                  >
                    {isUnsentCartTab && (
                      <span className="absolute inset-0 rounded-full bg-[#e5be52] animate-ping opacity-60 -z-10" />
                    )}
                    {tab.badge}
                  </motion.span>
                )}

                {/* Dot for active order status */}
                {tab.hasDot && !tab.badge && (
                  <span className="absolute -top-0.5 -right-1 w-2 h-2 bg-[#e5c365] rounded-full ring-2 ring-[#0e0d0b] animate-pulse" />
                )}
              </div>

              <span
                className={`text-[11px] mt-1 font-medium tracking-wide transition-colors ${
                  isActive
                    ? 'text-[#f7e096] font-semibold'
                    : isUnsentCartTab
                      ? 'text-[#f7e096] font-semibold'
                      : 'text-[#847867]'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
