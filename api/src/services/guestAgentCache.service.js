const prisma = require('../utils/prisma');

const CACHE_TTL_MS = 60 * 1000; // 60-second in-memory cache

let cacheEntry = null; // { expiresAt, snapshot }
let inFlightPromise = null;

async function loadFreshHotelSnapshot() {
  const hotel = await prisma.hotel.findFirst({
    select: {
      id: true,
      name: true,
      description: true,
      address: true,
      contactPhone: true,
      contactEmail: true,
      operatingHours: true,
      languages: true,
      isVatRegistered: true,
      defaultServiceChargeRate: true,
      defaultVatRate: true,
      withholdingTaxRate: true,
      fxUsdRate: true,
      defaultCancellationPolicy: true,
    },
  });

  if (!hotel) return null;

  const now = new Date();
  const [roomTypes, categories, familyPlans] = await Promise.all([
    prisma.roomType.findMany({
      where: { hotelId: hotel.id, isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        rooms: {
          where: { isActive: true },
          select: { id: true, number: true, floor: true, status: true },
          orderBy: [{ floor: 'asc' }, { number: 'asc' }],
        },
      },
    }),
    prisma.category.findMany({
      where: { hotelId: hotel.id, isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        items: {
          where: { isAvailable: true },
          orderBy: { sortOrder: 'asc' },
          select: {
            id: true,
            name: true,
            description: true,
            price: true,
            prepTimeMins: true,
            dietaryTags: true,
            isChefSpecial: true,
            imageUrl: true,
          },
        },
      },
    }),
    prisma.familyPlan.findMany({
      where: {
        hotelId: hotel.id,
        isActive: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        code: true,
        packageName: true,
        stayDays: true,
        discountPercent: true,
      },
    }),
  ]);

  const formattedRooms = roomTypes.map((rt) => ({
    id: rt.id,
    name: rt.name,
    basePrice: Number(rt.basePrice),
    usdBasePrice: rt.usdBasePrice != null ? Number(rt.usdBasePrice) : null,
    maxCapacity: rt.maxCapacity,
    bedType: rt.bedType,
    sizeSqm: rt.sizeSqm,
    amenities: rt.amenities || [],
    totalRoomsCount: rt.rooms.length,
    sampleRoomNumbers: rt.rooms
      .filter((r) => r.status !== 'OUT_OF_ORDER' && r.status !== 'MAINTENANCE')
      .slice(0, 6)
      .map((r) => r.number),
  }));

  const flatMenuItems = [];
  for (const cat of categories) {
    for (const item of cat.items) {
      flatMenuItems.push({
        id: item.id,
        name: item.name,
        category: cat.name,
        price: Number(item.price),
        prepTimeMins: item.prepTimeMins ?? 15,
        dietaryTags: item.dietaryTags || [],
        isChefSpecial: Boolean(item.isChefSpecial),
        imageUrl: item.imageUrl || null,
        description: item.description || '',
      });
    }
  }

  return {
    hotel: {
      ...hotel,
      defaultServiceChargeRate: Number(hotel.defaultServiceChargeRate ?? 0.1),
      defaultVatRate: Number(hotel.defaultVatRate ?? 0.15),
      withholdingTaxRate: Number(hotel.withholdingTaxRate ?? 0.02),
      fxUsdRate: Number(hotel.fxUsdRate ?? 125),
    },
    roomTypes: formattedRooms,
    menuItems: flatMenuItems,
    familyPlans: familyPlans.map((p) => ({
      code: p.code,
      packageName: p.packageName,
      stayDays: p.stayDays,
      discountPercent: Number(p.discountPercent),
    })),
    cachedAt: now.toISOString(),
  };
}

/**
 * Return cached 60-second snapshot of hotel rooms, menu, and active promos
 * for zero-roundtrip AI prompt context injection.
 */
async function getCachedHotelSnapshot(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cacheEntry && cacheEntry.expiresAt > now) {
    return cacheEntry.snapshot;
  }

  if (!inFlightPromise) {
    inFlightPromise = loadFreshHotelSnapshot()
      .then((snapshot) => {
        if (snapshot) {
          cacheEntry = {
            snapshot,
            expiresAt: Date.now() + CACHE_TTL_MS,
          };
        }
        return snapshot;
      })
      .finally(() => {
        inFlightPromise = null;
      });
  }

  return inFlightPromise;
}

function invalidateConciergeCache() {
  cacheEntry = null;
}

module.exports = {
  CACHE_TTL_MS,
  getCachedHotelSnapshot,
  invalidateConciergeCache,
};
