import React from 'react';
import { Bell, Menu as MenuIcon, Volume2, VolumeX } from 'lucide-react';
import { NotificationItem, ScreenType, UserProfile } from '../types';

interface TopNavbarProps {
  activeScreen: ScreenType;
  currentUser: UserProfile;
  notifications: NotificationItem[];
  onOpenNotifications: () => void;
  onOpenAuth: () => void;
  onToggleMobileSidebar: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({
  activeScreen,
  currentUser,
  notifications,
  onOpenNotifications,
  onOpenAuth,
  onToggleMobileSidebar,
  soundEnabled,
  onToggleSound,
}) => {
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const screenTitles: Record<ScreenType, { title: string; subtitle: string }> = {
    'command-center': {
      title: 'Dembel View Command Center',
      subtitle: 'Real-time 55-room hotel operations overview and department status',
    },
    'front-desk': {
      title: 'Front Desk Operations',
      subtitle: 'Guest check-in/out (14:00 / 11:00), room assignments & arrivals',
    },
    'rooms': {
      title: 'Rooms & Suites',
      subtitle: 'Manage 55 rooms across Standard Single, Standard Double w/ Balcony & Deluxe Double w/ Mini-Bar',
    },
    'housekeeping': {
      title: 'Housekeeping Dashboard',
      subtitle: 'Daily room status grid, cleaning tasks, and inspection tracking',
    },
    'bar': {
      title: 'Bar & Lounge Display',
      subtitle: 'Beverage and Ethiopian coffee order queue for the Bar & Lounge team',
    },
    'live-orders': {
      title: 'Kitchen Display & Live Orders',
      subtitle: 'Real-time order queue synchronized with tables and room QR codes',
    },
    'dashboard': {
      title: 'Dining Performance Overview',
      subtitle: 'Real-time revenue, order turnaround metrics, and popular dishes',
    },
    'menu': {
      title: 'Menu & Inventory Management',
      subtitle: 'Manage Ethiopian & international items, availability, and dietary tags',
    },
    'theme': {
      title: 'Guest Experience & Theme Customizer',
      subtitle: 'Customize guest mobile menu branding, colors, and typography',
    },
    'qr-codes': {
      title: 'Table & Room QR Code Generator',
      subtitle: 'Generate, test, and print high-resolution branded QR codes',
    },
    'staff': {
      title: 'Staff Roster & Access Control',
      subtitle: 'Manage front desk, kitchen, bar, housekeeping, and managerial access',
    },
    'settings': {
      title: 'Dembel View Hotel Settings',
      subtitle: 'Configure hotel profile, service hours, languages, and fiscal details',
    },
    'departments': {
      title: 'Departments Management',
      subtitle: 'Manage hotel departments and station assignments',
    },
    'stations': {
      title: 'Stations Overview',
      subtitle: 'Monitor station connectivity and manage device assignments',
    },
    'bookings': {
      title: 'Bookings & Guests',
      subtitle: 'Manage reservations, check-ins, guest directory, and stay history',
    },
    'family-plans': {
      title: 'Family Plan Packages',
      subtitle: 'Issue unique ETB stay-package codes for returning families',
    },
    'hr-payroll': {
      title: 'HR & Ethiopian Payroll',
      subtitle: 'Employee KYC, 24/7 shifts, statutory leave, 10% service charge & PAYE/Pension',
    },
    'roles': {
      title: 'Roles & Permissions',
      subtitle: 'Manage role-based access control and permission assignments',
    },
  };

  const currentInfo = screenTitles[activeScreen];

  return (
    <header
      id="top-navbar"
      className="sticky top-0 z-20 flex items-center justify-between h-[76px] px-4 sm:px-6 bg-white/95 backdrop-blur-md border-b border-[#162436]/15 shadow-xs"
    >
      {/* Left side: Hamburger (on mobile/tablet) and Screen Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          id="btn-mobile-menu"
          onClick={onToggleMobileSidebar}
          className="lg:hidden p-2 text-[#162436] hover:text-[#0F172A] rounded-xl hover:bg-[#162436]/10 cursor-pointer"
          aria-label="Open menu"
        >
          <MenuIcon className="w-5 h-5" />
        </button>

        <div className="flex flex-col min-w-0">
          <h1 className="text-base sm:text-lg font-bold text-[#0F172A] tracking-tight truncate font-serif-luxury">
            {currentInfo.title}
          </h1>
          <p className="text-xs text-[#475569] truncate hidden sm:block">
            {currentInfo.subtitle}
          </p>
        </div>
      </div>

      {/* Right side controls */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        <button
          id="btn-sound-toggle"
          onClick={onToggleSound}
          className={`p-2 rounded-xl text-xs transition-colors cursor-pointer ${
            soundEnabled
              ? 'text-[#C26D1F] bg-[#C26D1F]/15 border border-[#C26D1F]/35'
              : 'text-[#475569] hover:text-[#0F172A] bg-[#F4F6F9] border border-[#162436]/15'
          }`}
          title={soundEnabled ? 'Order sound alerts: Enabled' : 'Order sound alerts: Muted'}
          aria-label="Toggle sound alerts"
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        <button
          id="btn-notifications-trigger"
          onClick={onOpenNotifications}
          className="relative p-2 text-[#162436] hover:text-[#0F172A] rounded-xl hover:bg-[#162436]/10 transition-colors cursor-pointer"
          aria-label="Notifications"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-[#C26D1F] rounded-full ring-2 ring-white" />
          )}
        </button>

        <div
          id="user-profile-capsule"
          onClick={onOpenAuth}
          className="flex items-center gap-2.5 pl-2 pr-3 py-1 bg-[#F4F6F9] hover:bg-[#162436]/8 border border-[#162436]/15 rounded-full cursor-pointer transition-all group"
        >
          {currentUser.avatar ? (
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-7 h-7 rounded-full object-cover border border-[#C26D1F]/60"
            />
          ) : (
            <div className="w-7 h-7 rounded-full bg-[#162436] text-[#E89B4B] font-bold text-xs flex items-center justify-center border border-[#C26D1F]/50">
              {currentUser.initials || currentUser.name.slice(0, 2).toUpperCase()}
            </div>
          )}

          <div className="hidden sm:flex flex-col text-left leading-tight">
            <span className="text-xs font-semibold text-[#0F172A] truncate max-w-[110px]">
              {currentUser.name}
            </span>
            <span className="text-[10px] text-[#274060] font-semibold tracking-wide">
              {currentUser.role}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
