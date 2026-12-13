const express = require('express');
const router = express.Router();

const hrController = require('../controllers/hrController');
const { requireAuth } = require('../middleware/auth');
const { requirePermission } = require('../middleware/rbac');

router.use(requireAuth);

// Cross-module PMS Housekeeping / Operational hook (Clocked-in on-duty staff)
router.get('/on-duty', requirePermission('rooms', 'read'), hrController.getOnDutyStaff);

// Overview & Alerts
router.get('/overview', requirePermission('hr', 'read'), hrController.getHrOverview);

// Departments & Job Roles
router.get('/departments', requirePermission('hr', 'read'), hrController.listDepartmentsAndRoles);
router.post('/roles', requirePermission('hr', 'create'), hrController.createJobRole);

// Employees, Status & One-Click RBAC System Provisioning
router.get('/employees', requirePermission('hr', 'read'), hrController.listEmployees);
router.post('/employees', requirePermission('hr', 'create'), hrController.createEmployee);
router.patch('/employees/:id', requirePermission('hr', 'update'), hrController.updateEmployee);
router.patch('/employees/:id/status', requirePermission('hr', 'update'), hrController.updateEmployeeStatus);
router.post('/employees/:id/provision-account', requirePermission('users', 'create'), hrController.provisionSystemAccount);
router.post('/employees/:id/documents', requirePermission('hr', 'update'), hrController.addEmployeeDocument);
router.post('/employees/:id/disciplinary', requirePermission('hr', 'update'), hrController.addDisciplinaryRecord);

// Shifts, 24/7 Weekly Rosters & Ethiopian Public Holidays
router.get('/shift-templates', requirePermission('hr', 'read'), hrController.listShiftTemplates);
router.get('/rosters', requirePermission('hr', 'read'), hrController.listRosters);
router.post('/rosters', requirePermission('hr', 'update'), hrController.assignRoster);
router.get('/holidays', requirePermission('hr', 'read'), hrController.listPublicHolidays);
router.post('/holidays', requirePermission('hr', 'update'), hrController.createPublicHoliday);

// Attendance & Overtime Approval
router.get('/attendance', requirePermission('hr', 'read'), hrController.listAttendance);
router.post('/attendance/clock-in', requirePermission('hr', 'update'), hrController.clockIn);
router.post('/attendance/clock-out', requirePermission('hr', 'update'), hrController.clockOut);
router.patch('/attendance/approve', requirePermission('hr', 'approve'), hrController.approveAttendance);

// Leave Management
router.get('/leaves', requirePermission('hr', 'read'), hrController.listLeaves);
router.post('/leaves', requirePermission('hr', 'create'), hrController.createLeaveRequest);
router.patch('/leaves/:id/decision', requirePermission('hr', 'approve'), hrController.decideLeaveRequest);

// Monthly Payroll & 10% Service Charge Pool
router.get('/payroll/preview-pool', requirePermission('payroll', 'read'), hrController.previewServiceChargePool);
router.get('/payroll', requirePermission('payroll', 'read'), hrController.listPayrollRuns);
router.post('/payroll/generate', requirePermission('payroll', 'create'), hrController.generatePayrollRun);
router.patch('/payroll/:id/status', requirePermission('payroll', 'finalize'), hrController.updatePayrollRunStatus);
router.get('/payroll/:id/export/bank-csv', requirePermission('payroll', 'export'), hrController.exportPayrollBankCsv);
router.get('/payroll/:id/export/tax-pension', requirePermission('payroll', 'export'), hrController.exportPayrollTaxPensionSummary);

module.exports = router;
