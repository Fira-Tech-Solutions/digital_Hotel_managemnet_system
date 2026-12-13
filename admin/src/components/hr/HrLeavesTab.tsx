import React, { useState, useMemo } from 'react';
import { Calendar, CheckCircle, XCircle, Plus, Loader2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatDualDateDisplay } from '../../utils/ethiopianCalendar';
import { HrEmployee, HrLeaveRequest, LeaveType } from './types';

interface HrLeavesTabProps {
  employees: HrEmployee[];
  leaves: HrLeaveRequest[];
  onRefresh: () => void;
}

export const HrLeavesTab: React.FC<HrLeavesTabProps> = ({ employees, leaves, onRefresh }) => {
  const [form, setForm] = useState({
    employeeId: employees[0]?.id || '',
    leaveType: 'ANNUAL' as LeaveType,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    reason: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const approvedLeaves = useMemo(
    () => leaves.filter((l) => l.status === 'APPROVED'),
    [leaves]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest('/api/hr/leaves', {
        method: 'POST',
        body: {
          ...form,
          employeeId: form.employeeId || employees[0]?.id,
        },
      });
      setForm({ ...form, reason: '' });
      onRefresh();
    } catch (err: any) {
      setError(err?.message || 'Leave request failed validation');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecision = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    setSubmitting(true);
    try {
      await apiRequest(`/api/hr/leaves/${id}/decision`, {
        method: 'PATCH',
        body: { status },
      });
      onRefresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Submit Leave Request */}
      <div className="bg-[#16191F] border border-slate-800 rounded-xl p-4 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-white">Submit Statutory Leave Request</h3>
          <p className="text-[11px] text-slate-400">
            Labour Proc. 1156/2019: Annual (16+ working days), Sick (Days 1–30: 100%, 31–90: 50%, 91–180: 0%), Maternity (120d), Paternity (3d).
          </p>
        </div>

        {error && (
          <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid sm:grid-cols-6 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className="block text-slate-400 mb-1">Employee</label>
            <select
              value={form.employeeId || employees[0]?.id || ''}
              onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
              className="w-full bg-[#0F1114] border border-slate-700 rounded-lg px-3 py-2 text-white"
            >
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName} ({e.department.name})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Leave Type</label>
            <select
              value={form.leaveType}
              onChange={(e) => setForm({ ...form, leaveType: e.target.value as LeaveType })}
              className="w-full bg-[#0F1114] border border-slate-700 rounded-lg px-3 py-2 text-white"
            >
              <option value="ANNUAL">Annual</option>
              <option value="SICK">Sick</option>
              <option value="MATERNITY">Maternity (120d)</option>
              <option value="PATERNITY">Paternity (3d)</option>
              <option value="MARRIAGE">Marriage (3d)</option>
              <option value="BEREAVEMENT">Bereavement (3d)</option>
              <option value="UNPAID">Unpaid</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Start Date</label>
            <input
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className="w-full bg-[#0F1114] border border-slate-700 rounded-lg px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">End Date</label>
            <input
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              className="w-full bg-[#0F1114] border border-slate-700 rounded-lg px-3 py-2 text-white"
            />
          </div>
          <div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Submit
            </button>
          </div>
          <div className="sm:col-span-6">
            <input
              required
              type="text"
              placeholder="Leave reason or medical certificate note..."
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              className="w-full bg-[#0F1114] border border-slate-700 rounded-lg px-3 py-2 text-white"
            />
          </div>
        </form>
      </div>

      {/* Approved Leave Calendar Coverage Strip */}
      <div className="bg-[#16191F] border border-slate-800 rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Calendar className="w-4 h-4 text-blue-400" />
          Approved Leave Schedule (Department Understaffing Guard)
        </h3>
        {approvedLeaves.length === 0 ? (
          <p className="text-slate-500">No approved leaves scheduled yet.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {approvedLeaves.map((lv) => (
              <div key={lv.id} className="p-3 rounded-lg bg-[#121417] border border-blue-500/20">
                <div className="flex justify-between font-bold text-white">
                  <span>{lv.employee.fullName}</span>
                  <span className="text-blue-300">{lv.leaveType}</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {lv.employee.department.name} • {lv.workingDaysCount}d @ {lv.payPercentage}% pay
                </div>
                <div className="text-[10px] text-amber-300/80 font-mono mt-1">
                  {formatDualDateDisplay(lv.startDate).gregorian} → {formatDualDateDisplay(lv.endDate).gregorian} ({formatDualDateDisplay(lv.startDate).ethiopian})
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Approval Queue */}
      <div className="bg-[#16191F] border border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[#121417] text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-3 px-4">Employee &amp; Dept</th>
              <th className="py-3 px-4">Type &amp; Duration</th>
              <th className="py-3 px-4">Remaining Balance</th>
              <th className="py-3 px-4">Pay Tier</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {leaves.map((lv) => {
              const bal = lv.employee.leaveBalances?.[0];
              const remAnnual = bal ? Number(bal.annualEntitledDays) - Number(bal.annualUsedDays) : '—';
              return (
                <tr key={lv.id} className="hover:bg-slate-800/30">
                  <td className="py-3 px-4">
                    <div className="font-bold text-white">{lv.employee.fullName}</div>
                    <div className="text-[11px] text-slate-400">{lv.employee.department.name}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-amber-300">
                      {lv.leaveType} ({lv.workingDaysCount} days)
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      {lv.startDate.slice(0, 10)} → {lv.endDate.slice(0, 10)}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-200">
                    Annual: {remAnnual}d • Sick 12m: {bal?.sickDaysUsed12m ?? 0}d
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 font-mono font-bold">
                      {lv.payPercentage}% Pay
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        lv.status === 'APPROVED'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : lv.status === 'REJECTED'
                            ? 'bg-red-500/15 text-red-300'
                            : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {lv.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right space-x-2">
                    {lv.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDecision(lv.id, 'APPROVED')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer"
                        >
                          <CheckCircle className="w-3 h-3" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDecision(lv.id, 'REJECTED')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-500/20 border border-red-500/30 text-red-300 font-bold cursor-pointer"
                        >
                          <XCircle className="w-3 h-3" /> Reject
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
