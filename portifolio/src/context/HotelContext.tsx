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
  const [hotel, setHotel] = useState<PublicHotel | null>(null);
  const [rooms, setRooms] = useState<PublicRoomType[]>([]);
  const [menuCategories, setMenuCategories] = useState<PublicMenuCategory[]>([]);
  const [venues, setVenues] = useState<PublicVenue[]>([]);
  const [loading, setLoading] = useState(true);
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
    try {
      const [hotelRes, roomsRes, menuRes, venuesRes] = await Promise.all([
        getPublicHotel(),
        getPublicRooms(),
        getPublicMenu(),
        getPublicVenues(),
      ]);
      if (hotelRes.success) setHotel(hotelRes.data);
      if (roomsRes.success) setRooms(roomsRes.data);
      if (menuRes.success) setMenuCategories(menuRes.data);
      if (venuesRes.success) setVenues(venuesRes.data);
    } catch (err: any) {
      setError(err?.message || 'Unable to connect to hotel API.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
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
