export type EmploymentStatus = 'PROBATION' | 'ACTIVE' | 'ON_LEAVE' | 'SUSPENDED' | 'TERMINATED';
export type ContractType = 'INDEFINITE' | 'FIXED_TERM' | 'SEASONAL';
export type LeaveType = 'ANNUAL' | 'SICK' | 'MATERNITY' | 'PATERNITY' | 'MARRIAGE' | 'BEREAVEMENT' | 'UNPAID';

export interface HrDepartment {
  id: string;
  code: string;
  name: string;
  employeeCount?: number;
}

export interface HrJobRole {
  id: string;
  departmentId: string;
  roleName: string;
  baseSalaryMin: number;
  baseSalaryMax: number;
  isServiceChargeEligible: boolean;
  serviceChargeWeight: number;
  department?: { id: string; name: string; code: string };
}

export interface HrEmployeeDocument {
  id: string;
  documentType: 'ID_CARD' | 'FOOD_HANDLER_HEALTH_CERT' | 'POLICE_CLEARANCE' | 'GUARANTOR_FORM' | 'CONTRACT';
  fileUrl: string;
  issueDate?: string | null;
  expiryDate?: string | null;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'EXPIRED';
  notes?: string | null;
}

export interface HrDisciplinaryRecord {
  id: string;
  incidentDate: string;
  actionType: 'VERBAL_WARNING' | 'WRITTEN_WARNING' | 'FINAL_WARNING' | 'SUSPENSION' | 'TERMINATION';
  description: string;
  documentUrl?: string | null;
  issuedBy?: string | null;
}

export interface HrLeaveBalance {
  year: number;
  annualEntitledDays: number;
  annualUsedDays: number;
  sickDaysUsed12m: number;
}

export interface HrEmployee {
  id: string;
  employeeCode: string;
  userId?: string | null;
  fullName: string;
  gender?: string | null;
  dateOfBirth?: string | null;
  phoneNumber: string;
  email?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  faydaId?: string | null;
  kebeleId?: string | null;
  tinNumber?: string | null;
  pensionNumber?: string | null;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  departmentId: string;
  roleId: string;
  hireDate: string;
  contractType: ContractType;
  contractEndDate?: string | null;
  probationEndDate?: string | null;
  employmentStatus: EmploymentStatus;
  basicSalary: number;
  transportAllowance: number;
  housingAllowance: number;
  positionAllowance: number;
  department: { id: string; name: string; code: string };
  role: HrJobRole;
  user?: { id: string; name: string; email: string; role: string; isActive: boolean } | null;
  documents?: HrEmployeeDocument[];
  leaveBalances?: HrLeaveBalance[];
  disciplinaryRecords?: HrDisciplinaryRecord[];
}

export interface HrOverviewData {
  todayDual: { gregorian: string; ethiopian: string };
  kpis: {
    totalActiveStaff: number;
    currentlyOnDuty: number;
    pendingLeaveRequests: number;
    expiringDocumentsCount: number;
    expiringContractsCount: number;
    probationEndingSoonCount: number;
  };
  alerts: {
    probationEndingSoon: HrEmployee[];
    expiringDocuments: Array<
      HrEmployeeDocument & {
        employee: { id: string; fullName: string; employeeCode: string; department: { name: string } };
      }
    >;
    expiringContracts: HrEmployee[];
  };
}

export interface ShiftTemplate {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  isNightShift: boolean;
}

export interface ShiftRosterEntry {
  id: string;
  employeeId: string;
  shiftTemplateId: string;
  dutyDate: string;
  isWeeklyRestDay: boolean;
  status: string;
  shiftTemplate: ShiftTemplate;
  employee: { id: string; fullName: string; employeeCode: string; department: { id: string; name: string; code: string } };
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  clockInAt: string;
  clockOutAt?: string | null;
  clockInMethod: string;
  regularHours: number;
  dayOvertimeHours: number;
  nightOvertimeHours: number;
  restDayHours: number;
  holidayHours: number;
  excessDailyOtFlag: boolean;
  excessWeeklyOtFlag: boolean;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  employee: { id: string; fullName: string; employeeCode: string; department: { id: string; name: string; code: string } };
  roster?: { shiftTemplate?: ShiftTemplate | null } | null;
}

export interface PublicHolidayItem {
  id: string;
  date: string;
  name: string;
  isPaid: boolean;
  dateDual: { gregorian: string; ethiopian: string };
}

export interface HrLeaveRequest {
  id: string;
  employeeId: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  workingDaysCount: number;
  payPercentage: number;
  reason: string;
  attachmentUrl?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  approvedBy?: string | null;
  employee: {
    id: string;
    fullName: string;
    employeeCode: string;
    department: { id: string; name: string };
    leaveBalances?: HrLeaveBalance[];
  };
}

export interface PayslipItem {
  id: string;
  employeeId: string;
  basicSalary: number;
  regularHours: number;
  overtimePay: number;
  serviceChargeShare: number;
  taxableAllowances: number;
  nonTaxableAllowances: number;
  grossPay: number;
  taxableIncome: number;
  incomeTaxPaye: number;
  employeePension7Pct: number;
  employerPension11Pct: number;
  otherDeductions: number;
  netPay: number;
  paymentStatus: string;
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
    bankName?: string | null;
    bankAccountNumber?: string | null;
    tinNumber?: string | null;
    pensionNumber?: string | null;
    department: { name: string; code: string };
    role: { roleName: string };
  };
}

export interface PayrollRunItem {
  id: string;
  month: number;
  year: number;
  periodStart: string;
  periodEnd: string;
  totalServiceChargePool: number;
  serviceChargeEligibilityCount: number;
  status: 'DRAFT' | 'REVIEW' | 'FINALIZED' | 'PAID';
  payslips: PayslipItem[];
}
