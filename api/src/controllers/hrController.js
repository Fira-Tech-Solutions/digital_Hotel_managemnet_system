const bcrypt = require('bcryptjs');
const { z } = require('zod');
const prisma = require('../utils/prisma');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const { logAudit } = require('../utils/audit');
const { clearStaffPermissions } = require('../middleware/rbac');
const { roundCurrency } = require('../utils/pricing');
const {
  calculateProbationEndDate,
  formatDualDate,
} = require('../utils/ethiopianCalendar');
const { classifyAttendanceHours } = require('../services/hrAttendanceService');
const {
  calculateAnnualLeaveEntitlement,
  evaluateLeavePolicy,
} = require('../services/hrLeaveService');
const {
  getPeriodServiceChargePool,
  computeEmployeePayslip,
} = require('../services/hrPayrollService');

const STANDARD_DEPARTMENTS = [
  { code: 'FRONT_OFFICE', name: 'Front Office', description: 'Guest reception, check-in/out, concierge' },
  { code: 'HOUSEKEEPING', name: 'Housekeeping', description: 'Room cleaning, laundry, turndown service' },
  { code: 'FOOD_AND_BEVERAGE', name: 'Food & Beverage', description: 'Restaurant, bar, and banquet service' },
  { code: 'KITCHEN', name: 'Kitchen', description: 'Culinary preparation and pastry' },
  { code: 'MAINTENANCE', name: 'Maintenance', description: 'Engineering, HVAC, and facility repairs' },
  { code: 'SECURITY', name: 'Security', description: 'Property security, CCTV, and access control' },
  { code: 'FINANCE_ADMIN', name: 'Finance & Admin', description: 'Finance, accounting, HR, and administration' },
];

const DEFAULT_SHIFT_TEMPLATES = [
  { name: 'Morning Shift', startTime: '06:00', endTime: '14:00', breakMinutes: 30, isNightShift: false },
  { name: 'Evening Shift', startTime: '14:00', endTime: '22:00', breakMinutes: 30, isNightShift: false },
  { name: 'Night Shift', startTime: '22:00', endTime: '06:00', breakMinutes: 30, isNightShift: true },
];

const DEFAULT_JOB_ROLES = [
  { deptCode: 'FRONT_OFFICE', roleName: 'Front Desk Receptionist', baseSalaryMin: 6500, baseSalaryMax: 12000, isServiceChargeEligible: true },
  { deptCode: 'HOUSEKEEPING', roleName: 'Room Attendant', baseSalaryMin: 5000, baseSalaryMax: 8500, isServiceChargeEligible: true },
  { deptCode: 'FOOD_AND_BEVERAGE', roleName: 'Waiter / Server', baseSalaryMin: 5500, baseSalaryMax: 9500, isServiceChargeEligible: true },
  { deptCode: 'KITCHEN', roleName: 'Line Chef', baseSalaryMin: 8000, baseSalaryMax: 18000, isServiceChargeEligible: true },
  { deptCode: 'MAINTENANCE', roleName: 'Maintenance Technician', baseSalaryMin: 7000, baseSalaryMax: 14000, isServiceChargeEligible: true },
  { deptCode: 'SECURITY', roleName: 'Security Officer', baseSalaryMin: 5500, baseSalaryMax: 9000, isServiceChargeEligible: false },
  { deptCode: 'FINANCE_ADMIN', roleName: 'HR & Payroll Officer', baseSalaryMin: 12000, baseSalaryMax: 24000, isServiceChargeEligible: false },
];

function getPeriodBounds(month, year) {
  const m = parseInt(month, 10);
  const y = parseInt(year, 10);
  if (!m || m < 1 || m > 12 || !y || y < 2000) {
    throw new ApiError(400, 'Valid payroll month (1-12) and year are required');
  }
  const periodStart = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0));
  const periodEnd = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));
  return { month: m, year: y, periodStart, periodEnd };
}

/**
 * Ensure baseline Ethiopian departments, shift templates, and starter job roles exist per hotel.
 */
async function ensureHrBaseline(hotelId) {
  for (const dep of STANDARD_DEPARTMENTS) {
    await prisma.department.upsert({
      where: { hotelId_code: { hotelId, code: dep.code } },
      update: {},
      create: { hotelId, ...dep },
    });
  }

  for (const st of DEFAULT_SHIFT_TEMPLATES) {
    await prisma.shiftTemplate.upsert({
      where: { hotelId_name: { hotelId, name: st.name } },
      update: {},
      create: { hotelId, ...st },
    });
  }

  const depts = await prisma.department.findMany({ where: { hotelId } });
  const deptByCode = Object.fromEntries(depts.map((d) => [d.code, d]));

  for (const roleDef of DEFAULT_JOB_ROLES) {
    const dept = deptByCode[roleDef.deptCode];
    if (!dept) continue;
    await prisma.jobRole.upsert({
      where: {
        hotelId_departmentId_roleName: {
          hotelId,
          departmentId: dept.id,
          roleName: roleDef.roleName,
        },
      },
      update: {},
      create: {
        hotelId,
        departmentId: dept.id,
        roleName: roleDef.roleName,
        baseSalaryMin: roleDef.baseSalaryMin,
        baseSalaryMax: roleDef.baseSalaryMax,
        isServiceChargeEligible: roleDef.isServiceChargeEligible,
      },
    });
  }
}

function serializeEmployee(emp) {
  if (!emp) return emp;
  return {
    ...emp,
    basicSalary: Number(emp.basicSalary || 0),
    transportAllowance: Number(emp.transportAllowance || 0),
    housingAllowance: Number(emp.housingAllowance || 0),
    positionAllowance: Number(emp.positionAllowance || 0),
    hireDateDual: formatDualDate(emp.hireDate),
    probationEndDateDual: emp.probationEndDate ? formatDualDate(emp.probationEndDate) : null,
    role: emp.role
      ? {
          ...emp.role,
          baseSalaryMin: Number(emp.role.baseSalaryMin || 0),
          baseSalaryMax: Number(emp.role.baseSalaryMax || 0),
          serviceChargeWeight: Number(emp.role.serviceChargeWeight || 1),
        }
      : emp.role,
  };
}

