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
    { id: 'concierge', label: 'Service', icon: BellRing },
  ];

  return (
    <header
      id="adama-app-header"
      className={`shrink-0 w-full z-40 px-4 md:px-8 lg:px-12 pt-[max(0.85rem,env(safe-area-inset-top))] pb-3.5 flex items-center justify-between transition-colors duration-300 select-none ${
        isLanding
          ? 'absolute top-0 left-0 right-0 bg-gradient-to-b from-[#162436]/90 via-[#162436]/45 to-transparent'
          : 'relative bg-[#162436] text-[#FFFFFF] border-b border-[#C26D1F]/25 shadow-md'
      }`}
    >
      {/* Left: Hamburger (mobile) + Desktop Brand */}
      <div className="flex items-center gap-3">
        <button
          id="btn-header-menu"
          onClick={onOpenDrawer}
          aria-label="Open navigation menu"
          className="w-10 h-10 -ml-1 flex items-center justify-center text-[#E89B4B] hover:text-white transition-colors active:scale-95 focus:outline-none md:hidden cursor-pointer"
        >
          <Menu className="w-6 h-6 stroke-[1.8]" />
        </button>

        <button
          type="button"
          onClick={() => onSelectTab?.(isLanding ? 'explore' : 'landing')}
          className="hidden md:flex items-center gap-2.5 focus:outline-none group cursor-pointer"
        >
          <img
            src="/logo.png"
            alt="Melka Adama Hotel"
            className="w-10 h-10 rounded-xl bg-white p-0.5 object-contain shadow-sm border border-[#C26D1F]/30"
          />
          <div className="flex flex-col items-start leading-none">
            <span className="font-serif-luxury text-lg font-bold tracking-[0.06em] text-[#E89B4B] group-hover:text-white transition-colors">
              Melka Adama
            </span>
            <span className="text-[9px] font-semibold tracking-[0.2em] uppercase text-[#FFFFFF]/75 mt-0.5">
              Dining &amp; Lounge
            </span>
          </div>
        </button>
      </div>

      {/* Center: Mobile Brand Title / Desktop Primary Navigation */}
      <div className="flex items-center gap-2 md:hidden">
        <img src="/logo.png" alt="Melka Adama" className="w-8 h-8 rounded-lg bg-white p-0.5 object-contain border border-[#C26D1F]/30" />
        <h1
          id="header-brand-logo"
          className="font-serif-luxury text-lg font-bold tracking-[0.06em] text-[#E89B4B] select-none"
        >
          Melka Adama
        </h1>
      </div>

      {!isLanding && onSelectTab && (
        <nav
          aria-label="Desktop Navigation"
          className="hidden md:flex items-center gap-1 bg-[#162436]/55 border border-[#274060]/50 rounded-full p-1"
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
                className={`relative px-4 py-2 rounded-xl text-xs font-semibold tracking-wide flex items-center gap-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#162436] text-white border border-white/25'
                    : hasUnsentCart
                      ? 'text-[#E89B4B] bg-[#162436] border border-white/20 hover:bg-[#162436]'
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 min-w-[18px] text-[10px] font-bold rounded-full flex items-center justify-center ${
                      isActive
                        ? 'bg-[#162436] text-[#E89B4B]'
                        : 'bg-[#C26D1F] text-white'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
                {tab.hasDot && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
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
          className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer ${
            hasScannedQr
              ? 'bg-[#162436] border-[#274060] text-white hover:border-white/50'
              : 'bg-[#C26D1F] border-[#C26D1F] text-white font-bold hover:bg-white hover:text-[#162436]'
          }`}
          title={hasScannedQr ? 'View Scanned Location' : 'Scan Table or Room QR Code'}
        >
          {hasScannedQr ? (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span className="max-w-[96px] truncate">{tableNumber}</span>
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
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            className="md:hidden relative p-2 text-[#E89B4B] hover:text-white transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-5 h-5" />
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#C26D1F] text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-md tabular-nums">
              {cartCount}
            </span>
          </motion.button>
        )}
      </div>
    </header>
  );
}
