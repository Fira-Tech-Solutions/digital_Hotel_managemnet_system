const { z } = require('zod');
const prisma = require('../utils/prisma');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const { logAudit } = require('../utils/audit');
const { emitRoomStatusChanged, emitRoomsUpdated } = require('../sockets');
const { expireStalePendingBookings } = require('../services/bookingExpirationJob');

async function getBusyRoomIdsForDates({ hotelId, checkIn, checkOut }) {
  const now = new Date();
  const overlapping = await prisma.booking.findMany({
    where: {
      hotelId,
      OR: [
        { status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] } },
        { status: 'PENDING_PAYMENT', expiresAt: { gt: now } },
      ],
      AND: [{ checkInDate: { lt: checkOut } }, { checkOutDate: { gt: checkIn } }],
    },
    select: {
      roomId: true,
      bookingRooms: { select: { roomId: true } },
    },
  });

  const busy = new Set();
  for (const b of overlapping) {
    if (b.roomId) busy.add(b.roomId);
    if (Array.isArray(b.bookingRooms)) {
      for (const br of b.bookingRooms) {
        if (br.roomId) busy.add(br.roomId);
      }
    }
  }
  return busy;
}

function parseOptionalStayDates(query = {}) {
  if (!query.checkIn || !query.checkOut) return null;
  const checkInRaw = String(query.checkIn).includes('T')
    ? String(query.checkIn)
    : `${query.checkIn}T14:00:00.000Z`;
  const checkOutRaw = String(query.checkOut).includes('T')
    ? String(query.checkOut)
    : `${query.checkOut}T11:00:00.000Z`;
  const checkIn = new Date(checkInRaw);
  const checkOut = new Date(checkOutRaw);
  if (Number.isNaN(checkIn.getTime()) || Number.isNaN(checkOut.getTime()) || checkOut <= checkIn) {
    return null;
  }
  return { checkIn, checkOut };
}

function formatPublicRoomType(rt, busyRoomIds = null) {
  const rooms = Array.isArray(rt.rooms) ? rt.rooms : [];
  const availableRoomsList = rooms
    .filter((r) => {
      if (r.status === 'OUT_OF_ORDER' || r.status === 'MAINTENANCE') return false;
      if (busyRoomIds) {
        return !busyRoomIds.has(r.id);
      }
      return r.status === 'READY' || r.status === 'INSPECTED';
    })
    .map((r) => ({
      id: r.id,
      number: r.number,
      floor: r.floor ?? null,
    }));

  return {
    id: rt.id,
    name: rt.name,
    description: rt.description,
    basePrice: Number(rt.basePrice),
    usdBasePrice: rt.usdBasePrice != null ? Number(rt.usdBasePrice) : null,
    maxCapacity: rt.maxCapacity,
    bedType: rt.bedType,
    sizeSqm: rt.sizeSqm,
    amenities: rt.amenities || [],
    images: rt.images || [],
    sortOrder: rt.sortOrder,
    totalRoomsCount: rooms.length,
    availableRoomsCount: availableRoomsList.length,
    availableRooms: availableRoomsList,
  };
}

// GET /api/public/rooms?checkIn=&checkOut=  (for portfolio & public booking pages)
exports.getPublicRoomTypes = catchAsync(async (req, res) => {
  await expireStalePendingBookings();
  const hotel = await prisma.hotel.findFirst({ select: { id: true } });
  if (!hotel) throw new ApiError(404, 'Hotel not configured yet');

  const stayDates = parseOptionalStayDates(req.query);
  const busyRoomIds = stayDates
    ? await getBusyRoomIdsForDates({ hotelId: hotel.id, ...stayDates })
    : null;

  const roomTypes = await prisma.roomType.findMany({
    where: { hotelId: hotel.id, isActive: true },
    include: {
      rooms: {
        where: { isActive: true },
        select: { id: true, number: true, floor: true, status: true },
        orderBy: [{ floor: 'asc' }, { number: 'asc' }],
      },
    },
    orderBy: { sortOrder: 'asc' },
  });

  res.json({ success: true, data: roomTypes.map((rt) => formatPublicRoomType(rt, busyRoomIds)) });
});

