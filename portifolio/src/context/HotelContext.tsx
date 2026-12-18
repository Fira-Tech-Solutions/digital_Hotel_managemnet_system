import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { io } from 'socket.io-client';
import {
  getPublicHotel,
  getPublicRooms,
  getPublicMenu,
  getPublicVenues,
  PublicHotel,
  PublicRoomType,
  PublicMenuCategory,
  PublicVenue,
  OperatingHourDay,
} from '../lib/api';
import {
  FALLBACK_PUBLIC_HOTEL,
  FALLBACK_PUBLIC_ROOMS,
  FALLBACK_PUBLIC_MENU,
  FALLBACK_PUBLIC_VENUES,
} from '../data/showcaseFallback';

function shouldConnectLiveApi(): boolean {
  if (import.meta.env.VITE_API_URL) return true;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    /^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\./.test(host)
  );
}

export interface GalleryPhoto {
  src: string;
  category: string;
  alt: string;
}

interface HotelContextValue {
  hotel: PublicHotel | null;
  rooms: PublicRoomType[];
  menuCategories: PublicMenuCategory[];
  venues: PublicVenue[];
  operatingHours: OperatingHourDay[];
  menuAppUrl: string;
  galleryPhotos: GalleryPhoto[];
  loading: boolean;
  error: string | null;
  refreshAll: () => Promise<void>;
  refreshRooms: () => Promise<void>;
  refreshMenu: () => Promise<void>;
}

const HotelContext = createContext<HotelContextValue | undefined>(undefined);

function parseHours(raw?: string | null): OperatingHourDay[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const HotelProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hotel, setHotel] = useState<PublicHotel | null>(FALLBACK_PUBLIC_HOTEL);
  const [rooms, setRooms] = useState<PublicRoomType[]>(FALLBACK_PUBLIC_ROOMS);
  const [menuCategories, setMenuCategories] = useState<PublicMenuCategory[]>(FALLBACK_PUBLIC_MENU);
  const [venues, setVenues] = useState<PublicVenue[]>(FALLBACK_PUBLIC_VENUES);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshHotel = useCallback(async () => {
    try {
      const res = await getPublicHotel();
      if (res.success) setHotel(res.data);
    } catch {
      // handled on initial load
    }
  }, []);

  const refreshRooms = useCallback(async () => {
    try {
      const res = await getPublicRooms();
      if (res.success && Array.isArray(res.data)) setRooms(res.data);
    } catch {
      // ignore transient error
    }
  }, []);

  const refreshMenu = useCallback(async () => {
    try {
      const res = await getPublicMenu();
      if (res.success && Array.isArray(res.data)) setMenuCategories(res.data);
    } catch {
      // ignore transient error
    }
  }, []);

  const refreshVenues = useCallback(async () => {
    try {
      const res = await getPublicVenues();
      if (res.success && Array.isArray(res.data)) setVenues(res.data);
    } catch {
      // ignore transient error
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setError(null);
    if (!shouldConnectLiveApi()) {
      setHotel(FALLBACK_PUBLIC_HOTEL);
      setRooms(FALLBACK_PUBLIC_ROOMS);
      setMenuCategories(FALLBACK_PUBLIC_MENU);
      setVenues(FALLBACK_PUBLIC_VENUES);
      setLoading(false);
      return;
    }

    try {
      const [hotelRes, roomsRes, menuRes, venuesRes] = await Promise.all([
        getPublicHotel(),
        getPublicRooms(),
        getPublicMenu(),
        getPublicVenues(),
      ]);
      if (hotelRes.success && hotelRes.data) setHotel(hotelRes.data);
      if (roomsRes.success && Array.isArray(roomsRes.data) && roomsRes.data.length > 0) {
        setRooms(roomsRes.data);
      }
      if (menuRes.success && Array.isArray(menuRes.data) && menuRes.data.length > 0) {
        setMenuCategories(menuRes.data);
      }
      if (venuesRes.success && Array.isArray(venuesRes.data) && venuesRes.data.length > 0) {
        setVenues(venuesRes.data);
      }
    } catch {
      // Gracefully keep Melka Adama showcase data when backend API is unreachable
      setHotel((prev) => prev || FALLBACK_PUBLIC_HOTEL);
      setRooms((prev) => (prev.length > 0 ? prev : FALLBACK_PUBLIC_ROOMS));
      setMenuCategories((prev) => (prev.length > 0 ? prev : FALLBACK_PUBLIC_MENU));
      setVenues((prev) => (prev.length > 0 ? prev : FALLBACK_PUBLIC_VENUES));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    if (!shouldConnectLiveApi()) return;

    const socketUrl = import.meta.env.VITE_API_URL || window.location.origin;
    const socket = io(socketUrl, {
      transports: ['websocket', 'polling'],
    });

    socket.on('hotel:updated', refreshHotel);
    socket.on('rooms:updated', refreshRooms);
    socket.on('booking:updated', refreshRooms);
    socket.on('menu:updated', refreshMenu);

    return () => {
      socket.off('hotel:updated', refreshHotel);
      socket.off('rooms:updated', refreshRooms);
      socket.off('booking:updated', refreshRooms);
      socket.off('menu:updated', refreshMenu);
      socket.disconnect();
    };
  }, [refreshHotel, refreshRooms, refreshMenu]);

  const operatingHours = useMemo(() => parseHours(hotel?.operatingHours), [hotel?.operatingHours]);

  const menuAppUrl = useMemo(() => {
    if (hotel?.menuBaseUrl) return hotel.menuBaseUrl.replace(/\/+$/, '');
    if (import.meta.env.VITE_MENU_URL) return String(import.meta.env.VITE_MENU_URL).replace(/\/+$/, '');
    return `${window.location.protocol}//${window.location.hostname}:3001`;
  }, [hotel?.menuBaseUrl]);

  const galleryPhotos = useMemo<GalleryPhoto[]>(() => {
    const items: GalleryPhoto[] = [];

    if (hotel?.logoUrl) {
      items.push({
        src: hotel.logoUrl,
        category: 'Hotel',
        alt: `${hotel.name} brand showcase`,
      });
    }

    for (const room of rooms) {
      for (const img of room.images || []) {
        if (img) {
          items.push({
            src: img,
            category: 'Rooms',
            alt: room.name,
          });
        }
      }
    }

    for (const cat of menuCategories) {
      for (const dish of cat.items || []) {
        if (dish.imageUrl) {
          items.push({
            src: dish.imageUrl,
            category: 'Dining',
            alt: `${dish.name} — ${cat.name}`,
          });
        }
      }
    }

    return items;
  }, [hotel, rooms, menuCategories]);

  return (
    <HotelContext.Provider
      value={{
        hotel,
        rooms,
        menuCategories,
        venues,
        operatingHours,
        menuAppUrl,
        galleryPhotos,
        loading,
        error,
        refreshAll,
        refreshRooms,
        refreshMenu,
      }}
    >
      {children}
    </HotelContext.Provider>
  );
};

export function useHotel(): HotelContextValue {
  const ctx = useContext(HotelContext);
  if (!ctx) throw new Error('useHotel must be used inside HotelProvider');
  return ctx;
}
