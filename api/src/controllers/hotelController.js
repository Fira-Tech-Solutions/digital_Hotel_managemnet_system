const { z } = require('zod');
const prisma = require('../utils/prisma');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const { deleteImageByUrl } = require('../services/cloudinary.service');
const { emitTableUrlsUpdated, emitHotelUpdated } = require('../sockets');

// GET /api/public/hotel  -> used by the public website + menu app
exports.getPublicHotel = catchAsync(async (req, res) => {
  const hotel = await prisma.hotel.findFirst({
    include: { theme: true },
  });
  if (!hotel) throw new ApiError(404, 'Hotel not configured yet');

  res.json({ success: true, data: hotel });
});

// GET /api/admin/hotel  -> full profile for admin settings page
exports.getAdminHotel = catchAsync(async (req, res) => {
  const hotel = await prisma.hotel.findUnique({
    where: { id: req.staff.hotelId },
    include: { theme: true },
  });
  res.json({ success: true, data: hotel });
});

const updateHotelSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  logoUrl: z.string().optional().nullable(),
  menuBaseUrl: z
    .string()
    .trim()
    .url('Live Menu Domain must be a valid URL starting with http:// or https://')
    .or(z.literal(''))
    .optional()
    .nullable(),
  contactEmail: z.string().email().or(z.literal('')).optional().nullable(),
  contactPhone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  operatingHours: z.string().optional().nullable(),
  languages: z.array(z.string()).optional(),
  isVatRegistered: z.boolean().optional(),
  tinNumber: z.string().trim().optional().nullable(),
  vatRegistrationNumber: z.string().trim().optional().nullable(),
  defaultServiceChargeRate: z.coerce.number().min(0).max(0.5).optional(),
  defaultVatRate: z.coerce.number().min(0).max(0.5).optional(),
  withholdingTaxRate: z.coerce.number().min(0).max(0.2).optional(),
  fxUsdRate: z.coerce.number().positive().optional(),
  defaultCancellationPolicy: z.string().optional().nullable(),
});

// PATCH /api/admin/hotel
exports.updateHotel = catchAsync(async (req, res) => {
  const data = updateHotelSchema.parse(req.body);
  if (data.logoUrl === '') data.logoUrl = null;
  if (data.menuBaseUrl !== undefined) {
    data.menuBaseUrl = data.menuBaseUrl ? data.menuBaseUrl.trim().replace(/\/+$/, '') : null;
  }

  const existing = await prisma.hotel.findUnique({
    where: { id: req.staff.hotelId },
    select: { logoUrl: true, menuBaseUrl: true },
  });

  const hotel = await prisma.hotel.update({
    where: { id: req.staff.hotelId },
    data,
  });

  if (
    data.logoUrl !== undefined &&
    existing?.logoUrl &&
    existing.logoUrl !== data.logoUrl
  ) {
    deleteImageByUrl(existing.logoUrl);
  }

  if (data.menuBaseUrl !== undefined && data.menuBaseUrl !== existing?.menuBaseUrl) {
    emitTableUrlsUpdated({ menuBaseUrl: hotel.menuBaseUrl || null });
  }

  emitHotelUpdated(hotel);

  res.json({ success: true, data: hotel });
});

const themeSchema = z.object({
  templateId: z.string().optional(),
  primaryColor: z.string().optional(),
  secondaryColor: z.string().optional(),
  backgroundColor: z.string().optional(),
  fontFamily: z.string().optional(),
  cardStyle: z.string().optional(),
  layoutDensity: z.string().optional(),
  enabledComponents: z.array(z.string()).optional(),
});

// PUT /api/admin/hotel/theme
exports.updateTheme = catchAsync(async (req, res) => {
  const data = themeSchema.parse(req.body);

  const theme = await prisma.hotelTheme.upsert({
    where: { hotelId: req.staff.hotelId },
    update: data,
    create: { hotelId: req.staff.hotelId, ...data },
  });

  res.json({ success: true, data: theme });
});