// GET /api/public/rooms/:id?checkIn=&checkOut=  (matches UUID or slugified room type name)
exports.getPublicRoomTypeById = catchAsync(async (req, res) => {
  await expireStalePendingBookings();
  const hotel = await prisma.hotel.findFirst({ select: { id: true } });
  if (!hotel) throw new ApiError(404, 'Hotel not configured yet');

  const stayDates = parseOptionalStayDates(req.query);
  const busyRoomIds = stayDates
    ? await getBusyRoomIdsForDates({ hotelId: hotel.id, ...stayDates })
    : null;

  const roomTypes = await prisma.roomType.findMany({
    where: { hotelId: hotel.id, isActive: true },
    include: {
      rooms: {
        where: { isActive: true },
        select: { id: true, number: true, floor: true, status: true },
        orderBy: [{ floor: 'asc' }, { number: 'asc' }],
      },
    },
  });

  const target = String(req.params.id || '').toLowerCase().trim();
  const match = roomTypes.find((rt) => {
    const slug = rt.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return rt.id.toLowerCase() === target || slug === target;
  });

  if (!match) throw new ApiError(404, 'Room type not found');
  res.json({ success: true, data: formatPublicRoomType(match, busyRoomIds) });
});

const createRoomSchema = z.object({
  roomTypeId: z.string().uuid(),
  number: z.string().min(1),
  floor: z.number().int().optional(),
});

const updateRoomSchema = z.object({
  roomTypeId: z.string().uuid().optional(),
  number: z.string().min(1).optional(),
  floor: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

const createRoomTypeSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  basePrice: z.number(),
  usdBasePrice: z.number().positive().optional().nullable(),
  maxCapacity: z.number().int().min(1).default(2),
  bedType: z.string().optional(),
  sizeSqm: z.number().int().optional(),
  amenities: z.array(z.string()).default([]),
  images: z.array(z.string()).default([]),
});

const updateRoomTypeSchema = createRoomTypeSchema.partial();

// GET /api/admin/rooms?status=
exports.listRooms = catchAsync(async (req, res) => {
  const { status } = req.query;

  const where = { hotelId: req.staff.hotelId, isActive: true };
  if (status) {
    const statuses = String(status).split(',');
    where.status = { in: statuses };
  }

  const rooms = await prisma.room.findMany({
    where,
    include: { roomType: { select: { id: true, name: true, basePrice: true } } },
    orderBy: [{ floor: 'asc' }, { number: 'asc' }],
  });

  res.json({ success: true, data: rooms });
});

// GET /api/admin/rooms/types
exports.listRoomTypes = catchAsync(async (req, res) => {
  const roomTypes = await prisma.roomType.findMany({
    where: { hotelId: req.staff.hotelId },
    include: {
      _count: { select: { rooms: { where: { isActive: true } } } },
    },
    orderBy: { sortOrder: 'asc' },
  });

  const data = roomTypes.map((rt) => ({
    id: rt.id,
    name: rt.name,
    description: rt.description,
    basePrice: rt.basePrice,
    usdBasePrice: rt.usdBasePrice,
    maxCapacity: rt.maxCapacity,
    bedType: rt.bedType,
    sizeSqm: rt.sizeSqm,
    amenities: rt.amenities,
    images: rt.images,
    isActive: rt.isActive,
    sortOrder: rt.sortOrder,
    roomCount: rt._count.rooms,
    createdAt: rt.createdAt,
    updatedAt: rt.updatedAt,
  }));

  res.json({ success: true, data });
});

