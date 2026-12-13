const crypto = require('crypto');
const { z } = require('zod');
const prisma = require('../utils/prisma');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');

function generateFamilyCode() {
  return `FAM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function serializePlan(plan) {
  return {
    id: plan.id,
    code: plan.code,
    familyName: plan.familyName,
    contactPhone: plan.contactPhone,
    contactEmail: plan.contactEmail,
    packageName: plan.packageName,
    stayDays: plan.stayDays,
    discountPercent: Number(plan.discountPercent),
    isActive: plan.isActive,
    expiresAt: plan.expiresAt,
    notes: plan.notes,
    createdAt: plan.createdAt,
  };
}

const verifySchema = z.object({
  code: z.string().min(2),
});

// POST /api/public/family-plans/verify
exports.verifyFamilyPlan = catchAsync(async (req, res) => {
  const { code } = verifySchema.parse(req.body);
  const normalized = code.trim().toUpperCase();

  const plan = await prisma.familyPlan.findUnique({
    where: { code: normalized },
  });

  if (!plan || !plan.isActive) {
    throw new ApiError(404, 'Family plan code not found or inactive');
  }

  if (plan.expiresAt && new Date(plan.expiresAt) < new Date()) {
    throw new ApiError(400, 'This family plan package has expired');
  }

  res.json({
    success: true,
    data: serializePlan(plan),
  });
});

// GET /api/admin/family-plans
exports.listFamilyPlans = catchAsync(async (req, res) => {
  const plans = await prisma.familyPlan.findMany({
    where: { hotelId: req.staff.hotelId },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { orders: true } } },
  });

  res.json({
    success: true,
    data: plans.map((p) => ({
      ...serializePlan(p),
      ordersCount: p._count?.orders || 0,
    })),
  });
});

const createPlanSchema = z.object({
  code: z.string().min(3).max(32).optional(),
  familyName: z.string().min(1),
  contactPhone: z.string().optional(),
  contactEmail: z.string().email().optional().or(z.literal('')),
  packageName: z.string().min(1).default('Family Stay Package'),
  stayDays: z.number().int().min(1).max(365).default(3),
  discountPercent: z.number().min(1).max(80).default(10),
  expiresAt: z.string().datetime().optional().nullable(),
  notes: z.string().optional(),
});

// POST /api/admin/family-plans
exports.createFamilyPlan = catchAsync(async (req, res) => {
  const data = createPlanSchema.parse(req.body);
  const code = (data.code || generateFamilyCode()).trim().toUpperCase();

  const existing = await prisma.familyPlan.findUnique({ where: { code } });
  if (existing) {
    throw new ApiError(409, `Family plan code ${code} already exists`);
  }

  const plan = await prisma.familyPlan.create({
    data: {
      hotelId: req.staff.hotelId,
      code,
      familyName: data.familyName.trim(),
      contactPhone: data.contactPhone || null,
      contactEmail: data.contactEmail || null,
      packageName: data.packageName.trim(),
      stayDays: data.stayDays,
      discountPercent: data.discountPercent,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
      notes: data.notes || null,
      isActive: true,
    },
  });

  res.status(201).json({ success: true, data: serializePlan(plan) });
});

const updatePlanSchema = createPlanSchema.partial().extend({
  isActive: z.boolean().optional(),
});

// PATCH /api/admin/family-plans/:id
exports.updateFamilyPlan = catchAsync(async (req, res) => {
  const data = updatePlanSchema.parse(req.body);
  const existing = await prisma.familyPlan.findFirst({
    where: { id: req.params.id, hotelId: req.staff.hotelId },
  });
  if (!existing) throw new ApiError(404, 'Family plan not found');

  const updated = await prisma.familyPlan.update({
    where: { id: existing.id },
    data: {
      ...(data.familyName !== undefined ? { familyName: data.familyName.trim() } : {}),
      ...(data.contactPhone !== undefined ? { contactPhone: data.contactPhone || null } : {}),
      ...(data.contactEmail !== undefined ? { contactEmail: data.contactEmail || null } : {}),
      ...(data.packageName !== undefined ? { packageName: data.packageName.trim() } : {}),
      ...(data.stayDays !== undefined ? { stayDays: data.stayDays } : {}),
      ...(data.discountPercent !== undefined ? { discountPercent: data.discountPercent } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      ...(data.expiresAt !== undefined
        ? { expiresAt: data.expiresAt ? new Date(data.expiresAt) : null }
        : {}),
      ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
    },
  });

  res.json({ success: true, data: serializePlan(updated) });
});

// DELETE /api/admin/family-plans/:id
exports.deleteFamilyPlan = catchAsync(async (req, res) => {
  const existing = await prisma.familyPlan.findFirst({
    where: { id: req.params.id, hotelId: req.staff.hotelId },
  });
  if (!existing) throw new ApiError(404, 'Family plan not found');

  await prisma.familyPlan.delete({ where: { id: existing.id } });
  res.json({ success: true, message: 'Family plan removed' });
});