// GET /api/hr/overview -> KPIs & compliance alerts
exports.getHrOverview = catchAsync(async (req, res) => {
  const hotelId = req.staff.hotelId;
  await ensureHrBaseline(hotelId);

  const now = new Date();
  const in15Days = new Date(now.getTime() + 15 * 86400000);
  const in30Days = new Date(now.getTime() + 30 * 86400000);

  const [
    activeEmployees,
    probationEndingSoon,
    onDutyCount,
    pendingLeaves,
    expiringDocuments,
    expiringContracts,
  ] = await Promise.all([
    prisma.employee.count({
      where: {
        hotelId,
        deletedAt: null,
        employmentStatus: { in: ['ACTIVE', 'PROBATION', 'ON_LEAVE'] },
      },
    }),
    prisma.employee.findMany({
      where: {
        hotelId,
        deletedAt: null,
        employmentStatus: 'PROBATION',
        probationEndDate: { lte: in15Days },
      },
      include: { department: true, role: true },
      orderBy: { probationEndDate: 'asc' },
      take: 10,
    }),
    prisma.attendanceLog.count({
      where: {
        hotelId,
        clockOutAt: null,
        employee: { deletedAt: null, employmentStatus: { in: ['ACTIVE', 'PROBATION'] } },
      },
    }),
    prisma.leaveRequest.count({
      where: { hotelId, status: 'PENDING' },
    }),
    prisma.employeeDocument.findMany({
      where: {
        hotelId,
        deletedAt: null,
        expiryDate: { lte: in30Days },
      },
      include: {
        employee: { select: { id: true, fullName: true, employeeCode: true, department: { select: { name: true } } } },
      },
      orderBy: { expiryDate: 'asc' },
      take: 15,
    }),
    prisma.employee.findMany({
      where: {
        hotelId,
        deletedAt: null,
        contractType: { in: ['FIXED_TERM', 'SEASONAL'] },
        contractEndDate: { lte: in30Days },
        employmentStatus: { in: ['ACTIVE', 'PROBATION'] },
      },
      include: { department: true, role: true },
      orderBy: { contractEndDate: 'asc' },
      take: 10,
    }),
  ]);

  res.json({
    success: true,
    data: {
      todayDual: formatDualDate(now),
      kpis: {
        totalActiveStaff: activeEmployees,
        currentlyOnDuty: onDutyCount,
        pendingLeaveRequests: pendingLeaves,
        expiringDocumentsCount: expiringDocuments.length,
        expiringContractsCount: expiringContracts.length,
        probationEndingSoonCount: probationEndingSoon.length,
      },
      alerts: {
        probationEndingSoon: probationEndingSoon.map(serializeEmployee),
        expiringDocuments: expiringDocuments.map((d) => ({
          ...d,
          expiryDateDual: d.expiryDate ? formatDualDate(d.expiryDate) : null,
        })),
        expiringContracts: expiringContracts.map(serializeEmployee),
      },
    },
  });
});