// POST /api/admin/rooms
exports.createRoom = catchAsync(async (req, res) => {
  const body = createRoomSchema.parse(req.body);

  const roomType = await prisma.roomType.findFirst({
    where: { id: body.roomTypeId, hotelId: req.staff.hotelId },
  });
  if (!roomType) throw new ApiError(404, 'Room type not found');

  const existing = await prisma.room.findFirst({
    where: { hotelId: req.staff.hotelId, number: body.number },
  });
  if (existing) throw new ApiError(409, 'A room with this number already exists');

  const room = await prisma.room.create({
    data: {
      hotelId: req.staff.hotelId,
      roomTypeId: body.roomTypeId,
      number: body.number,
      floor: body.floor,
    },
    include: { roomType: { select: { id: true, name: true } } },
  });

  emitRoomsUpdated({ type: 'room:created', roomId: room.id });
  res.status(201).json({ success: true, data: room });
});

// PATCH /api/admin/rooms/:id
exports.updateRoom = catchAsync(async (req, res) => {
  const { id } = req.params;
  const body = updateRoomSchema.parse(req.body);

  const room = await prisma.room.findFirst({
    where: { id, hotelId: req.staff.hotelId },
  });
  if (!room) throw new ApiError(404, 'Room not found');

  if (body.number && body.number !== room.number) {
    const dup = await prisma.room.findFirst({
      where: { hotelId: req.staff.hotelId, number: body.number, id: { not: id } },
    });
    if (dup) throw new ApiError(409, 'A room with this number already exists');
  }

  const updated = await prisma.room.update({
    where: { id },
    data: body,
    include: { roomType: { select: { id: true, name: true } } },
  });

  emitRoomsUpdated({ type: 'room:updated', roomId: updated.id });
  res.json({ success: true, data: updated });
});

// PATCH /api/admin/rooms/:id/status
exports.updateRoomStatus = catchAsync(async (req, res) => {
  const { id } = req.params;
  const { status } = z
    .object({ status: z.enum(['READY', 'OCCUPIED', 'DIRTY', 'CLEANING', 'INSPECTED', 'OUT_OF_ORDER', 'MAINTENANCE']) })
    .parse(req.body);

  const room = await prisma.room.findFirst({
    where: { id, hotelId: req.staff.hotelId },
  });
  if (!room) throw new ApiError(404, 'Room not found');

  const updated = await prisma.room.update({
    where: { id },
    data: { status },
    include: { roomType: { select: { id: true, name: true } } },
  });

  logAudit({
    hotelId: req.staff.hotelId,
    staffId: req.staff.id,
    action: `room.status_changed`,
    resource: 'Room',
    resourceId: id,
    details: { number: room.number, from: room.status, to: status },
  });

  // Emit real-time event
  emitRoomStatusChanged(updated);
  emitRoomsUpdated({ type: 'room:status', roomId: updated.id });

  res.json({ success: true, data: updated });
});

// POST /api/admin/rooms/types
exports.createRoomType = catchAsync(async (req, res) => {
  const body = createRoomTypeSchema.parse(req.body);

  const roomType = await prisma.roomType.create({
    data: {
      hotelId: req.staff.hotelId,
      name: body.name,
      description: body.description,
      basePrice: body.basePrice,
      usdBasePrice: body.usdBasePrice ?? null,
      maxCapacity: body.maxCapacity,
      bedType: body.bedType,
      sizeSqm: body.sizeSqm,
      amenities: body.amenities,
      images: body.images,
    },
  });

  emitRoomsUpdated({ type: 'room_type:created', roomTypeId: roomType.id });
  res.status(201).json({ success: true, data: roomType });
});

// PATCH /api/admin/rooms/types/:id
exports.updateRoomType = catchAsync(async (req, res) => {
  const { id } = req.params;
  const body = updateRoomTypeSchema.parse(req.body);

  const roomType = await prisma.roomType.findFirst({
    where: { id, hotelId: req.staff.hotelId },
  });
  if (!roomType) throw new ApiError(404, 'Room type not found');

  const updated = await prisma.roomType.update({
    where: { id },
    data: body,
  });

  emitRoomsUpdated({ type: 'room_type:updated', roomTypeId: updated.id });
  res.json({ success: true, data: updated });
});
