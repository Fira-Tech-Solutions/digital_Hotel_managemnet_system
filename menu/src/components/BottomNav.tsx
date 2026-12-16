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
      label: 'Menu',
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
      label: 'Service',
      icon: BellRing,
    },
  ];

  return (
    <nav
      id="adama-bottom-navigation"
      aria-label="Main Navigation"
      className="md:hidden shrink-0 relative z-40 w-full bg-white/95 backdrop-blur-lg border-t border-[#3D4F24]/15 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] select-none shadow-[0_-4px_20px_rgba(31,41,18,0.06)]"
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
              className={`flex flex-col items-center justify-center py-1.5 px-3 min-w-[68px] rounded-xl transition-all duration-200 group relative cursor-pointer ${
                isActive
                  ? 'text-[#3D4F24]'
                  : isUnsentCartTab
                    ? 'text-[#C27B0E]'
                    : 'text-[#5A634A] hover:text-[#3D4F24]'
              }`}
            >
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
                    <div className="px-2.5 py-0.5 rounded-full bg-[#1F2912] border border-[#E59A1C] shadow-md flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#F6CE55]" />
                      <span className="text-[9px] font-bold uppercase tracking-wider text-[#F6CE55]">
                        Send Order
                      </span>
                    </div>
                    <div className="w-1.5 h-1.5 bg-[#1F2912] border-r border-b border-[#E59A1C] rotate-45 mx-auto -mt-1" />
                  </motion.div>
                )}
              </AnimatePresence>

              {isActive && (
                <div className="absolute inset-0 bg-[#3D4F24]/10 rounded-xl -z-10 border border-[#3D4F24]/20" />
              )}
              {!isActive && isUnsentCartTab && (
                <motion.div
                  animate={{ opacity: [0.35, 0.75, 0.35] }}
                  transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute inset-0 bg-[#E59A1C]/12 rounded-xl -z-10 border border-[#E59A1C]/40"
                />
              )}

              <div className="relative">
                {tab.id === 'cart' && cartPulseKey > 0 && (
                  <motion.span
                    key={`ripple-${cartPulseKey}`}
                    initial={{ scale: 0.7, opacity: 0.85 }}
                    animate={{ scale: 2.3, opacity: 0 }}
                    transition={{ duration: 0.65, ease: 'easeOut' }}
                    className="absolute inset-0 rounded-full border-2 border-[#E59A1C] pointer-events-none"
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
                      className={`w-5 h-5 transition-colors duration-200 ${
                        isActive || isUnsentCartTab ? 'stroke-[2.2]' : 'stroke-[1.7]'
                      }`}
                    />
                  </motion.div>
                ) : (
                  <Icon
                    className={`w-5 h-5 transition-colors duration-200 ${
                      isActive ? 'stroke-[2.2]' : 'stroke-[1.7]'
                    }`}
                  />
                )}

                {tab.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2.5 bg-[#E59A1C] text-[#1F2912] text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center shadow-sm tabular-nums">
                    {tab.badge}
                  </span>
                )}

                {tab.hasDot && !tab.badge && (
                  <span className="absolute -top-0.5 -right-1 w-2 h-2 bg-[#5D7430] rounded-full ring-2 ring-white" />
                )}
              </div>

              <span
                className={`text-[11px] mt-1 font-semibold tracking-wide transition-colors ${
                  isActive
                    ? 'text-[#3D4F24]'
                    : isUnsentCartTab
                      ? 'text-[#C27B0E]'
                      : 'text-[#5A634A]'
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
