import React, { useState, useMemo } from 'react';
import {
  Clock,
  CheckCircle,
  AlertTriangle,
  Calendar,
  LogIn,
  LogOut,
  Plus,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatDualDateDisplay } from '../../utils/ethiopianCalendar';
import {
  HrEmployee,
  ShiftTemplate,
  ShiftRosterEntry,
  AttendanceRecord,
  PublicHolidayItem,
} from './types';

interface HrRosterAttendanceTabProps {
  employees: HrEmployee[];
  shiftTemplates: ShiftTemplate[];
  rosters: ShiftRosterEntry[];
  attendanceLogs: AttendanceRecord[];
  holidays: PublicHolidayItem[];
  weekDates: string[];
  onRefresh: () => void;
}

export const HrRosterAttendanceTab: React.FC<HrRosterAttendanceTabProps> = ({
  employees,
  shiftTemplates,
  rosters,
  attendanceLogs,
  holidays,
  weekDates,
  onRefresh,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [assignForm, setAssignForm] = useState({
    employeeId: employees[0]?.id || '',
    shiftTemplateId: shiftTemplates[0]?.id || '',
    dutyDate: weekDates[0] || new Date().toISOString().slice(0, 10),
    isWeeklyRestDay: false,
  });
  const [clockEmpId, setClockEmpId] = useState(employees[0]?.id || '');
  const [holidayForm, setHolidayForm] = useState({ date: '', name: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const rosterLookup = useMemo(() => {
    const map = new Map<string, ShiftRosterEntry>();
    for (const r of rosters) {
      map.set(`${r.employeeId}__${r.dutyDate.slice(0, 10)}`, r);
    }
    return map;
  }, [rosters]);

  const activeEmployees = employees.filter((e) => !['SUSPENDED', 'TERMINATED'].includes(e.employmentStatus));

  const handleAssignRoster = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await apiRequest('/api/hr/rosters', {
        method: 'POST',
        body: {
          employeeId: assignForm.employeeId || activeEmployees[0]?.id,
          shiftTemplateId: assignForm.shiftTemplateId || shiftTemplates[0]?.id,
          dutyDate: assignForm.dutyDate,
          isWeeklyRestDay: assignForm.isWeeklyRestDay,
        },
      });
      setMsg('Shift roster updated.');
      onRefresh();
    } catch (err: any) {
      setMsg(err?.message || 'Failed to update roster');
    } finally {
      setBusy(false);
    }
  };

  const handleClockIn = async () => {
    const empId = clockEmpId || activeEmployees[0]?.id;
    if (!empId) return;
    setBusy(true);
    setMsg(null);
    try {
      await apiRequest('/api/hr/attendance/clock-in', {
        method: 'POST',
        body: { employeeId: empId, clockInMethod: 'ADMIN_MANUAL' },
      });
      setMsg('Employee clocked in.');
      onRefresh();
    } catch (err: any) {
      setMsg(err?.message || 'Clock-in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleClockOut = async (attendanceId: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await apiRequest('/api/hr/attendance/clock-out', {
        method: 'POST',
        body: { attendanceId },
      });
      setMsg('Clocked out & Ethiopian statutory overtime calculated.');
      onRefresh();
    } catch (err: any) {
      setMsg(err?.message || 'Clock-out failed');
    } finally {
      setBusy(false);
    }
  };

  const handleBulkApprove = async (ids?: string[]) => {
    const target = ids || selectedIds;
    if (target.length === 0) return;
    setBusy(true);
    try {
      await apiRequest('/api/hr/attendance/approve', {
        method: 'PATCH',
        body: { attendanceIds: target, approvalStatus: 'APPROVED' },
      });
      setSelectedIds([]);
      onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holidayForm.date || !holidayForm.name) return;
    setBusy(true);
    try {
      await apiRequest('/api/hr/holidays', {
        method: 'POST',
        body: { ...holidayForm, isPaid: true },
      });
      setHolidayForm({ date: '', name: '' });
      onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {msg && (
        <div className="p-3 rounded-lg bg-[#C26D1F]/15 border border-[#C26D1F]/35 text-[#C26D1F]">
          {msg}
        </div>
      )}

      {/* 24/7 Weekly Shift Roster Grid */}
      <div className="bg-white border border-[#162436]/15 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#C26D1F]" />
              24/7 Hotel Shift Roster (Morning | Evening | Night)
            </h3>
            <p className="text-[11px] text-[#475569]">
              Labour Proclamation No. 1156/2019: 8h/day, 48h/week standard + Weekly Rest Day tracking.
            </p>
          </div>

          <form onSubmit={handleAssignRoster} className="flex flex-wrap items-center gap-2">
            <select
              value={assignForm.employeeId || activeEmployees[0]?.id || ''}
              onChange={(e) => setAssignForm({ ...assignForm, employeeId: e.target.value })}
              className="bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-2.5 py-1.5 text-[#0F172A]"
            >
              {activeEmployees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName} ({e.department.name})
                </option>
              ))}
            </select>
            <select
              value={assignForm.shiftTemplateId || shiftTemplates[0]?.id || ''}
              onChange={(e) => setAssignForm({ ...assignForm, shiftTemplateId: e.target.value })}
              className="bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-2.5 py-1.5 text-[#0F172A]"
            >
              {shiftTemplates.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name} ({st.startTime}-{st.endTime})
                </option>
              ))}
            </select>
            <input
              type="date"
              value={assignForm.dutyDate}
              onChange={(e) => setAssignForm({ ...assignForm, dutyDate: e.target.value })}
              className="bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-2.5 py-1.5 text-[#0F172A]"
            />
            <label className="flex items-center gap-1.5 text-[#162436] px-2">
              <input
                type="checkbox"
                checked={assignForm.isWeeklyRestDay}
                onChange={(e) => setAssignForm({ ...assignForm, isWeeklyRestDay: e.target.checked })}
                className="accent-amber-500"
              />
              Rest Day
            </label>
            <button
              type="submit"
              disabled={busy}
              className="px-3 py-1.5 rounded-lg bg-[#C26D1F] hover:bg-[#162436] hover:text-white text-[#0F172A] font-bold cursor-pointer"
            >
              Assign Shift
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#F4F6F9] text-[#475569] border-b border-[#162436]/15">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Staff / Department</th>
                {weekDates.map((d) => {
                  const dual = formatDualDateDisplay(d);
                  return (
                    <th key={d} className="py-2.5 px-2 font-semibold text-center min-w-[110px]">
                      <div className="text-[#0F172A]">{d.slice(5)}</div>
                      <div className="text-[9px] text-[#C26D1F]/80">{dual.ethiopian.split(' E.C.')[0]}</div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#162436]/10">
              {activeEmployees.map((emp) => (
                <tr key={emp.id} className="hover:bg-[#F4F6F9]">
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-[#0F172A]">{emp.fullName}</div>
                    <div className="text-[10px] text-[#475569]">{emp.department.name}</div>
                  </td>
                  {weekDates.map((d) => {
                    const entry = rosterLookup.get(`${emp.id}__${d}`);
                    return (
                      <td key={d} className="py-2 px-2 text-center">
                        {entry ? (
                          <span
                            className={`inline-block px-2 py-1 rounded text-[10px] font-semibold border ${
                              entry.isWeeklyRestDay
                                ? 'bg-[#F4F6F9] border-[#162436]/20 text-[#475569]'
                                : entry.shiftTemplate.isNightShift
                                  ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-300'
                                  : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700'
                            }`}
                          >
                            {entry.isWeeklyRestDay
                              ? 'OFF (Rest)'
                              : `${entry.shiftTemplate.name.split(' ')[0]} ${entry.shiftTemplate.startTime}`}
                          </span>
                        ) : (
                          <span className="text-[#475569]">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Attendance & Overtime Approval Table */}
      <div className="bg-white border border-[#162436]/15 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#274060]" />
              Attendance &amp; Ethiopian Overtime Tiers (1.5x / 1.75x / 2.0x / 2.5x)
            </h3>
            <p className="text-[11px] text-[#475569]">
              Automatic Day OT (06–22), Night OT (22–06), Weekly Rest Day &amp; Holiday classification with 4h/day &amp; 12h/wk limit alerts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={clockEmpId || activeEmployees[0]?.id || ''}
              onChange={(e) => setClockEmpId(e.target.value)}
              className="bg-[#F4F6F9] border border-[#162436]/20 rounded-lg px-2.5 py-1.5 text-[#0F172A]"
            >
              {activeEmployees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={busy}
              onClick={handleClockIn}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" /> Clock In
            </button>
            {selectedIds.length > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleBulkApprove()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-400 text-white font-bold cursor-pointer"
              >
                <CheckCircle className="w-3.5 h-3.5" /> Approve ({selectedIds.length})
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#F4F6F9] text-[#475569] border-b border-[#162436]/15">
              <tr>
                <th className="py-2.5 px-3 w-8"></th>
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">Clock In / Out</th>
                <th className="py-2.5 px-3">Reg (8h)</th>
                <th className="py-2.5 px-3">Day OT (1.5x)</th>
                <th className="py-2.5 px-3">Night OT (1.75x)</th>
                <th className="py-2.5 px-3">Rest / Hol (2.0x/2.5x)</th>
                <th className="py-2.5 px-3">Status &amp; Flags</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#162436]/10">
              {attendanceLogs.map((log) => (
                <tr key={log.id} className="hover:bg-[#F4F6F9]">
                  <td className="py-2.5 px-3">
                    {log.approvalStatus === 'PENDING' && log.clockOutAt && (
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(log.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, log.id] : prev.filter((x) => x !== log.id)
                          )
                        }
                        className="accent-amber-500"
                      />
                    )}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-[#0F172A]">{log.employee.fullName}</div>
                    <div className="text-[10px] text-[#475569]">{log.employee.department.name}</div>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">
                    <div className="text-emerald-700">{new Date(log.clockInAt).toLocaleString()}</div>
                    <div className="text-[#475569]">
                      {log.clockOutAt ? new Date(log.clockOutAt).toLocaleString() : 'ON DUTY NOW'}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[#0F172A]">{log.regularHours}h</td>
                  <td className="py-2.5 px-3 font-mono text-[#C26D1F]">{log.dayOvertimeHours}h</td>
                  <td className="py-2.5 px-3 font-mono text-indigo-300">{log.nightOvertimeHours}h</td>
                  <td className="py-2.5 px-3 font-mono text-purple-700">
                    {log.restDayHours}h / {log.holidayHours}h
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                        log.approvalStatus === 'APPROVED'
                          ? 'bg-emerald-500/15 text-emerald-700'
                          : 'bg-[#C26D1F]/15 text-[#C26D1F]'
                      }`}
                    >
                      {log.approvalStatus}
                    </span>
                    {(log.excessDailyOtFlag || log.excessWeeklyOtFlag) && (
                      <span className="ml-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-500/15 text-red-700 text-[10px]">
                        <AlertTriangle className="w-2.5 h-2.5" /> OT Limit
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right space-x-2">
                    {!log.clockOutAt ? (
                      <button
                        type="button"
                        onClick={() => handleClockOut(log.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer"
                      >
                        <LogOut className="w-3 h-3" /> Clock Out
                      </button>
                    ) : log.approvalStatus === 'PENDING' ? (
                      <button
                        type="button"
                        onClick={() => handleBulkApprove([log.id])}
                        className="px-2.5 py-1 rounded bg-blue-500 hover:bg-blue-400 text-white font-bold cursor-pointer"
                      >
                        Approve
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ethiopian Public Holidays Table */}
      <div className="bg-white border border-[#162436]/15 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-[#0F172A]">Ethiopian Paid Public Holidays (2.5x Rate on Work)</h3>
          <form onSubmit={handleAddHoliday} className="flex items-center gap-2">
            <input
              type="date"
              value={holidayForm.date}
              onChange={(e) => setHolidayForm({ ...holidayForm, date: e.target.value })}
              className="bg-[#F4F6F9] border border-[#162436]/20 rounded px-2.5 py-1 text-[#0F172A]"
            />
            <input
              type="text"
              placeholder="Holiday Name"
              value={holidayForm.name}
              onChange={(e) => setHolidayForm({ ...holidayForm, name: e.target.value })}
              className="bg-[#F4F6F9] border border-[#162436]/20 rounded px-2.5 py-1 text-[#0F172A]"
            />
            <button type="submit" className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#F4F6F9] hover:bg-[#162436]/10 text-[#C26D1F] font-semibold cursor-pointer">
              <Plus className="w-3 h-3" /> Add
            </button>
          </form>
        </div>
        <div className="flex flex-wrap gap-2">
          {holidays.map((h) => (
            <div key={h.id} className="px-3 py-1.5 rounded-lg bg-[#F4F6F9] border border-[#162436]/15 text-[11px]">
              <span className="font-bold text-[#0F172A]">{h.name}</span>
              <span className="text-[#475569] ml-2 font-mono">{h.dateDual.gregorian}</span>
              <span className="text-[#C26D1F] ml-1.5">({h.dateDual.ethiopian})</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
