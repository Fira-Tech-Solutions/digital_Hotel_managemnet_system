const { z } = require('zod');
const QRCode = require('qrcode');
const prisma = require('../utils/prisma');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');

function sanitizeBaseUrl(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw.trim().replace(/\/+$/, '');
}

/**
 * Resolve the live Guest Menu Base URL dynamically so QR codes never point to stale domains.
 * Priority: 1) Hotel.menuBaseUrl configured in Admin Settings -> 2) env var -> 3) live request host.
 */
async function resolveMenuBaseUrl(hotelId, req) {
  const hotel = await prisma.hotel.findUnique({
    where: { id: hotelId },
    select: { menuBaseUrl: true },
  });

  const dbUrl = sanitizeBaseUrl(hotel?.menuBaseUrl);
  if (dbUrl) return dbUrl;

  const envUrl = sanitizeBaseUrl(process.env.MENU_APP_BASE_URL || process.env.FRONTEND_URL);
  if (envUrl && !envUrl.includes('example.com')) return envUrl;

  if (req) {
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
      .split(',')[0]
      .trim();
    const rawHost = String(req.headers['x-forwarded-host'] || req.get('host') || '')
      .split(',')[0]
      .trim();
    const origin = sanitizeBaseUrl(req.get('origin'));
    if (origin && !origin.includes(':3000')) {
      return origin;
    }
    if (rawHost) {
      const hostname = rawHost.split(':')[0];
      return `${proto}://${hostname}:3001`;
    }
  }

  return 'http://localhost:3001';
}

const LOCATION_TYPE_VALUES = [
  'ROOM',
  'RESTAURANT_TABLE',
  'BAR_TABLE',
  'POOL',
  'LOBBY',
  'TERRACE',
  'CONFERENCE_HALL',
  'EVENT_AREA',
  'SPA',
  'OTHER',
];

function formatLocationLabel(rawNumber, locationType) {
  const str = String(rawNumber || '').trim();
  if (/^\d+$/.test(str)) {
    return locationType === 'ROOM' ? `Room ${str}` : `Table ${str}`;
  }
  return str;
}

// GET /api/admin/tables
exports.listTables = catchAsync(async (req, res) => {
  const [tables, baseUrl] = await Promise.all([
    prisma.table.findMany({
      where: { hotelId: req.staff.hotelId },
      orderBy: { createdAt: 'asc' },
    }),
    resolveMenuBaseUrl(req.staff.hotelId, req),
  ]);

  const withLinks = tables.map((t) => ({
    ...t,
    menuUrl: `${baseUrl}/t/${t.qrToken}`,
  }));

  res.json({ success: true, data: withLinks });
});

// GET /api/admin/tables/locations  -> hotel rooms/facilities from Location table with QR links
exports.listLocationQrs = catchAsync(async (req, res) => {
  const [locations, baseUrl] = await Promise.all([
    prisma.location.findMany({
      where: { hotelId: req.staff.hotelId },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    }),
    resolveMenuBaseUrl(req.staff.hotelId, req),
  ]);

  const withLinks = locations.map((loc) => ({
    ...loc,
    menuUrl: loc.qrToken ? `${baseUrl}/t/${loc.qrToken}` : null,
  }));

  res.json({ success: true, data: withLinks });
});

const tableSchema = z.object({
  number: z.string().min(1),
  locationType: z.enum(LOCATION_TYPE_VALUES).optional(),
  zone: z.string().optional(),
  area: z.string().optional(),
  floor: z.number().int().optional().nullable(),
  capacity: z.number().int().positive().optional().nullable(),
});

// POST /api/admin/tables
exports.createTable = catchAsync(async (req, res) => {
  const data = tableSchema.parse(req.body);
  const [table, baseUrl] = await Promise.all([
    prisma.table.create({
      data: {
        number: data.number.trim(),
        hotelId: req.staff.hotelId,
        locationType: data.locationType || 'RESTAURANT_TABLE',
        zone: data.zone || 'MAIN DINING',
        area: data.area || null,
        floor: data.floor ?? null,
        capacity: data.capacity ?? null,
      },
    }),
    resolveMenuBaseUrl(req.staff.hotelId, req),
  ]);
  res.status(201).json({
    success: true,
    data: { ...table, menuUrl: `${baseUrl}/t/${table.qrToken}` },
  });
});

const updateTableSchema = tableSchema.partial().extend({
  isActive: z.boolean().optional(),
});

// PATCH /api/admin/tables/:id
exports.updateTable = catchAsync(async (req, res) => {
  const data = updateTableSchema.parse(req.body);
  const existing = await prisma.table.findFirst({
    where: { id: req.params.id, hotelId: req.staff.hotelId },
  });
  if (!existing) throw new ApiError(404, 'Table not found');

  const [table, baseUrl] = await Promise.all([
    prisma.table.update({
      where: { id: existing.id },
      data,
    }),
    resolveMenuBaseUrl(req.staff.hotelId, req),
  ]);
  res.json({
    success: true,
    data: { ...table, menuUrl: `${baseUrl}/t/${table.qrToken}` },
  });
});