// GET /api/hr/on-duty?department=HOUSEKEEPING -> Live clocked-in staff for PMS assignment
exports.getOnDutyStaff = catchAsync(async (req, res) => {
  const hotelId = req.staff.hotelId;
  const deptCode = req.query.department ? String(req.query.department).toUpperCase().trim() : null;

  const logs = await prisma.attendanceLog.findMany({
    where: {
      hotelId,
      clockOutAt: null,
      employee: {
        deletedAt: null,
        employmentStatus: { in: ['ACTIVE', 'PROBATION'] },
        ...(deptCode ? { department: { code: deptCode } } : {}),
      },
    },
    include: {
      employee: {
        include: {
          department: { select: { id: true, code: true, name: true } },
          role: { select: { id: true, roleName: true } },
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      },
      roster: { include: { shiftTemplate: true } },
    },
    orderBy: { clockInAt: 'desc' },
  });

  res.json({
    success: true,
    data: logs.map((l) => ({
      attendanceId: l.id,
      clockInAt: l.clockInAt,
      clockInMethod: l.clockInMethod,
      shiftName: l.roster?.shiftTemplate?.name || 'Unscheduled Shift',
      employee: {
        id: l.employee.id,
        employeeCode: l.employee.employeeCode,
        fullName: l.employee.fullName,
        phoneNumber: l.employee.phoneNumber,
        department: l.employee.department,
        role: l.employee.role,
        userId: l.employee.userId,
      },
    })),
  });
});

// GET /api/hr/departments
exports.listDepartmentsAndRoles = catchAsync(async (req, res) => {
  const hotelId = req.staff.hotelId;
  await ensureHrBaseline(hotelId);

  const [departments, jobRoles] = await Promise.all([
    prisma.department.findMany({
      where: { hotelId, deletedAt: null },
      include: {
        _count: { select: { employees: { where: { deletedAt: null } } } },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.jobRole.findMany({
      where: { hotelId, deletedAt: null },
      include: { department: { select: { id: true, name: true, code: true } } },
      orderBy: [{ department: { name: 'asc' } }, { roleName: 'asc' }],
    }),
  ]);

  res.json({
    success: true,
    data: {
      departments: departments.map((d) => ({
        ...d,
        employeeCount: d._count.employees,
      })),
      jobRoles: jobRoles.map((r) => ({
        ...r,
        baseSalaryMin: Number(r.baseSalaryMin),
        baseSalaryMax: Number(r.baseSalaryMax),
        serviceChargeWeight: Number(r.serviceChargeWeight),
      })),
    },
  });
});

// POST /api/hr/roles
exports.createJobRole = catchAsync(async (req, res) => {
  const schema = z.object({
    departmentId: z.string().uuid(),
    roleName: z.string().min(2),
    baseSalaryMin: z.coerce.number().min(0).default(0),
    baseSalaryMax: z.coerce.number().min(0).default(0),
    isServiceChargeEligible: z.boolean().default(true),
    serviceChargeWeight: z.coerce.number().positive().default(1),
  });
  const body = schema.parse(req.body);
  const role = await prisma.jobRole.create({
    data: { hotelId: req.staff.hotelId, ...body },
    include: { department: { select: { id: true, name: true, code: true } } },
  });
  res.status(201).json({ success: true, data: role });
});

// GET /api/hr/employees
exports.listEmployees = catchAsync(async (req, res) => {
  const hotelId = req.staff.hotelId;
  await ensureHrBaseline(hotelId);

  const { departmentId, status, contractType, search } = req.query;
  const where = { hotelId, deletedAt: null };
  if (departmentId) where.departmentId = String(departmentId);
  if (status) where.employmentStatus = String(status);
  if (contractType) where.contractType = String(contractType);
  if (search) {
    const q = String(search).trim();
    where.OR = [
      { fullName: { contains: q, mode: 'insensitive' } },
      { employeeCode: { contains: q, mode: 'insensitive' } },
      { phoneNumber: { contains: q, mode: 'insensitive' } },
      { tinNumber: { contains: q, mode: 'insensitive' } },
    ];
  }

  const employees = await prisma.employee.findMany({
    where,
    include: {
      department: { select: { id: true, name: true, code: true } },
      role: true,
      user: { select: { id: true, name: true, email: true, role: true, isActive: true } },
      documents: { where: { deletedAt: null }, orderBy: { createdAt: 'desc' } },
      leaveBalances: { where: { year: new Date().getUTCFullYear() } },
      disciplinaryRecords: { orderBy: { incidentDate: 'desc' } },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ success: true, data: employees.map(serializeEmployee) });
});

// POST /api/hr/employees
exports.createEmployee = catchAsync(async (req, res) => {
  const hotelId = req.staff.hotelId;
  const schema = z.object({
    fullName: z.string().trim().min(2),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']).optional().nullable(),
    dateOfBirth: z.string().optional().nullable(),
    phoneNumber: z.string().trim().min(7),
    email: z.string().email().optional().nullable().or(z.literal('')),
    emergencyContactName: z.string().optional().nullable(),
    emergencyContactPhone: z.string().optional().nullable(),
    faydaId: z.string().optional().nullable(),
    kebeleId: z.string().optional().nullable(),
    tinNumber: z
      .string()
      .trim()
      .regex(/^\d{10}$/, 'TIN must be 10 digits')
      .optional()
      .nullable()
      .or(z.literal('')),
    pensionNumber: z.string().optional().nullable(),
    bankName: z.string().optional().nullable(),
    bankAccountNumber: z.string().optional().nullable(),
    departmentId: z.string().uuid(),
    roleId: z.string().uuid(),
    hireDate: z.string().min(1),
    contractType: z.enum(['INDEFINITE', 'FIXED_TERM', 'SEASONAL']).default('INDEFINITE'),
    contractEndDate: z.string().optional().nullable(),
    employmentStatus: z.enum(['PROBATION', 'ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED']).optional(),
    basicSalary: z.coerce.number().positive(),
    transportAllowance: z.coerce.number().min(0).default(0),
    housingAllowance: z.coerce.number().min(0).default(0),
    positionAllowance: z.coerce.number().min(0).default(0),
  });

  const body = schema.parse(req.body);
  const hireDate = new Date(body.hireDate);
  const probationEndDate = calculateProbationEndDate(hireDate, 60);
  const count = await prisma.employee.count({ where: { hotelId } });
  const employeeCode = `EMP-${String(count + 1).padStart(4, '0')}`;

  const employee = await prisma.$transaction(async (db) => {
    const created = await db.employee.create({
      data: {
        hotelId,
        employeeCode,
        fullName: body.fullName,
        gender: body.gender || null,
        dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : null,
        phoneNumber: body.phoneNumber,
        email: body.email || null,
        emergencyContactName: body.emergencyContactName || null,
        emergencyContactPhone: body.emergencyContactPhone || null,
        faydaId: body.faydaId || null,
        kebeleId: body.kebeleId || null,
        tinNumber: body.tinNumber || null,
        pensionNumber: body.pensionNumber || null,
        bankName: body.bankName || null,
        bankAccountNumber: body.bankAccountNumber || null,
        departmentId: body.departmentId,
        roleId: body.roleId,
        hireDate,
        contractType: body.contractType,
        contractEndDate: body.contractEndDate ? new Date(body.contractEndDate) : null,
        probationEndDate,
        employmentStatus: body.employmentStatus || 'PROBATION',
        basicSalary: body.basicSalary,
        transportAllowance: body.transportAllowance,
        housingAllowance: body.housingAllowance,
        positionAllowance: body.positionAllowance,
      },
      include: {
        department: { select: { id: true, name: true, code: true } },
        role: true,
        user: { select: { id: true, name: true, email: true, role: true, isActive: true } },
        documents: true,
        leaveBalances: true,
        disciplinaryRecords: true,
      },
    });

    const currentYear = new Date().getUTCFullYear();
    const entitledDays = calculateAnnualLeaveEntitlement(hireDate, currentYear);
    await db.leaveBalance.create({
      data: {
        hotelId,
        employeeId: created.id,
        year: currentYear,
        annualEntitledDays: entitledDays,
        annualUsedDays: 0,
        sickDaysUsed12m: 0,
      },
    });

    return created;
  });

  logAudit({
    hotelId,
    staffId: req.staff.id,
    action: 'hr.employee_created',
    resource: 'Employee',
    resourceId: employee.id,
    newValues: { employeeCode, fullName: employee.fullName, basicSalary: body.basicSalary },
    req,
  });

  res.status(201).json({ success: true, data: serializeEmployee(employee) });
});

// PATCH /api/hr/employees/:id
exports.updateEmployee = catchAsync(async (req, res) => {
  const { id } = req.params;
  const existing = await prisma.employee.findFirst({
    where: { id, hotelId: req.staff.hotelId, deletedAt: null },
  });
  if (!existing) throw new ApiError(404, 'Employee not found');

  const schema = z.object({
    fullName: z.string().min(2).optional(),
    phoneNumber: z.string().min(7).optional(),
    email: z.string().email().optional().nullable().or(z.literal('')),
    faydaId: z.string().optional().nullable(),
    kebeleId: z.string().optional().nullable(),
    tinNumber: z.string().optional().nullable(),
    pensionNumber: z.string().optional().nullable(),
    bankName: z.string().optional().nullable(),
    bankAccountNumber: z.string().optional().nullable(),
    departmentId: z.string().uuid().optional(),
    roleId: z.string().uuid().optional(),
    contractType: z.enum(['INDEFINITE', 'FIXED_TERM', 'SEASONAL']).optional(),
    contractEndDate: z.string().optional().nullable(),
    basicSalary: z.coerce.number().positive().optional(),
    transportAllowance: z.coerce.number().min(0).optional(),
    housingAllowance: z.coerce.number().min(0).optional(),
    positionAllowance: z.coerce.number().min(0).optional(),
    emergencyContactName: z.string().optional().nullable(),
    emergencyContactPhone: z.string().optional().nullable(),
  });
  const body = schema.parse(req.body);
  const data = { ...body };
  if (data.contractEndDate !== undefined) {
    data.contractEndDate = data.contractEndDate ? new Date(data.contractEndDate) : null;
  }
  if (data.email === '') data.email = null;

  const updated = await prisma.employee.update({
    where: { id },
    data,
    include: {
      department: { select: { id: true, name: true, code: true } },
      role: true,
      user: { select: { id: true, name: true, email: true, role: true, isActive: true } },
      documents: { where: { deletedAt: null } },
      leaveBalances: { where: { year: new Date().getUTCFullYear() } },
      disciplinaryRecords: { orderBy: { incidentDate: 'desc' } },
    },
  });

  res.json({ success: true, data: serializeEmployee(updated) });
});

// PATCH /api/hr/employees/:id/status -> Auto-suspends/deactivates linked Staff User when SUSPENDED/TERMINATED
exports.updateEmployeeStatus = catchAsync(async (req, res) => {
  const { id } = req.params;
  const { employmentStatus } = z
    .object({ employmentStatus: z.enum(['PROBATION', 'ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED']) })
    .parse(req.body);

  const employee = await prisma.employee.findFirst({
    where: { id, hotelId: req.staff.hotelId, deletedAt: null },
  });
  if (!employee) throw new ApiError(404, 'Employee not found');

  const shouldDeactivateUser = ['SUSPENDED', 'TERMINATED'].includes(employmentStatus);

  const updated = await prisma.$transaction(async (db) => {
    const emp = await db.employee.update({
      where: { id },
      data: { employmentStatus },
      include: {
        department: { select: { id: true, name: true, code: true } },
        role: true,
        user: { select: { id: true, name: true, email: true, role: true, isActive: true } },
      },
    });

    if (employee.userId) {
      await db.staff.update({
        where: { id: employee.userId },
        data: { isActive: !shouldDeactivateUser },
      });
    }

    return emp;
  });

  logAudit({
    hotelId: req.staff.hotelId,
    staffId: req.staff.id,
    action: 'hr.employee_status_changed',
    resource: 'Employee',
    resourceId: id,
    oldValues: { employmentStatus: employee.employmentStatus },
    newValues: { employmentStatus, linkedUserDeactivated: shouldDeactivateUser },
    req,
  });

  res.json({ success: true, data: serializeEmployee(updated) });
});

// POST /api/hr/employees/:id/provision-account -> One-click RBAC User provisioning
exports.provisionSystemAccount = catchAsync(async (req, res) => {
  const { id } = req.params;
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(8),
    rbacRoleName: z.string().optional().default('RECEPTIONIST'),
    legacyRole: z.enum(['OWNER', 'MANAGER', 'KITCHEN', 'WAITER']).optional().default('WAITER'),
  });
  const body = schema.parse(req.body);

  const employee = await prisma.employee.findFirst({
    where: { id, hotelId: req.staff.hotelId, deletedAt: null },
  });
  if (!employee) throw new ApiError(404, 'Employee not found');
  if (employee.userId) throw new ApiError(409, 'This employee already has a linked system account');

  const existingEmail = await prisma.staff.findUnique({ where: { email: body.email.toLowerCase() } });
  if (existingEmail) throw new ApiError(409, 'A system login with this email already exists');

  const rbacRole = await prisma.role.findUnique({ where: { name: body.rbacRoleName } });
  if (!rbacRole) throw new ApiError(404, `RBAC Role ${body.rbacRoleName} not found`);

  const passwordHash = await bcrypt.hash(body.password, 10);
  const isAccountActive = !['SUSPENDED', 'TERMINATED'].includes(employee.employmentStatus);

  const result = await prisma.$transaction(async (db) => {
    const staff = await db.staff.create({
      data: {
        hotelId: req.staff.hotelId,
        name: employee.fullName,
        email: body.email.toLowerCase(),
        passwordHash,
        role: body.legacyRole,
        isActive: isAccountActive,
        phone: employee.phoneNumber,
      },
    });

    await db.staffRoleAssignment.create({
      data: { staffId: staff.id, roleId: rbacRole.id },
    });

    const updatedEmployee = await db.employee.update({
      where: { id: employee.id },
      data: { userId: staff.id, email: employee.email || staff.email },
      include: {
        department: { select: { id: true, name: true, code: true } },
        role: true,
        user: { select: { id: true, name: true, email: true, role: true, isActive: true } },
      },
    });

    return { staff, updatedEmployee };
  });

  clearStaffPermissions(result.staff.id);

  logAudit({
    hotelId: req.staff.hotelId,
    staffId: req.staff.id,
    action: 'hr.system_account_provisioned',
    resource: 'Employee',
    resourceId: employee.id,
    newValues: { staffId: result.staff.id, email: result.staff.email, rbacRoleName: rbacRole.name },
    req,
  });

  res.status(201).json({ success: true, data: serializeEmployee(result.updatedEmployee) });
});

// POST /api/hr/employees/:id/documents
exports.addEmployeeDocument = catchAsync(async (req, res) => {
  const { id } = req.params;
  const schema = z.object({
    documentType: z.enum(['ID_CARD', 'FOOD_HANDLER_HEALTH_CERT', 'POLICE_CLEARANCE', 'GUARANTOR_FORM', 'CONTRACT']),
    fileUrl: z.string().min(1),
    issueDate: z.string().optional().nullable(),
    expiryDate: z.string().optional().nullable(),
    verificationStatus: z.enum(['PENDING', 'VERIFIED', 'REJECTED', 'EXPIRED']).default('VERIFIED'),
    notes: z.string().optional().nullable(),
  });
  const body = schema.parse(req.body);

  const doc = await prisma.employeeDocument.create({
    data: {
      hotelId: req.staff.hotelId,
      employeeId: id,
      documentType: body.documentType,
      fileUrl: body.fileUrl,
      issueDate: body.issueDate ? new Date(body.issueDate) : null,
      expiryDate: body.expiryDate ? new Date(body.expiryDate) : null,
      verificationStatus: body.verificationStatus,
      notes: body.notes || null,
    },
  });
  res.status(201).json({ success: true, data: doc });
});

// POST /api/hr/employees/:id/disciplinary
exports.addDisciplinaryRecord = catchAsync(async (req, res) => {
  const { id } = req.params;
  const schema = z.object({
    incidentDate: z.string().min(1),
    actionType: z.enum(['VERBAL_WARNING', 'WRITTEN_WARNING', 'FINAL_WARNING', 'SUSPENSION', 'TERMINATION']),
    description: z.string().min(5),
    documentUrl: z.string().optional().nullable(),
  });
  const body = schema.parse(req.body);

  const employee = await prisma.employee.findFirst({
    where: { id, hotelId: req.staff.hotelId, deletedAt: null },
  });
  if (!employee) throw new ApiError(404, 'Employee not found');

  const record = await prisma.$transaction(async (db) => {
    const rec = await db.disciplinaryRecord.create({
      data: {
        hotelId: req.staff.hotelId,
        employeeId: id,
        incidentDate: new Date(body.incidentDate),
        actionType: body.actionType,
        description: body.description,
        documentUrl: body.documentUrl || null,
        issuedBy: req.staff.name,
      },
    });

    if (body.actionType === 'SUSPENSION' || body.actionType === 'TERMINATION') {
      const nextStatus = body.actionType === 'TERMINATION' ? 'TERMINATED' : 'SUSPENDED';
      await db.employee.update({ where: { id }, data: { employmentStatus: nextStatus } });
      if (employee.userId) {
        await db.staff.update({ where: { id: employee.userId }, data: { isActive: false } });
      }
    }

    return rec;
  });

  logAudit({
    hotelId: req.staff.hotelId,
    staffId: req.staff.id,
    action: `hr.disciplinary_${body.actionType.toLowerCase()}`,
    resource: 'Employee',
    resourceId: id,
    newValues: { actionType: body.actionType, incidentDate: body.incidentDate },
    req,
  });

  res.status(201).json({ success: true, data: record });
});

// ---------- Shift Templates, Weekly Roster & Public Holidays ----------

exports.listShiftTemplates = catchAsync(async (req, res) => {
  await ensureHrBaseline(req.staff.hotelId);
  const templates = await prisma.shiftTemplate.findMany({
    where: { hotelId: req.staff.hotelId, deletedAt: null },
    orderBy: { startTime: 'asc' },
  });
  res.json({ success: true, data: templates });
});

exports.listRosters = catchAsync(async (req, res) => {
  const { startDate, endDate, departmentId } = req.query;
  const start = startDate ? new Date(String(startDate)) : new Date(Date.now() - 3 * 86400000);
  const end = endDate ? new Date(String(endDate)) : new Date(start.getTime() + 7 * 86400000);

  const rosters = await prisma.shiftRoster.findMany({
    where: {
      hotelId: req.staff.hotelId,
      dutyDate: { gte: start, lte: end },
      ...(departmentId ? { employee: { departmentId: String(departmentId) } } : {}),
    },
    include: {
      shiftTemplate: true,
      employee: {
        select: {
          id: true,
          fullName: true,
          employeeCode: true,
          department: { select: { id: true, name: true, code: true } },
        },
      },
    },
    orderBy: [{ dutyDate: 'asc' }],
  });

  res.json({ success: true, data: rosters });
});

exports.assignRoster = catchAsync(async (req, res) => {
  const schema = z.object({
    employeeId: z.string().uuid(),
    shiftTemplateId: z.string().uuid(),
    dutyDate: z.string().min(1),
    isWeeklyRestDay: z.boolean().default(false),
    status: z.enum(['SCHEDULED', 'SWAPPED', 'COMPLETED', 'ABSENT']).default('SCHEDULED'),
    notes: z.string().optional().nullable(),
  });
  const body = schema.parse(req.body);
  const dutyDate = new Date(`${String(body.dutyDate).slice(0, 10)}T00:00:00.000Z`);

  const roster = await prisma.shiftRoster.upsert({
    where: { employeeId_dutyDate: { employeeId: body.employeeId, dutyDate } },
    update: {
      shiftTemplateId: body.shiftTemplateId,
      isWeeklyRestDay: body.isWeeklyRestDay,
      status: body.status,
      notes: body.notes || null,
    },
    create: {
      hotelId: req.staff.hotelId,
      employeeId: body.employeeId,
      shiftTemplateId: body.shiftTemplateId,
      dutyDate,
      isWeeklyRestDay: body.isWeeklyRestDay,
      status: body.status,
      notes: body.notes || null,
    },
    include: { shiftTemplate: true, employee: { select: { id: true, fullName: true, employeeCode: true } } },
  });

  res.status(201).json({ success: true, data: roster });
});

exports.listPublicHolidays = catchAsync(async (req, res) => {
  const holidays = await prisma.publicHoliday.findMany({
    where: { hotelId: req.staff.hotelId },
    orderBy: { date: 'asc' },
  });
  res.json({
    success: true,
    data: holidays.map((h) => ({ ...h, dateDual: formatDualDate(h.date) })),
  });
});

exports.createPublicHoliday = catchAsync(async (req, res) => {
  const body = z
    .object({
      date: z.string().min(1),
      name: z.string().min(2),
      isPaid: z.boolean().default(true),
    })
    .parse(req.body);
  const date = new Date(`${body.date.slice(0, 10)}T00:00:00.000Z`);
  const holiday = await prisma.publicHoliday.upsert({
    where: { hotelId_date: { hotelId: req.staff.hotelId, date } },
    update: { name: body.name, isPaid: body.isPaid },
    create: { hotelId: req.staff.hotelId, date, name: body.name, isPaid: body.isPaid },
  });
  res.status(201).json({ success: true, data: { ...holiday, dateDual: formatDualDate(holiday.date) } });
});

// ---------- Attendance & Overtime Classification ----------

exports.listAttendance = catchAsync(async (req, res) => {
  const { date, approvalStatus } = req.query;
  const where = { hotelId: req.staff.hotelId };
  if (approvalStatus) where.approvalStatus = String(approvalStatus);
  if (date) {
    const start = new Date(`${String(date).slice(0, 10)}T00:00:00.000Z`);
    const end = new Date(`${String(date).slice(0, 10)}T23:59:59.999Z`);
    where.clockInAt = { gte: start, lte: end };
  }

  const logs = await prisma.attendanceLog.findMany({
    where,
    include: {
      employee: {
        select: {
          id: true,
          fullName: true,
          employeeCode: true,
          department: { select: { id: true, name: true, code: true } },
        },
      },
      roster: { include: { shiftTemplate: true } },
    },
    orderBy: { clockInAt: 'desc' },
    take: 100,
  });

  res.json({
    success: true,
    data: logs.map((l) => ({
      ...l,
      regularHours: Number(l.regularHours),
      dayOvertimeHours: Number(l.dayOvertimeHours),
      nightOvertimeHours: Number(l.nightOvertimeHours),
      restDayHours: Number(l.restDayHours),
      holidayHours: Number(l.holidayHours),
    })),
  });
});

exports.clockIn = catchAsync(async (req, res) => {
  const schema = z.object({
    employeeId: z.string().uuid(),
    clockInAt: z.string().optional(),
    clockInMethod: z.enum(['ADMIN_MANUAL', 'QR_SCAN', 'BIOMETRIC_SYNC']).default('ADMIN_MANUAL'),
    notes: z.string().optional().nullable(),
  });
  const body = schema.parse(req.body);
  const hotelId = req.staff.hotelId;

  const employee = await prisma.employee.findFirst({
    where: { id: body.employeeId, hotelId, deletedAt: null },
  });
  if (!employee) throw new ApiError(404, 'Employee not found');
  if (['SUSPENDED', 'TERMINATED'].includes(employee.employmentStatus)) {
    throw new ApiError(403, `Employee status is ${employee.employmentStatus}`);
  }

  const openLog = await prisma.attendanceLog.findFirst({
    where: { hotelId, employeeId: employee.id, clockOutAt: null },
  });
  if (openLog) {
    throw new ApiError(409, `${employee.fullName} is already clocked in`);
  }

  const clockInAt = body.clockInAt ? new Date(body.clockInAt) : new Date();
  const dutyDate = new Date(`${clockInAt.toISOString().slice(0, 10)}T00:00:00.000Z`);
  const roster = await prisma.shiftRoster.findUnique({
    where: { employeeId_dutyDate: { employeeId: employee.id, dutyDate } },
  });

  const log = await prisma.attendanceLog.create({
    data: {
      hotelId,
      employeeId: employee.id,
      rosterId: roster?.id || null,
      clockInAt,
      clockInMethod: body.clockInMethod,
      notes: body.notes || null,
    },
    include: {
      employee: { select: { id: true, fullName: true, employeeCode: true } },
    },
  });

  res.status(201).json({ success: true, data: log });
});

exports.clockOut = catchAsync(async (req, res) => {
  const schema = z.object({
    attendanceId: z.string().uuid().optional(),
    employeeId: z.string().uuid().optional(),
    clockOutAt: z.string().optional(),
    isWeeklyRestDay: z.boolean().optional(),
    isPublicHoliday: z.boolean().optional(),
  });
  const body = schema.parse(req.body);
  const hotelId = req.staff.hotelId;

  const log = await prisma.attendanceLog.findFirst({
    where: {
      hotelId,
      ...(body.attendanceId ? { id: body.attendanceId } : {}),
      ...(body.employeeId ? { employeeId: body.employeeId } : {}),
      clockOutAt: null,
    },
    include: { roster: true },
  });
  if (!log) throw new ApiError(404, 'Active open clock-in session not found');

  const clockOutAt = body.clockOutAt ? new Date(body.clockOutAt) : new Date();
  const dayKey = new Date(`${log.clockInAt.toISOString().slice(0, 10)}T00:00:00.000Z`);
  const holiday = await prisma.publicHoliday.findUnique({
    where: { hotelId_date: { hotelId, date: dayKey } },
  });

  const isPublicHoliday = body.isPublicHoliday !== undefined ? body.isPublicHoliday : Boolean(holiday);
  const isWeeklyRestDay =
    body.isWeeklyRestDay !== undefined ? body.isWeeklyRestDay : Boolean(log.roster?.isWeeklyRestDay);

  // Sum existing OT in the current 7-day rolling window
  const weekStart = new Date(log.clockInAt.getTime() - 6 * 86400000);
  const weekLogs = await prisma.attendanceLog.findMany({
    where: {
      hotelId,
      employeeId: log.employeeId,
      id: { not: log.id },
      clockInAt: { gte: weekStart, lte: log.clockInAt },
    },
    select: { dayOvertimeHours: true, nightOvertimeHours: true },
  });
  const existingWeeklyOtHours = weekLogs.reduce(
    (sum, w) => sum + Number(w.dayOvertimeHours || 0) + Number(w.nightOvertimeHours || 0),
    0
  );

  const classified = classifyAttendanceHours({
    clockInAt: log.clockInAt,
    clockOutAt,
    isWeeklyRestDay,
    isPublicHoliday,
    existingWeeklyOtHours,
  });

  const updated = await prisma.attendanceLog.update({
    where: { id: log.id },
    data: {
      clockOutAt,
      regularHours: classified.regularHours,
      dayOvertimeHours: classified.dayOvertimeHours,
      nightOvertimeHours: classified.nightOvertimeHours,
      restDayHours: classified.restDayHours,
      holidayHours: classified.holidayHours,
      excessDailyOtFlag: classified.excessDailyOtFlag,
      excessWeeklyOtFlag: classified.excessWeeklyOtFlag,
    },
    include: {
      employee: { select: { id: true, fullName: true, employeeCode: true } },
    },
  });

  res.json({ success: true, data: updated });
});

exports.approveAttendance = catchAsync(async (req, res) => {
  const schema = z.object({
    attendanceIds: z.array(z.string().uuid()).min(1),
    approvalStatus: z.enum(['APPROVED', 'REJECTED']).default('APPROVED'),
  });
  const body = schema.parse(req.body);

  await prisma.attendanceLog.updateMany({
    where: { id: { in: body.attendanceIds }, hotelId: req.staff.hotelId },
    data: {
      approvalStatus: body.approvalStatus,
      approvedById: req.staff.id,
      approvedAt: new Date(),
    },
  });

  res.json({ success: true, data: { updatedCount: body.attendanceIds.length, status: body.approvalStatus } });
});

// ---------- Statutory Leave Management ----------

exports.listLeaves = catchAsync(async (req, res) => {
  const hotelId = req.staff.hotelId;
  const leaves = await prisma.leaveRequest.findMany({
    where: { hotelId },
    include: {
      employee: {
        select: {
          id: true,
          fullName: true,
          employeeCode: true,
          department: { select: { id: true, name: true } },
          leaveBalances: { where: { year: new Date().getUTCFullYear() } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({
    success: true,
    data: leaves.map((l) => ({
      ...l,
      startDateDual: formatDualDate(l.startDate),
      endDateDual: formatDualDate(l.endDate),
    })),
  });
});

exports.createLeaveRequest = catchAsync(async (req, res) => {
  const schema = z.object({
    employeeId: z.string().uuid(),
    leaveType: z.enum(['ANNUAL', 'SICK', 'MATERNITY', 'PATERNITY', 'MARRIAGE', 'BEREAVEMENT', 'UNPAID']),
    startDate: z.string().min(1),
    endDate: z.string().min(1),
    reason: z.string().min(3),
    attachmentUrl: z.string().optional().nullable(),
  });
  const body = schema.parse(req.body);
  const hotelId = req.staff.hotelId;

  const employee = await prisma.employee.findFirst({
    where: { id: body.employeeId, hotelId, deletedAt: null },
  });
  if (!employee) throw new ApiError(404, 'Employee not found');

  const currentYear = new Date(body.startDate).getUTCFullYear() || new Date().getUTCFullYear();
  let balance = await prisma.leaveBalance.findUnique({
    where: { employeeId_year: { employeeId: employee.id, year: currentYear } },
  });
  if (!balance) {
    balance = await prisma.leaveBalance.create({
      data: {
        hotelId,
        employeeId: employee.id,
        year: currentYear,
        annualEntitledDays: calculateAnnualLeaveEntitlement(employee.hireDate, currentYear),
        annualUsedDays: 0,
        sickDaysUsed12m: 0,
      },
    });
  }

  const annualRemaining = Math.max(
    0,
    Number(balance.annualEntitledDays) - Number(balance.annualUsedDays)
  );
  const evaluated = evaluateLeavePolicy({
    leaveType: body.leaveType,
    startDate: body.startDate,
    endDate: body.endDate,
    annualRemainingDays: annualRemaining,
    sickDaysUsed12m: balance.sickDaysUsed12m,
  });

  const leave = await prisma.leaveRequest.create({
    data: {
      hotelId,
      employeeId: employee.id,
      leaveType: body.leaveType,
      startDate: new Date(body.startDate),
      endDate: new Date(body.endDate),
      workingDaysCount: evaluated.daysCount,
      payPercentage: evaluated.payPercentage,
      reason: body.reason,
      attachmentUrl: body.attachmentUrl || null,
    },
    include: {
      employee: { select: { id: true, fullName: true, employeeCode: true } },
    },
  });

  res.status(201).json({ success: true, data: leave });
});

exports.decideLeaveRequest = catchAsync(async (req, res) => {
  const { id } = req.params;
  const { status, rejectionReason } = z
    .object({
      status: z.enum(['APPROVED', 'REJECTED']),
      rejectionReason: z.string().optional().nullable(),
    })
    .parse(req.body);

  const leave = await prisma.leaveRequest.findFirst({
    where: { id, hotelId: req.staff.hotelId },
  });
  if (!leave) throw new ApiError(404, 'Leave request not found');
  if (leave.status !== 'PENDING') throw new ApiError(400, `Leave is already ${leave.status}`);

  const updated = await prisma.$transaction(async (db) => {
    const resLeave = await db.leaveRequest.update({
      where: { id },
      data: {
        status,
        approvedBy: req.staff.name,
        approvedAt: new Date(),
        rejectionReason: status === 'REJECTED' ? rejectionReason || null : null,
      },
    });

    if (status === 'APPROVED') {
      const year = leave.startDate.getUTCFullYear();
      if (leave.leaveType === 'ANNUAL') {
        await db.leaveBalance.updateMany({
          where: { employeeId: leave.employeeId, year },
          data: { annualUsedDays: { increment: leave.workingDaysCount } },
        });
      } else if (leave.leaveType === 'SICK') {
        await db.leaveBalance.updateMany({
          where: { employeeId: leave.employeeId, year },
          data: { sickDaysUsed12m: { increment: leave.workingDaysCount } },
        });
      }
    }

    return resLeave;
  });

  logAudit({
    hotelId: req.staff.hotelId,
    staffId: req.staff.id,
    action: `hr.leave_${status.toLowerCase()}`,
    resource: 'LeaveRequest',
    resourceId: id,
    newValues: { status, leaveType: leave.leaveType, days: leave.workingDaysCount },
    req,
  });

  res.json({ success: true, data: updated });
});

// ---------- Monthly Payroll & 10% Service Charge Pool ----------

exports.previewServiceChargePool = catchAsync(async (req, res) => {
  const { month, year } = getPeriodBounds(req.query.month, req.query.year);
  const { periodStart, periodEnd } = getPeriodBounds(month, year);
  const hotelId = req.staff.hotelId;

  const [pool, eligibleCount] = await Promise.all([
    getPeriodServiceChargePool(hotelId, periodStart, periodEnd),
    prisma.employee.count({
      where: {
        hotelId,
        deletedAt: null,
        employmentStatus: { in: ['ACTIVE', 'PROBATION', 'ON_LEAVE'] },
        role: { isServiceChargeEligible: true },
      },
    }),
  ]);

  res.json({
    success: true,
    data: {
      month,
      year,
      periodStart,
      periodEnd,
      eligibleEmployeesCount: eligibleCount,
      perEmployeeShareEstimate:
        eligibleCount > 0 ? roundCurrency(pool.totalServiceChargePool / eligibleCount) : 0,
      ...pool,
    },
  });
});

exports.listPayrollRuns = catchAsync(async (req, res) => {
  const runs = await prisma.payrollRun.findMany({
    where: { hotelId: req.staff.hotelId },
    include: {
      payslips: {
        include: {
          employee: {
            select: {
              id: true,
              employeeCode: true,
              fullName: true,
              bankName: true,
              bankAccountNumber: true,
              tinNumber: true,
              pensionNumber: true,
              department: { select: { name: true, code: true } },
              role: { select: { roleName: true } },
            },
          },
        },
        orderBy: { employee: { employeeCode: 'asc' } },
      },
    },
    orderBy: [{ year: 'desc' }, { month: 'desc' }],
  });

  res.json({
    success: true,
    data: runs.map((r) => ({
      ...r,
      totalServiceChargePool: Number(r.totalServiceChargePool),
      payslips: r.payslips.map((p) => ({
        ...p,
        basicSalary: Number(p.basicSalary),
        regularHours: Number(p.regularHours),
        overtimePay: Number(p.overtimePay),
        serviceChargeShare: Number(p.serviceChargeShare),
        taxableAllowances: Number(p.taxableAllowances),
        nonTaxableAllowances: Number(p.nonTaxableAllowances),
        grossPay: Number(p.grossPay),
        taxableIncome: Number(p.taxableIncome),
        incomeTaxPaye: Number(p.incomeTaxPaye),
        employeePension7Pct: Number(p.employeePension7Pct),
        employerPension11Pct: Number(p.employerPension11Pct),
        otherDeductions: Number(p.otherDeductions),
        netPay: Number(p.netPay),
      })),
    })),
  });
});

exports.generatePayrollRun = catchAsync(async (req, res) => {
  const schema = z.object({
    month: z.coerce.number().int().min(1).max(12),
    year: z.coerce.number().int().min(2020).max(2100),
    manualServiceChargeOverride: z.coerce.number().min(0).optional(),
  });
  const body = schema.parse(req.body);
  const { periodStart, periodEnd } = getPeriodBounds(body.month, body.year);
  const hotelId = req.staff.hotelId;

  const existing = await prisma.payrollRun.findUnique({
    where: { hotelId_month_year: { hotelId, month: body.month, year: body.year } },
  });
  if (existing && ['FINALIZED', 'PAID'].includes(existing.status)) {
    throw new ApiError(400, `Payroll for ${body.month}/${body.year} is already ${existing.status}`);
  }

  const [hotel, pool, employees] = await Promise.all([
    prisma.hotel.findUnique({ where: { id: hotelId } }),
    getPeriodServiceChargePool(hotelId, periodStart, periodEnd),
    prisma.employee.findMany({
      where: {
        hotelId,
        deletedAt: null,
        employmentStatus: { in: ['ACTIVE', 'PROBATION', 'ON_LEAVE'] },
      },
      include: {
        role: true,
        attendanceLogs: {
          where: {
            approvalStatus: 'APPROVED',
            clockInAt: { gte: periodStart, lte: periodEnd },
          },
        },
      },
    }),
  ]);

  const totalPool =
    body.manualServiceChargeOverride !== undefined
      ? roundCurrency(body.manualServiceChargeOverride)
      : pool.totalServiceChargePool;

  const eligibleEmployees = employees.filter((e) => e.role?.isServiceChargeEligible);
  const totalWeight = eligibleEmployees.reduce(
    (sum, e) => sum + Number(e.role?.serviceChargeWeight || 1),
    0
  );

  const run = await prisma.$transaction(async (db) => {
    const payrollRun = await db.payrollRun.upsert({
      where: { hotelId_month_year: { hotelId, month: body.month, year: body.year } },
      update: {
        periodStart,
        periodEnd,
        totalServiceChargePool: totalPool,
        serviceChargeEligibilityCount: eligibleEmployees.length,
        status: 'REVIEW',
      },
      create: {
        hotelId,
        month: body.month,
        year: body.year,
        periodStart,
        periodEnd,
        totalServiceChargePool: totalPool,
        serviceChargeEligibilityCount: eligibleEmployees.length,
        status: 'REVIEW',
      },
    });

    await db.payslip.deleteMany({ where: { payrollRunId: payrollRun.id } });

    for (const emp of employees) {
      const share =
        emp.role?.isServiceChargeEligible && totalWeight > 0
          ? roundCurrency(totalPool * (Number(emp.role.serviceChargeWeight || 1) / totalWeight))
          : 0;

      const calc = computeEmployeePayslip({
        employee: emp,
        hotel: hotel || {},
        attendanceLogs: emp.attendanceLogs || [],
        serviceChargeShare: share,
      });

      await db.payslip.create({
        data: {
          hotelId,
          payrollRunId: payrollRun.id,
          employeeId: emp.id,
          ...calc,
        },
      });
    }

    return db.payrollRun.findUnique({
      where: { id: payrollRun.id },
      include: {
        payslips: {
          include: {
            employee: {
              select: {
                id: true,
                employeeCode: true,
                fullName: true,
                bankName: true,
                bankAccountNumber: true,
                tinNumber: true,
                pensionNumber: true,
                department: { select: { name: true, code: true } },
                role: { select: { roleName: true } },
              },
            },
          },
        },
      },
    });
  });

  logAudit({
    hotelId,
    staffId: req.staff.id,
    action: 'hr.payroll_generated',
    resource: 'PayrollRun',
    resourceId: run.id,
    newValues: { month: body.month, year: body.year, totalServiceChargePool: totalPool, count: run.payslips.length },
    req,
  });

  res.status(201).json({ success: true, data: run });
});

exports.updatePayrollRunStatus = catchAsync(async (req, res) => {
  const { id } = req.params;
  const { status } = z.object({ status: z.enum(['REVIEW', 'FINALIZED', 'PAID']) }).parse(req.body);

  const run = await prisma.payrollRun.findFirst({ where: { id, hotelId: req.staff.hotelId } });
  if (!run) throw new ApiError(404, 'Payroll run not found');

  const now = new Date();
  const updated = await prisma.$transaction(async (db) => {
    const r = await db.payrollRun.update({
      where: { id },
      data: {
        status,
        finalizedById: status === 'FINALIZED' ? req.staff.id : run.finalizedById,
        finalizedAt: status === 'FINALIZED' ? now : run.finalizedAt,
        paidAt: status === 'PAID' ? now : run.paidAt,
      },
    });
    if (status === 'PAID') {
      await db.payslip.updateMany({
        where: { payrollRunId: id },
        data: { paymentStatus: 'COMPLETED', paidAt: now },
      });
    }
    return r;
  });

  logAudit({
    hotelId: req.staff.hotelId,
    staffId: req.staff.id,
    action: `hr.payroll_${status.toLowerCase()}`,
    resource: 'PayrollRun',
    resourceId: id,
    newValues: { status },
    req,
  });

  res.json({ success: true, data: updated });
});

exports.exportPayrollBankCsv = catchAsync(async (req, res) => {
  const run = await prisma.payrollRun.findFirst({
    where: { id: req.params.id, hotelId: req.staff.hotelId },
    include: {
      payslips: {
        include: {
          employee: {
            select: { employeeCode: true, fullName: true, bankName: true, bankAccountNumber: true },
          },
        },
        orderBy: { employee: { employeeCode: 'asc' } },
      },
    },
  });
  if (!run) throw new ApiError(404, 'Payroll run not found');

  const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const lines = [
    ['Employee Code', 'Full Name', 'Bank Name', 'Bank Account Number', 'Net Pay (ETB)', 'Reference'].join(','),
    ...run.payslips.map((p) =>
      [
        escapeCsv(p.employee.employeeCode),
        escapeCsv(p.employee.fullName),
        escapeCsv(p.employee.bankName || 'CBE'),
        escapeCsv(p.employee.bankAccountNumber || ''),
        Number(p.netPay).toFixed(2),
        escapeCsv(`PAY-${run.year}-${String(run.month).padStart(2, '0')}-${p.employee.employeeCode}`),
      ].join(',')
    ),
  ];

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="bank-transfer-${run.year}-${String(run.month).padStart(2, '0')}.csv"`
  );
  res.send(lines.join('\n'));
});

exports.exportPayrollTaxPensionSummary = catchAsync(async (req, res) => {
  const run = await prisma.payrollRun.findFirst({
    where: { id: req.params.id, hotelId: req.staff.hotelId },
    include: {
      payslips: {
        include: {
          employee: {
            select: { employeeCode: true, fullName: true, tinNumber: true, pensionNumber: true },
          },
        },
      },
    },
  });
  if (!run) throw new ApiError(404, 'Payroll run not found');

  const totals = run.payslips.reduce(
    (acc, p) => ({
      grossPay: roundCurrency(acc.grossPay + Number(p.grossPay)),
      taxableIncome: roundCurrency(acc.taxableIncome + Number(p.taxableIncome)),
      incomeTaxPaye: roundCurrency(acc.incomeTaxPaye + Number(p.incomeTaxPaye)),
      employeePension7Pct: roundCurrency(acc.employeePension7Pct + Number(p.employeePension7Pct)),
      employerPension11Pct: roundCurrency(acc.employerPension11Pct + Number(p.employerPension11Pct)),
      totalPension18Pct: roundCurrency(
        acc.totalPension18Pct + Number(p.employeePension7Pct) + Number(p.employerPension11Pct)
      ),
      netPay: roundCurrency(acc.netPay + Number(p.netPay)),
    }),
    {
      grossPay: 0,
      taxableIncome: 0,
      incomeTaxPaye: 0,
      employeePension7Pct: 0,
      employerPension11Pct: 0,
      totalPension18Pct: 0,
      netPay: 0,
    }
  );

  res.json({
    success: true,
    data: {
      month: run.month,
      year: run.year,
      totals,
      employees: run.payslips.map((p) => ({
        employeeCode: p.employee.employeeCode,
        fullName: p.employee.fullName,
        tinNumber: p.employee.tinNumber,
        pensionNumber: p.employee.pensionNumber,
        grossPay: Number(p.grossPay),
        taxableIncome: Number(p.taxableIncome),
        incomeTaxPaye: Number(p.incomeTaxPaye),
        employeePension7Pct: Number(p.employeePension7Pct),
        employerPension11Pct: Number(p.employerPension11Pct),
      })),
    },
  });
});
