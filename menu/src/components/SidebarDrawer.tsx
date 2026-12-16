import { X, UtensilsCrossed, ChefHat, PhoneCall, MapPin, Home, QrCode, Layers } from 'lucide-react';
import { TabType } from './BottomNav';
import { ScannedLocation } from '../types';

interface SidebarDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: TabType) => void;
  scannedLocation: ScannedLocation | null;
  onOpenTableModal: () => void;
}

export function SidebarDrawer({
  isOpen,
  onClose,
  onNavigate,
  scannedLocation,
  onOpenTableModal,
}: SidebarDrawerProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex overscroll-none touch-none">
      <div
        className="fixed inset-0 bg-[#162436]/70 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div
        id="adama-sidebar-drawer"
        className="relative z-10 w-4/5 max-w-xs h-full bg-[#FFFFFF] border-r border-[#162436]/20 text-[#0F172A] flex flex-col justify-between p-6 shadow-2xl overflow-y-auto overscroll-y-contain touch-pan-y animate-in slide-in-from-left duration-300"
      >
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-[#162436]/15 pb-4">
            <div className="flex items-center gap-2.5">
              <img src="/logo.svg" alt="Dembel View International Hotel" className="w-10 h-10 rounded-xl bg-white p-0.5 object-contain border border-[#C26D1F]/35" />
              <div>
                <h2 className="font-serif-luxury text-lg font-bold text-[#0F172A]">
                  Dembel View
                </h2>
                <p className="text-[10px] tracking-[0.16em] text-[#C26D1F] font-semibold uppercase">
                  International Hotel
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white text-[#162436] hover:text-[#0F172A] flex items-center justify-center border border-[#162436]/20 cursor-pointer"
              aria-label="Close menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            onClick={() => {
              onClose();
              onOpenTableModal();
            }}
            className="p-3.5 rounded-xl bg-[#162436] text-white border border-[#162436] hover:border-white/40 cursor-pointer transition-colors space-y-1.5 group shadow-sm"
          >
            {scannedLocation ? (
              <>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#FFFFFF] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                    {scannedLocation.label}
                  </span>
                  <span className="text-[10px] text-[#E89B4B] font-semibold group-hover:underline">
                    Details
                  </span>
                </div>
                {(scannedLocation.floor !== null && scannedLocation.floor !== undefined) ||
                scannedLocation.zone ? (
                  <div className="flex items-center gap-1.5 text-[11px] text-[#FFFFFF]/75">
                    <Layers className="w-3.5 h-3.5 text-[#C26D1F]" />
                    <span>
                      {[
                        scannedLocation.floor !== null && scannedLocation.floor !== undefined
                          ? `Floor ${scannedLocation.floor}`
                          : null,
                        scannedLocation.area || scannedLocation.zone,
                      ]
                        .filter(Boolean)
                        .join(' | ')}
                    </span>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#E89B4B] flex items-center gap-1.5">
                  <QrCode className="w-3.5 h-3.5 text-[#C26D1F]" />
                  No Table / Room Scanned
                </span>
                <span className="text-[10px] text-[#E89B4B] font-bold group-hover:underline">
                  Scan QR
                </span>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-bold tracking-wider text-[#475569] uppercase px-2 mb-2 font-sans">
              Dining &amp; Room Service
            </p>

            <button
              onClick={() => {
                onNavigate('landing');
                onClose();
              }}
              className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-[#162436] hover:bg-[#162436]/10 transition-colors flex items-center gap-2.5 cursor-pointer"
            >
              <Home className="w-4 h-4 text-[#C26D1F]" />
              <span>Welcome Portal</span>
            </button>

            <button
              onClick={() => {
                onNavigate('explore');
                onClose();
              }}
              className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-[#162436] hover:bg-[#162436]/10 transition-colors flex items-center gap-2.5 cursor-pointer"
            >
              <UtensilsCrossed className="w-4 h-4 text-[#C26D1F]" />
              <span>Restaurant &amp; Bar Menu</span>
            </button>

            <button
              onClick={() => {
                onNavigate('orders');
                onClose();
              }}
              className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-[#162436] hover:bg-[#162436]/10 transition-colors flex items-center gap-2.5 cursor-pointer"
            >
              <ChefHat className="w-4 h-4 text-[#C26D1F]" />
              <span>Live Kitchen &amp; Bar Tracker</span>
            </button>

            <button
              onClick={() => {
                onNavigate('concierge');
                onClose();
              }}
              className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-[#162436] hover:bg-[#162436]/10 transition-colors flex items-center gap-2.5 cursor-pointer"
            >
              <PhoneCall className="w-4 h-4 text-[#C26D1F]" />
              <span>Table &amp; Room Assistance</span>
            </button>
          </div>

          <div className="pt-2 border-t border-[#DCE2EA] space-y-2">
            <p className="text-[10px] font-bold tracking-wider text-[#475569] uppercase font-sans">
              Dembel View Kitchen &amp; Lounge
            </p>
            <div className="p-3.5 rounded-xl bg-white border border-[#DCE2EA] space-y-1">
              <p className="font-serif-luxury text-sm font-bold text-[#0F172A]">
                Ethiopian &amp; International Dining
              </p>
              <p className="text-[11px] text-[#475569] leading-relaxed">
                Ethiopian breakfast, lunch &amp; dinner, Ethiopian coffee ceremonies, evening lounge drinks, and room service.
              </p>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-[#DCE2EA] text-center space-y-1">
          <p className="text-[10px] tracking-wider text-[#475569] uppercase font-semibold tabular-nums">
            Dining Hours: 06:30 – 23:00
          </p>
          <p className="text-[10px] text-[#475569]">
            Dembel View International Hotel | Wenji Mazoria, Adama
          </p>
        </div>
      </div>
    </div>
  );
}
