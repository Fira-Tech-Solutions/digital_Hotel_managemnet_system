import type {
  PublicHotel,
  PublicMenuCategory,
  PublicRoomType,
  PublicVenue,
} from '../lib/api';

function buildRooms(floorCounts: Array<{ floor: number; count: number; offset?: number }>): Array<{
  id: string;
  number: string;
  floor: number;
}> {
  const result: Array<{ id: string; number: string; floor: number }> = [];
  for (const { floor, count, offset = 1 } of floorCounts) {
    for (let i = 0; i < count; i++) {
      const unit = String(offset + i).padStart(2, '0');
      const num = `${floor}${unit}`;
      result.push({
        id: `melka-room-${num}`,
        number: num,
        floor,
      });
    }
  }
  return result;
}

export const FALLBACK_PUBLIC_HOTEL: PublicHotel = {
  id: 'melka-adama-hotel',
  name: 'Melka Adama Hotel',
  slug: 'melka-adama-hotel',
  logoUrl: '/logo.png',
  description:
    'Award-Winning 3-Star Hospitality at the Gateway of Adama. Located in front of Aba Gadaa Conference Center along Mojo–Adama Road, featuring 56 rooms & suites, Restaurant, Bar & Lounge, Health Club & Spa, and conference & wedding halls.',
  menuBaseUrl: null,
  contactEmail: 'melkaadama2@gmail.com',
  contactPhone: '+251 96 992 9292',
  address: 'In front of Aba Gadaa Conference Center, Mojo–Adama Road, Adama, Oromia, Ethiopia',
  operatingHours: null,
  languages: ['English', 'Amharic', 'Afaan Oromoo'],
  isVatRegistered: true,
  defaultServiceChargeRate: 0.1,
  defaultVatRate: 0.15,
  withholdingTaxRate: 0.02,
  fxUsdRate: 125,
  defaultCancellationPolicy:
    'Free cancellation up to 48 hours before check-in (14:00). Minimum check-in age 18.',
  theme: {
    templateId: 'melka-adama',
    primaryColor: '#3D4F24',
    secondaryColor: '#5D7430',
    backgroundColor: '#FFFFFF',
    fontFamily: 'Lora',
  },
};

export const FALLBACK_PUBLIC_ROOMS: PublicRoomType[] = [
  {
    id: 'melka-standard-room',
    name: 'Standard Single/Double Room',
    description:
      'Comfortable, well-appointed room with crisp bedding, mountain or Adama city views, high-speed Wi-Fi, satellite TV, work desk, and daily housekeeping.',
    basePrice: 3800,
    usdBasePrice: 45,
    maxCapacity: 2,
    bedType: 'Queen or Twin',
    sizeSqm: 28,
    amenities: [
      'wifi',
      'satellite_tv',
      'mountain_and_city_views',
      'daily_housekeeping',
      'work_desk',
      'hot_shower',
      'safe',
    ],
    images: [
      'https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=1200&q=80',
      'https://images.unsplash.com/photo-1590490360182-c33d7f9d02f3?w=1200&q=80',
    ],
    sortOrder: 0,
    totalRoomsCount: 28,
    availableRoomsCount: 28,
    availableRooms: buildRooms([
      { floor: 1, count: 14 },
      { floor: 2, count: 14 },
    ]),
  },
  {
    id: 'melka-deluxe-room',
    name: 'Deluxe Mountain-View Room',
    description:
      'Spacious upper-floor room overlooking Adama and the surrounding Rift Valley ridges, featuring a plush King bed, coffee & tea maker, high-speed Wi-Fi, satellite TV, and daily housekeeping.',
    basePrice: 5500,
    usdBasePrice: 65,
    maxCapacity: 2,
    bedType: 'King',
    sizeSqm: 36,
    amenities: [
      'wifi',
      'satellite_tv',
      'mountain_views',
      'daily_housekeeping',
      'air_conditioning',
      'minibar',
      'coffee_machine',
      'work_desk',
      'rain_shower',
      'safe',
    ],
    images: [
      'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=1200&q=80',
      'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=1200&q=80',
    ],
    sortOrder: 1,
    totalRoomsCount: 20,
    availableRoomsCount: 20,
    availableRooms: buildRooms([
      { floor: 3, count: 10 },
      { floor: 4, count: 10 },
    ]),
  },
  {
    id: 'melka-executive-suite',
    name: 'Executive Suite',
    description:
      'Expansive fifth-floor suite with a separate living lounge, panoramic mountain & city views, dining area, high-speed Wi-Fi, satellite TV, and 24-hour room service—ideal for executives, delegates, and families.',
    basePrice: 9500,
    usdBasePrice: 110,
    maxCapacity: 4,
    bedType: 'King + Living Lounge',
    sizeSqm: 62,
    amenities: [
      'wifi',
      'satellite_tv',
      'panoramic_mountain_views',
      'daily_housekeeping',
      'air_conditioning',
      'sofa',
      'dining_area',
      'minibar',
      'coffee_machine',
      'work_desk',
      'rain_shower',
      'safe',
    ],
    images: [
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=1200&q=80',
      'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=1200&q=80',
    ],
    sortOrder: 2,
    totalRoomsCount: 8,
    availableRoomsCount: 8,
    availableRooms: buildRooms([{ floor: 5, count: 8 }]),
  },
];

