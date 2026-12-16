import React from 'react';
import {
  UtensilsCrossed,
  LayoutDashboard,
  BookOpen,
  Palette,
  QrCode,
  Users,
  Settings,
  ChevronLeft,
  ChevronRight,
  LogOut,
  ClipboardCheck,
  LogIn,
  Building2,
  Monitor,
  CalendarCheck,
  Shield,
  BedDouble,
  Command,
  Wine,
  Gift,
  Key,
  Briefcase,
} from 'lucide-react';
import { ScreenType } from '../types';
import { HotelLogo } from './HotelLogo';
import { useAuth } from '../contexts/AuthContext';

interface SidebarProps {
  activeScreen: ScreenType;
  onSelectScreen: (screen: ScreenType) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  pendingOrdersCount: number;
  onOpenAuth: () => void;
  isLoggedIn: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeScreen,
  onSelectScreen,
  collapsed,
  onToggleCollapse,
  pendingOrdersCount,
  onOpenAuth,
  isLoggedIn,
}) => {
  const { hasPermission, hasAnyPermission, logout } = useAuth();

  const allMenuItems: {
    id: ScreenType;
    label: string;
    icon: React.ElementType;
    badge?: number;
    section?: string;
    permission?: [string, string];
    anyPermissions?: [string, string][];
  }[] = [
    { id: 'command-center', label: 'Command Center', icon: Command, permission: ['reports', 'read'] },
    { id: 'live-orders', label: 'Kitchen & Live Orders', icon: UtensilsCrossed, badge: pendingOrdersCount, permission: ['orders', 'read'] },
    { id: 'dashboard', label: 'Dining Overview', icon: LayoutDashboard, permission: ['reports', 'read'] },
    { id: 'front-desk', label: 'Front Desk', icon: BedDouble, permission: ['bookings', 'read'] },
    { id: 'housekeeping', label: 'Housekeeping', icon: ClipboardCheck, permission: ['rooms', 'read'] },
    { id: 'rooms', label: 'Rooms & Suites', icon: Key, permission: ['rooms', 'read'] },
    { id: 'bar', label: 'Bar Display', icon: Wine, permission: ['orders', 'read'] },
    { id: 'menu', label: 'Menu', icon: BookOpen, permission: ['menu', 'read'] },
    { id: 'bookings', label: 'Bookings & Guests', icon: CalendarCheck, anyPermissions: [['bookings', 'read'], ['guests', 'read']] },
    { id: 'family-plans', label: 'Family Plans', icon: Gift, permission: ['guests', 'read'] },
    { id: 'departments', label: 'Departments', icon: Building2, section: 'enterprise', permission: ['departments', 'read'] },
    { id: 'hr-payroll', label: 'HR & Payroll', icon: Briefcase, section: 'enterprise', anyPermissions: [['hr', 'read'], ['payroll', 'read']] },
    { id: 'stations', label: 'Stations', icon: Monitor, section: 'enterprise', permission: ['stations', 'read'] },
    { id: 'roles', label: 'Roles & Permissions', icon: Shield, section: 'enterprise', permission: ['roles', 'read'] },
    { id: 'staff', label: 'Staff', icon: Users, permission: ['users', 'read'] },
    { id: 'theme', label: 'Theme', icon: Palette, permission: ['settings', 'read'] },
    { id: 'qr-codes', label: 'QR Codes', icon: QrCode, permission: ['rooms', 'read'] },
    { id: 'settings', label: 'Settings', icon: Settings, permission: ['settings', 'read'] },
  ];

  const menuItems = allMenuItems.filter((item) => {
    if (item.anyPermissions) return hasAnyPermission(item.anyPermissions);
    if (!item.permission) return true;
    return hasPermission(item.permission[0], item.permission[1]);
  });

  return (
    <aside
      id="main-sidebar"
      className={`relative flex flex-col h-screen bg-[#1F2912] border-r border-[#3D4F24]/50 transition-all duration-300 select-none z-30 ${
        collapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Header Logo */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-[#3D4F24]/50 min-h-[76px]">
        {collapsed ? (
          <div className="mx-auto">
            <HotelLogo variant="icon" size="sm" />
          </div>
        ) : (
          <HotelLogo variant="full" size="md" />
        )}
      </div>

      {/* Navigation list */}
      <div className="flex-1 py-5 px-3 space-y-1 overflow-y-auto">
        {menuItems.map((item, index) => {
          const Icon = item.icon;
          const isActive = activeScreen === item.id;
          const showEnterpriseHeader =
            item.section === 'enterprise' &&
            (index === 0 || menuItems[index - 1]?.section !== 'enterprise');

          return (
            <React.Fragment key={item.id}>
              {showEnterpriseHeader && !collapsed && (
                <div className="pt-4 pb-1.5 px-3">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#F6CE55]/65">
                    Enterprise &amp; HR
                  </span>
                </div>
              )}
              <button
                key={item.id}
                id={`nav-btn-${item.id}`}
                onClick={() => onSelectScreen(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl font-medium text-sm transition-colors duration-200 group relative cursor-pointer ${
                  isActive
                    ? 'bg-[#3D4F24] text-white border border-[#5D7430] shadow-sm font-semibold'
                    : 'text-[#FFFFFF]/75 hover:text-[#FFFFFF] hover:bg-[#3D4F24]/50'
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-2 bottom-2 w-1 bg-[#E59A1C] rounded-r-full" />
                )}

                <Icon
                  className={`w-5 h-5 flex-shrink-0 transition-colors ${
                    isActive ? 'text-[#F6CE55]' : 'text-[#FFFFFF]/65 group-hover:text-white'
                  }`}
                />

                {!collapsed && (
                  <span className="truncate flex-1 text-left">{item.label}</span>
                )}

                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`flex items-center justify-center text-xs font-bold rounded-full transition-all ${
                      collapsed
                        ? 'absolute top-1 right-1 w-4 h-4 bg-[#E59A1C] text-[#1F2912] text-[10px]'
                        : 'px-2 py-0.5 bg-[#E59A1C] text-[#1F2912] text-[11px]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {/* Footer controls */}
      <div className="p-3 border-t border-[#3D4F24]/50 flex items-center justify-between gap-2">
        <button
          id="btn-sidebar-auth"
          onClick={isLoggedIn ? logout : onOpenAuth}
          className={`flex items-center gap-2 px-3 py-2 text-xs rounded-xl transition-colors cursor-pointer ${
            isLoggedIn
              ? 'text-[#FFFFFF]/75 hover:text-red-300 hover:bg-[#3D4F24]/50'
              : 'bg-[#E59A1C] text-[#1F2912] font-semibold hover:bg-[#3D4F24] hover:text-white'
          }`}
          title={isLoggedIn ? 'Sign Out' : 'Authenticate'}
        >
          {isLoggedIn ? (
            <>
              <LogOut className="w-4 h-4" />
              {!collapsed && <span>Sign Out</span>}
            </>
          ) : (
            <>
              <LogIn className="w-4 h-4" />
              {!collapsed && <span>Login</span>}
            </>
          )}
        </button>

        <button
          id="btn-sidebar-toggle"
          onClick={onToggleCollapse}
          className="p-2 text-[#FFFFFF]/70 hover:text-white hover:bg-[#3D4F24]/60 rounded-xl transition-colors ml-auto cursor-pointer"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>
    </aside>
  );
};