// GET /api/admin/tables/:id/qrcode  -> returns a PNG data URL
exports.getTableQr = catchAsync(async (req, res) => {
  const table = await prisma.table.findFirst({
    where: { id: req.params.id, hotelId: req.staff.hotelId },
  });
  if (!table) throw new ApiError(404, 'Table not found');

  const baseUrl = await resolveMenuBaseUrl(req.staff.hotelId, req);
  const url = `${baseUrl}/t/${table.qrToken}`;
  const dataUrl = await QRCode.toDataURL(url, { width: 512, margin: 2 });

  res.json({ success: true, data: { table, menuUrl: url, qrDataUrl: dataUrl } });
});

// POST /api/admin/tables/:id/regenerate  -> invalidates old QR, issues a new token
exports.regenerateTableQr = catchAsync(async (req, res) => {
  const { v4: uuidv4 } = require('uuid');
  const [table, baseUrl] = await Promise.all([
    prisma.table.update({
      where: { id: req.params.id, hotelId: req.staff.hotelId },
      data: { qrToken: uuidv4() },
    }),
    resolveMenuBaseUrl(req.staff.hotelId, req),
  ]);
  res.json({
    success: true,
    data: { ...table, menuUrl: `${baseUrl}/t/${table.qrToken}` },
  });
});

// DELETE /api/admin/tables/:id
exports.deleteTable = catchAsync(async (req, res) => {
  await prisma.table.delete({ where: { id: req.params.id, hotelId: req.staff.hotelId } });
  res.json({ success: true, message: 'Table removed' });
});

async function resolveTableOrLocationTokenCore(tokenParam) {
  const token = String(tokenParam || '').trim();
  if (!token) throw new ApiError(400, 'QR token is required');

  const table = await prisma.table.findUnique({
    where: { qrToken: token },
    include: { hotel: { select: { id: true, name: true, slug: true, logoUrl: true } } },
  });

  if (table) {
    if (!table.isActive) {
      throw new ApiError(404, 'This table QR code is invalid or no longer active');
    }

    const label = formatLocationLabel(table.number, table.locationType);
    return {
      tableId: table.id,
      tableNumber: table.number,
      label,
      locationType: table.locationType,
      floor: table.floor,
      zone: table.zone,
      area: table.area,
      capacity: table.capacity,
      hotel: table.hotel,
    };
  }

  // Fallback: check Location QR codes (hotel rooms, bar tables, pool, lobby)
  const location = await prisma.location.findUnique({
    where: { qrToken: token },
    include: { hotel: { select: { id: true, name: true, slug: true, logoUrl: true } } },
  });

  if (!location || !location.isActive || location.status !== 'active') {
    throw new ApiError(404, 'This QR code is invalid or no longer active');
  }

  // Find or create a backing Table record so food orders can reference tableId cleanly
  let backingTable = await prisma.table.findFirst({
    where: { hotelId: location.hotelId, number: location.name },
  });

  if (!backingTable) {
    backingTable = await prisma.table.create({
      data: {
        hotelId: location.hotelId,
        number: location.name,
        locationType: location.type,
        zone: location.area || location.type.replace(/_/g, ' '),
        area: location.area,
        floor: location.floor,
        capacity: location.capacity,
        isActive: true,
      },
    });
  }

  return {
    tableId: backingTable.id,
    locationId: location.id,
    tableNumber: location.name,
    label: location.name,
    locationType: location.type,
    floor: location.floor,
    roomNumber: location.roomNumber,
    zone: location.area || location.type.replace(/_/g, ' '),
    area: location.area,
    capacity: location.capacity,
    hotel: location.hotel,
  };
}

exports.resolveTableOrLocationTokenCore = resolveTableOrLocationTokenCore;

// GET /api/public/tables/:qrToken  -> resolves either a Table QR or a Location (Room/Facility) QR
// to detailed location metadata + hotel context for the guest menu app.
exports.resolveTableByToken = catchAsync(async (req, res) => {
  const resolved = await resolveTableOrLocationTokenCore(req.params.qrToken);
  return res.json({ success: true, data: resolved });
});

// GET /api/public/venues  -> active dining/event/facility spots for portfolio showcase
exports.listPublicVenues = catchAsync(async (req, res) => {
  const hotel = await prisma.hotel.findFirst({ select: { id: true } });
  if (!hotel) throw new ApiError(404, 'Hotel not configured yet');

  const venues = await prisma.location.findMany({
    where: { hotelId: hotel.id, isActive: true, status: 'active' },
    select: {
      id: true,
      name: true,
      type: true,
      area: true,
      floor: true,
      capacity: true,
      qrToken: true,
    },
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
  });

  res.json({ success: true, data: venues });
});