export const FALLBACK_PUBLIC_MENU: PublicMenuCategory[] = [
  {
    id: 'melka-cat-mains',
    name: 'Ethiopian & International Mains',
    sortOrder: 0,
    isActive: true,
    items: [
      {
        id: 'melka-dish-doro',
        name: 'Doro Wat',
        description:
          'Slow-simmered Ethiopian chicken stew in rich berbere sauce with teff injera and boiled egg.',
        price: 680,
        imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=900&q=80',
        isAvailable: true,
        isChefSpecial: true,
        prepTimeMins: 25,
        dietaryTags: ['SPICY'],
      },
      {
        id: 'melka-dish-tibs',
        name: 'Adama Special Tibs',
        description:
          'Sautéed prime beef cubes with rosemary, green chili, and caramelized onions, served with injera.',
        price: 750,
        imageUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=900&q=80',
        isAvailable: true,
        isChefSpecial: true,
        prepTimeMins: 20,
        dietaryTags: ['SPICY'],
      },
      {
        id: 'melka-dish-beyaynetu',
        name: 'Beyaynetu Platter',
        description:
          'Colorful fasting assortment of lentils, shiro, gomen, and beets served over fresh teff injera.',
        price: 490,
        imageUrl: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=900&q=80',
        isAvailable: true,
        isChefSpecial: false,
        prepTimeMins: 15,
        dietaryTags: ['VEGETARIAN', 'VEGAN'],
      },
      {
        id: 'melka-dish-tilapia',
        name: 'Grilled Nile Tilapia',
        description:
          'Fresh Rift Valley lake tilapia fillet grilled with herbs, lemon butter, and seasonal vegetables.',
        price: 690,
        imageUrl: 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=900&q=80',
        isAvailable: true,
        isChefSpecial: true,
        prepTimeMins: 22,
        dietaryTags: ['GLUTEN_FREE'],
      },
    ],
  },
];

export const FALLBACK_PUBLIC_VENUES: PublicVenue[] = [
  {
    id: 'melka-venue-conf-1',
    name: 'Aba Gadaa View Conference Hall',
    type: 'CONFERENCE_HALL',
    area: 'Conference Wing',
    floor: 2,
    capacity: 220,
  },
  {
    id: 'melka-venue-banquet',
    name: 'Melka Wedding & Banquet Hall',
    type: 'EVENT_AREA',
    area: 'Banquet Hall',
    floor: 1,
    capacity: 350,
  },
  {
    id: 'melka-venue-meeting',
    name: 'Oromia Executive Meeting Room',
    type: 'CONFERENCE_HALL',
    area: 'Conference Wing',
    floor: 2,
    capacity: 45,
  },
  {
    id: 'melka-venue-restaurant',
    name: 'Main Restaurant',
    type: 'RESTAURANT_TABLE',
    area: 'Main Restaurant',
    floor: 1,
    capacity: 90,
  },
  {
    id: 'melka-venue-bar',
    name: 'Bar & Lounge',
    type: 'BAR_TABLE',
    area: 'Bar & Lounge',
    floor: 1,
    capacity: 40,
  },
  {
    id: 'melka-venue-terrace',
    name: 'Landscaped Garden Terrace',
    type: 'TERRACE',
    area: 'Landscaped Garden',
    floor: 1,
    capacity: 60,
  },
];
