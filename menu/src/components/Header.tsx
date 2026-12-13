import { Menu, ShoppingBag, QrCode, UtensilsCrossed, BellRing } from 'lucide-react';
import { motion } from 'motion/react';
import type { TabType } from './BottomNav';

interface HeaderProps {
  currentTab: TabType;
  onSelectTab?: (tab: TabType) => void;
  onOpenDrawer: () => void;
  onOpenCart?: () => void;
  cartCount: number;
  hasActiveOrder?: boolean;
  tableNumber: string;
  hasScannedQr: boolean;
  onTableClick?: () => void;
  showCartButton?: boolean;
}

export function Header({
  currentTab,
  onSelectTab,
  onOpenDrawer,
  onOpenCart,
  cartCount,
  hasActiveOrder = false,
  tableNumber,
  hasScannedQr,
  onTableClick,
  showCartButton = false,
}: HeaderProps) {
  const isLanding = currentTab === 'landing';

  const desktopTabs: { id: TabType; label: string; icon: typeof UtensilsCrossed; badge?: number; hasDot?: boolean }[] = [
    { id: 'explore', label: 'Explore', icon: UtensilsCrossed },
    { id: 'cart', label: 'Cart', icon: ShoppingBag, badge: cartCount > 0 ? cartCount : undefined },
    { id: 'orders', label: 'Orders', icon: QrCode, hasDot: hasActiveOrder },
    { id: 'concierge', label: 'Concierge', icon: BellRing },
  ];

  return (
    <header
      id="adama-app-header"
      className={`shrink-0 w-full z-40 px-5 md:px-8 lg:px-12 pt-[max(1rem,env(safe-area-inset-top))] pb-4 flex items-center justify-between transition-colors duration-300 select-none ${
        isLanding
          ? 'absolute top-0 left-0 right-0 bg-gradient-to-b from-[#0a0908]/90 via-[#0a0908]/40 to-transparent'
          : 'relative bg-[#0e0d0b]/95 backdrop-blur-md border-b border-[#25201a]'
      }`}
    >
      {/* Left: Hamburger (mobile) + Desktop Brand */}
      <div className="flex items-center gap-3">
        <button
          id="btn-header-menu"
          onClick={onOpenDrawer}
          aria-label="Open navigation menu"
          className="w-10 h-10 -ml-1 flex items-center justify-center text-[#e5c365] hover:text-[#f7e096] transition-colors active:scale-95 focus:outline-none md:hidden"
        >
          <Menu className="w-6 h-6 stroke-[1.8]" />
        </button>

        <button
          type="button"
          onClick={() => onSelectTab?.(isLanding ? 'explore' : 'landing')}
          className="hidden md:flex flex-col items-start focus:outline-none group"
        >
          <span className="font-cinzel text-2xl font-bold tracking-[0.28em] text-[#e5c365] group-hover:text-[#f7e096] transition-colors select-none">
            ADAMA
          </span>
        </button>
      </div>

      {/* Center: Mobile Brand Title / Desktop Primary Navigation */}
      <div className="flex flex-col items-center justify-center md:hidden">
        <h1
          id="header-brand-logo"
          className="font-cinzel text-xl md:text-2xl font-bold tracking-[0.28em] text-[#e5c365] select-none pl-1"
        >
          ADAMA
        </h1>
      </div>

      {!isLanding && onSelectTab && (
        <nav
          aria-label="Desktop Navigation"
          className="hidden md:flex items-center gap-1.5 bg-[#15120e]/90 border border-[#2a231b] rounded-full p-1"
        >
          {desktopTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = currentTab === tab.id;
            const hasUnsentCart = tab.id === 'cart' && cartCount > 0 && !isActive;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`relative px-4 py-2 rounded-full text-xs font-semibold tracking-wide flex items-center gap-2 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#e5be52] text-[#0e0d0b] shadow-md'
                    : hasUnsentCart
                      ? 'text-[#f7e096] bg-[#251f15]/70 border border-[#e5be52]/40 hover:bg-[#2d2518]'
                      : 'text-[#b5a590] hover:text-[#f5ebd6] hover:bg-[#1e1a14]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 min-w-[18px] text-[10px] font-bold rounded-full flex items-center justify-center ${
                      isActive
                        ? 'bg-[#0e0d0b] text-[#e5be52]'
                        : 'bg-[#e5be52] text-[#0e0d0b]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
                {tab.hasDot && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                )}
              </button>
            );
          })}
        </nav>
      )}

      {/* Right Table / Cart indicator */}
      <div className="flex items-center gap-2">
        <button
          id="btn-table-indicator"
          onClick={onTableClick}
          className={`px-3.5 py-1.5 rounded-full border text-xs font-medium transition-all flex items-center gap-1.5 shadow-sm active:scale-95 ${
            hasScannedQr
              ? 'bg-[#1e1a14]/90 border-[#3d3427] text-[#d9c3a3] hover:border-[#d4af37]/60 hover:text-[#f7e096]'
              : 'bg-[#e5be52] border-[#e5be52] text-[#0e0d0b] font-bold hover:bg-[#f3cc5e]'
          }`}
          title={hasScannedQr ? 'View Scanned Location' : 'Scan Table or Room QR Code'}
        >
          {hasScannedQr ? (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>{tableNumber}</span>
            </>
          ) : (
            <>
              <QrCode className="w-3.5 h-3.5" />
              <span>Scan QR</span>
            </>
          )}
        </button>

        {showCartButton && cartCount > 0 && onOpenCart && (
          <motion.button
            key={`hdr-cart-${cartCount}`}
            id="btn-header-cart"
            onClick={onOpenCart}
            aria-label="View Cart — unsent items"
            title="Unsent items in Cart — tap to submit order"
            initial={{ scale: 0.85 }}
            animate={{ scale: [1, 1.18, 1] }}
            transition={{ duration: 0.35 }}
            className="md:hidden relative p-2 text-[#e5c365] hover:text-[#f7e096] transition-colors active:scale-95"
          >
            <ShoppingBag className="w-5 h-5" />
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#e5be52] text-[#0e0d0b] text-[10px] font-bold rounded-full flex items-center justify-center shadow-md">
              <span className="absolute inset-0 rounded-full bg-[#e5be52] animate-ping opacity-55 -z-10" />
              {cartCount}
            </span>
          </motion.button>
        )}
      </div>
    </header>
  );
}
