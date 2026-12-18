import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Users,
  Clock,
  Calendar,
  Banknote,
  LayoutDashboard,
  RefreshCw,
  AlertTriangle,
  FileWarning,
  ShieldCheck,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { formatDualDateDisplay } from '../utils/ethiopianCalendar';
import {
  HrOverviewData,
  HrDepartment,
  HrJobRole,
  HrEmployee,
  ShiftTemplate,
  ShiftRosterEntry,
  AttendanceRecord,
  PublicHolidayItem,
  HrLeaveRequest,
  PayrollRunItem,
} from './hr/types';
import { HrDirectoryTab } from './hr/HrDirectoryTab';
import { HrRosterAttendanceTab } from './hr/HrRosterAttendanceTab';
import { HrLeavesTab } from './hr/HrLeavesTab';
import { HrPayrollTab } from './hr/HrPayrollTab';

type HrTab = 'overview' | 'employees' | 'roster' | 'leaves' | 'payroll';

export const HrPayrollScreen: React.FC = () => {
  const { hasPermission } = useAuth();
  const canReadHr = hasPermission('hr', 'read');
  const canReadPayroll = hasPermission('payroll', 'read');

  const [activeTab, setActiveTab] = useState<HrTab>(canReadHr ? 'overview' : 'payroll');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<HrOverviewData | null>(null);
  const [departments, setDepartments] = useState<HrDepartment[]>([]);
  const [jobRoles, setJobRoles] = useState<HrJobRole[]>([]);
  const [employees, setEmployees] = useState<HrEmployee[]>([]);
  const [shiftTemplates, setShiftTemplates] = useState<ShiftTemplate[]>([]);
  const [rosters, setRosters] = useState<ShiftRosterEntry[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceRecord[]>([]);
  const [holidays, setHolidays] = useState<PublicHolidayItem[]>([]);
  const [leaves, setLeaves] = useState<HrLeaveRequest[]>([]);
  const [payrollRuns, setPayrollRuns] = useState<PayrollRunItem[]>([]);
  const [rbacRoles, setRbacRoles] = useState<string[]>([
    'RECEPTIONIST',
    'HOUSEKEEPING_MANAGER',
    'FB_MANAGER',
    'KITCHEN_SUPERVISOR',
    'FINANCE_MANAGER',
    'HR_MANAGER',
    'DEPARTMENT_HEAD',
  ]);

  const weekDates = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today.getTime() + i * 86400000);
      return d.toISOString().slice(0, 10);
    });
  }, []);

  const fetchHrData = useCallback(async () => {
    setLoading(true);
    try {
      const requests: Promise<unknown>[] = [];

      if (canReadHr) {
        requests.push(
          apiRequest<HrOverviewData>('/api/hr/overview').then(setOverview).catch(() => {}),
          apiRequest<{ departments: HrDepartment[]; jobRoles: HrJobRole[] }>('/api/hr/departments')
            .then((d) => {
              setDepartments(d.departments);
              setJobRoles(d.jobRoles);
            })
            .catch(() => {}),
          apiRequest<HrEmployee[]>('/api/hr/employees').then(setEmployees).catch(() => {}),
          apiRequest<ShiftTemplate[]>('/api/hr/shift-templates').then(setShiftTemplates).catch(() => {}),
          apiRequest<ShiftRosterEntry[]>(
            `/api/hr/rosters?startDate=${weekDates[0]}&endDate=${weekDates[6]}`
          )
            .then(setRosters)
            .catch(() => {}),
          apiRequest<AttendanceRecord[]>('/api/hr/attendance').then(setAttendanceLogs).catch(() => {}),
          apiRequest<PublicHolidayItem[]>('/api/hr/holidays').then(setHolidays).catch(() => {}),
          apiRequest<HrLeaveRequest[]>('/api/hr/leaves').then(setLeaves).catch(() => {}),
          apiRequest<Array<{ name: string }>>('/api/admin/auth/roles')
            .then((roles) => {
              if (Array.isArray(roles) && roles.length > 0) {
                setRbacRoles(roles.map((r) => r.name));
              }
            })
            .catch(() => {})
        );
      }

      if (canReadPayroll) {
        requests.push(
          apiRequest<PayrollRunItem[]>('/api/hr/payroll').then(setPayrollRuns).catch(() => {})
        );
      }

      await Promise.all(requests);
    } finally {
      setLoading(false);
    }
  }, [canReadHr, canReadPayroll, weekDates]);

  useEffect(() => {
    fetchHrData();
  }, [fetchHrData]);

  const dualToday = overview?.todayDual || formatDualDateDisplay(new Date());

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#F4F6F9] text-[#162436]">
      {/* Header & Tabs */}
      <div className="px-6 py-4 bg-white border-b border-[#162436]/15 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-base font-bold text-[#162436]">
            Ethiopian Human Resource Management &amp; Payroll
          </h1>
          <p className="text-[11px] text-[#475569] mt-0.5 font-mono">
            {dualToday.gregorian} | <span className="text-[#C26D1F]">{dualToday.ethiopian}</span> | Labour Proc. 1156/2019 &amp; Tax Proc. 1395/2025
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-[#F4F6F9] p-1 rounded-xl border border-[#162436]/15">
            {[
              canReadHr && { id: 'overview' as HrTab, label: 'Overview', icon: LayoutDashboard },
              canReadHr && { id: 'employees' as HrTab, label: 'Employees', icon: Users },
              canReadHr && { id: 'roster' as HrTab, label: 'Shifts & Attendance', icon: Clock },
              canReadHr && { id: 'leaves' as HrTab, label: 'Leave Center', icon: Calendar },
              canReadPayroll && { id: 'payroll' as HrTab, label: 'Payroll & 10% Pool', icon: Banknote },
            ]
              .filter(Boolean)
              .map((tab: any) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-[#C26D1F] text-white shadow'
                        : 'text-[#475569] hover:text-[#162436]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
          </div>

          <button
            type="button"
            onClick={fetchHrData}
            className={`p-2 rounded-lg bg-[#F4F6F9] border border-[#162436]/20 hover:bg-[#162436]/10 text-[#162436] cursor-pointer ${
              loading ? 'animate-spin' : ''
            }`}
            title="Refresh HR & Payroll Data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {activeTab === 'overview' && overview && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { label: 'Total Active Staff', val: overview.kpis.totalActiveStaff, color: 'text-[#162436]', border: 'border-[#162436]/15' },
                { label: 'Currently On-Duty', val: overview.kpis.currentlyOnDuty, color: 'text-[#274060]', border: 'border-emerald-500/25' },
                { label: 'Pending Leaves', val: overview.kpis.pendingLeaveRequests, color: 'text-[#C26D1F]', border: 'border-amber-500/25' },
                { label: 'Expiring Docs / Contracts', val: overview.kpis.expiringDocumentsCount + overview.kpis.expiringContractsCount, color: 'text-orange-400', border: 'border-orange-500/25' },
                { label: 'Probation Ending (<15d)', val: overview.kpis.probationEndingSoonCount, color: 'text-blue-700', border: 'border-blue-500/25' },
              ].map((k) => (
                <div key={k.label} className={`p-4 rounded-xl bg-white border ${k.border}`}>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569] block">
                    {k.label}
                  </span>
                  <span className={`text-2xl font-extrabold font-mono mt-1.5 block ${k.color}`}>
                    {k.val}
                  </span>
                </div>
              ))}
            </div>

            {/* Alerts Grid */}
            <div className="grid lg:grid-cols-2 gap-6 text-xs">
              <div className="bg-white border border-[#162436]/15 rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#162436] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-700" />
                  60-Working-Day Probation Alerts (&lt;15 days)
                </h3>
                {overview.alerts.probationEndingSoon.length === 0 ? (
                  <p className="text-[#475569]">No employees reaching end of probation in the next 15 days.</p>
                ) : (
                  overview.alerts.probationEndingSoon.map((e) => (
                    <div key={e.id} className="p-3 rounded-lg bg-[#F4F6F9] border border-[#162436]/15 flex justify-between">
                      <div>
                        <span className="font-bold text-[#162436]">{e.fullName}</span>
                        <span className="text-[#475569] block">{e.department.name} | {e.role.roleName}</span>
                      </div>
                      <span className="text-[#C26D1F] font-mono">
                        {e.probationEndDate ? formatDualDateDisplay(e.probationEndDate).gregorian : '—'}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="bg-white border border-[#162436]/15 rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#162436] flex items-center gap-2">
                  <FileWarning className="w-4 h-4 text-orange-400" />
                  Expiring Health Certificates &amp; Fixed Contracts
                </h3>
                {overview.alerts.expiringDocuments.length === 0 && overview.alerts.expiringContracts.length === 0 ? (
                  <p className="text-[#475569]">All food-handler certificates, IDs, and contracts are up to date.</p>
                ) : (
                  <div className="space-y-2">
                    {overview.alerts.expiringDocuments.map((d) => (
                      <div key={d.id} className="p-3 rounded-lg bg-[#F4F6F9] border border-orange-500/20 flex justify-between">
                        <div>
                          <span className="font-bold text-[#162436]">{d.employee.fullName}</span>
                          <span className="text-orange-300 block">{d.documentType.replace(/_/g, ' ')}</span>
                        </div>
                        <span className="font-mono text-[#162436]">{d.expiryDate?.slice(0, 10)}</span>
                      </div>
                    ))}
                    {overview.alerts.expiringContracts.map((c) => (
                      <div key={c.id} className="p-3 rounded-lg bg-[#F4F6F9] border border-[#C26D1F]/35 flex justify-between">
                        <div>
                          <span className="font-bold text-[#162436]">{c.fullName}</span>
                          <span className="text-[#C26D1F] block">Fixed/Seasonal Contract Expiring</span>
                        </div>
                        <span className="font-mono text-[#162436]">{c.contractEndDate?.slice(0, 10)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'employees' && (
          <HrDirectoryTab
            employees={employees}
            departments={departments}
            jobRoles={jobRoles}
            availableRbacRoles={rbacRoles}
            onRefresh={fetchHrData}
          />
        )}

        {activeTab === 'roster' && (
          <HrRosterAttendanceTab
            employees={employees}
            shiftTemplates={shiftTemplates}
            rosters={rosters}
            attendanceLogs={attendanceLogs}
            holidays={holidays}
            weekDates={weekDates}
            onRefresh={fetchHrData}
          />
        )}

        {activeTab === 'leaves' && (
          <HrLeavesTab employees={employees} leaves={leaves} onRefresh={fetchHrData} />
        )}

        {activeTab === 'payroll' && <HrPayrollTab runs={payrollRuns} onRefresh={fetchHrData} />}
      </div>
    </div>
  );
};
