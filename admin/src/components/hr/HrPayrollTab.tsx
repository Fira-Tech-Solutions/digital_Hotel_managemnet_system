import React, { useState, useEffect, useCallback } from 'react';
import {
  Banknote,
  Download,
  FileText,
  Printer,
  CheckCircle,
  Loader2,
  X,
} from 'lucide-react';
import { apiRequest, getAuthToken } from '../../lib/api';
import { formatDualDateDisplay, formatETB } from '../../utils/ethiopianCalendar';
import { PayrollRunItem, PayslipItem } from './types';

interface HrPayrollTabProps {
  runs: PayrollRunItem[];
  onRefresh: () => void;
}

interface PoolPreview {
  month: number;
  year: number;
  posServiceChargePool: number;
  bookingServiceChargePool: number;
  totalServiceChargePool: number;
  eligibleEmployeesCount: number;
  perEmployeeShareEstimate: number;
}

export const HrPayrollTab: React.FC<HrPayrollTabProps> = ({ runs, onRefresh }) => {
  const now = new Date();
  const [month, setMonth] = useState(now.getUTCMonth() + 1);
  const [year, setYear] = useState(now.getUTCFullYear());
  const [poolPreview, setPoolPreview] = useState<PoolPreview | null>(null);
  const [manualOverride, setManualOverride] = useState('');
  const [generating, setGenerating] = useState(false);
  const [selectedRunId, setSelectedRunId] = useState<string>(runs[0]?.id || '');
  const [activePayslip, setActivePayslip] = useState<PayslipItem | null>(null);
  const [taxSummary, setTaxSummary] = useState<any | null>(null);

  const fetchPoolPreview = useCallback(async () => {
    try {
      const data = await apiRequest<PoolPreview>(
        `/api/hr/payroll/preview-pool?month=${month}&year=${year}`
      );
      setPoolPreview(data);
    } catch {
      // ignore
    }
  }, [month, year]);

  useEffect(() => {
    fetchPoolPreview();
  }, [fetchPoolPreview]);

  useEffect(() => {
    if (!selectedRunId && runs.length > 0) {
      setSelectedRunId(runs[0].id);
    }
  }, [runs, selectedRunId]);

  const activeRun = runs.find((r) => r.id === selectedRunId) || runs[0] || null;

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const created = await apiRequest<PayrollRunItem>('/api/hr/payroll/generate', {
        method: 'POST',
        body: {
          month,
          year,
          manualServiceChargeOverride: manualOverride ? Number(manualOverride) : undefined,
        },
      });
      setSelectedRunId(created.id);
      onRefresh();
    } finally {
      setGenerating(false);
    }
  };

  const handleStatusUpdate = async (id: string, status: 'FINALIZED' | 'PAID') => {
    setGenerating(true);
    try {
      await apiRequest(`/api/hr/payroll/${id}/status`, {
        method: 'PATCH',
        body: { status },
      });
      onRefresh();
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadBankCsv = async (run: PayrollRunItem) => {
    const token = getAuthToken();
    const res = await fetch(`/api/hr/payroll/${run.id}/export/bank-csv`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const text = await res.text();
    const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ethiopia-bank-payroll-${run.year}-${String(run.month).padStart(2, '0')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenTaxSummary = async (runId: string) => {
    const data = await apiRequest<any>(`/api/hr/payroll/${runId}/export/tax-pension`);
    setTaxSummary(data);
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Step 1: Select Period & Auto-Pulled 10% Service Charge Pool */}
      <div className="bg-white border border-[#3D4F24]/15 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-[#1F2912] flex items-center gap-2">
              <Banknote className="w-4 h-4 text-[#C27B0E]" />
              Step 1 — Monthly Payroll Period &amp; 10% Service Charge Pool
            </h3>
            <p className="text-[11px] text-[#5A634A]">
              Auto-aggregates completed Bookings &amp; POS Dining 10% Service Charge and computes Ethiopian PAYE (Proc. 1395/2025) &amp; 7%/11% Pension (Proc. 1268/2022).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="bg-[#F4F5F2] border border-[#3D4F24]/20 rounded-lg px-3 py-2 text-[#1F2912]"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  Month {m}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-24 bg-[#F4F5F2] border border-[#3D4F24]/20 rounded-lg px-3 py-2 text-[#1F2912] font-mono"
            />
            <input
              type="number"
              placeholder="Pool Override (optional)"
              value={manualOverride}
              onChange={(e) => setManualOverride(e.target.value)}
              className="w-44 bg-[#F4F5F2] border border-[#3D4F24]/20 rounded-lg px-3 py-2 text-[#1F2912] font-mono"
            />
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white text-[#1F2912] font-bold cursor-pointer"
            >
              {generating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Generate / Recalculate Payroll
            </button>
          </div>
        </div>

        {poolPreview && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div className="p-3 rounded-lg bg-[#F4F5F2] border border-[#3D4F24]/15">
              <span className="text-[#5A634A] text-[11px] block">POS Dining Service Charge</span>
              <span className="text-[#1F2912] font-bold font-mono text-sm">
                {formatETB(poolPreview.posServiceChargePool)}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-[#F4F5F2] border border-[#3D4F24]/15">
              <span className="text-[#5A634A] text-[11px] block">Room Booking Service Charge</span>
              <span className="text-[#1F2912] font-bold font-mono text-sm">
                {formatETB(poolPreview.bookingServiceChargePool)}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-[#E59A1C]/15 border border-amber-500/25">
              <span className="text-[#C27B0E] text-[11px] block">Total 10% Pool</span>
              <span className="text-[#C27B0E] font-extrabold font-mono text-sm">
                {formatETB(poolPreview.totalServiceChargePool)}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25">
              <span className="text-emerald-700 text-[11px] block">
                Eligible Staff ({poolPreview.eligibleEmployeesCount})
              </span>
              <span className="text-[#5D7430] font-bold font-mono text-sm">
                ~{formatETB(poolPreview.perEmployeeShareEstimate)} / each
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Step 2 & 3: Review Payslips & Export Bank / Tax Summaries */}
      {activeRun && (
        <div className="bg-white border border-[#3D4F24]/15 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <select
                value={activeRun.id}
                onChange={(e) => setSelectedRunId(e.target.value)}
                className="bg-[#F4F5F2] border border-[#3D4F24]/20 rounded-lg px-3 py-1.5 text-[#1F2912] font-semibold"
              >
                {runs.map((r) => (
                  <option key={r.id} value={r.id}>
                    Run {r.year}-{String(r.month).padStart(2, '0')} ({r.status})
                  </option>
                ))}
              </select>
              <span className="px-2.5 py-1 rounded bg-[#F4F5F2] text-[#C27B0E] font-mono font-bold">
                Pool: {formatETB(activeRun.totalServiceChargePool)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleDownloadBankCsv(activeRun)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3D4F24] hover:bg-[#5D7430] text-white font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#5D7430]" /> Bank Transfer CSV
              </button>
              <button
                type="button"
                onClick={() => handleOpenTaxSummary(activeRun.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3D4F24] hover:bg-[#5D7430] text-white font-semibold cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-blue-700" /> Tax &amp; Pension Summary
              </button>
              {activeRun.status !== 'FINALIZED' && activeRun.status !== 'PAID' && (
                <button
                  type="button"
                  onClick={() => handleStatusUpdate(activeRun.id, 'FINALIZED')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-400 text-white font-bold cursor-pointer"
                >
                  <CheckCircle className="w-3.5 h-3.5" /> Finalize Payroll
                </button>
              )}
              {activeRun.status === 'FINALIZED' && (
                <button
                  type="button"
                  onClick={() => handleStatusUpdate(activeRun.id, 'PAID')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                >
                  Mark Paid
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F4F5F2] text-[#5A634A] border-b border-[#3D4F24]/15">
                <tr>
                  <th className="py-2.5 px-3">Employee</th>
                  <th className="py-2.5 px-3 text-right">Basic</th>
                  <th className="py-2.5 px-3 text-right">Overtime</th>
                  <th className="py-2.5 px-3 text-right">SC Pool</th>
                  <th className="py-2.5 px-3 text-right">Gross Pay</th>
                  <th className="py-2.5 px-3 text-right">PAYE Tax</th>
                  <th className="py-2.5 px-3 text-right">Pen 7% / 11%</th>
                  <th className="py-2.5 px-3 text-right">Net Pay</th>
                  <th className="py-2.5 px-3 text-right">Payslip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#3D4F24]/10">
                {activeRun.payslips.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F4F5F2]">
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-[#1F2912]">{p.employee.fullName}</div>
                      <div className="text-[10px] text-[#5A634A]">
                        {p.employee.employeeCode} | {p.employee.department.name}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono">{formatETB(p.basicSalary)}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-[#C27B0E]">{formatETB(p.overtimePay)}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-emerald-700">{formatETB(p.serviceChargeShare)}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-[#1F2912] font-semibold">{formatETB(p.grossPay)}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-red-700">{formatETB(p.incomeTaxPaye)}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-[#3D4F24]">
                      {formatETB(p.employeePension7Pct)} / {formatETB(p.employerPension11Pct)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-[#C27B0E] font-bold">{formatETB(p.netPay)}</td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => setActivePayslip(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F4F5F2] hover:bg-[#3D4F24]/10 text-[#1F2912] cursor-pointer"
                      >
                        <Printer className="w-3 h-3" /> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Printable Ethiopian Payslip Modal */}
      {activePayslip && activeRun && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#3D4F24]/20 rounded-2xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#3D4F24]/15 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#1F2912]">Employee Payslip (ETB)</h3>
                <p className="text-[11px] text-[#C27B0E] font-mono">
                  Period {activeRun.year}-{String(activeRun.month).padStart(2, '0')} | {formatDualDateDisplay(activeRun.periodEnd).ethiopian}
                </p>
              </div>
              <button onClick={() => setActivePayslip(null)} className="text-[#5A634A] hover:text-[#1F2912] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#5A634A]">Employee</span>
                <span className="font-bold text-[#1F2912]">{activePayslip.employee.fullName} ({activePayslip.employee.employeeCode})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5A634A]">Basic Salary</span>
                <span className="font-mono">{formatETB(activePayslip.basicSalary)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5A634A]">Overtime Pay (Statutory Tiers)</span>
                <span className="font-mono">{formatETB(activePayslip.overtimePay)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5A634A]">10% Service Charge Share</span>
                <span className="font-mono">{formatETB(activePayslip.serviceChargeShare)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5A634A]">Allowances (Taxable / Exempt)</span>
                <span className="font-mono">
                  {formatETB(activePayslip.taxableAllowances)} / {formatETB(activePayslip.nonTaxableAllowances)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#3D4F24]/15 pt-2 font-bold text-[#1F2912]">
                <span>Gross Earnings</span>
                <span className="font-mono">{formatETB(activePayslip.grossPay)}</span>
              </div>
              <div className="flex justify-between text-red-700">
                <span>Income Tax (PAYE Proc. 1395/2025)</span>
                <span className="font-mono">-{formatETB(activePayslip.incomeTaxPaye)}</span>
              </div>
              <div className="flex justify-between text-red-700">
                <span>Employee Pension (7% Proc. 1268/2022)</span>
                <span className="font-mono">-{formatETB(activePayslip.employeePension7Pct)}</span>
              </div>
              <div className="flex justify-between text-[#5A634A]">
                <span>Employer Pension Contribution (11%)</span>
                <span className="font-mono">{formatETB(activePayslip.employerPension11Pct)}</span>
              </div>
              <div className="flex justify-between border-t border-[#3D4F24]/15 pt-3 text-base font-extrabold text-[#C27B0E]">
                <span>Net Salary Payable</span>
                <span className="font-mono">{formatETB(activePayslip.netPay)}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E59A1C] text-[#1F2912] font-bold cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Print Payslip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tax & Pension Declaration Modal */}
      {taxSummary && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#3D4F24]/20 rounded-2xl w-full max-w-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#3D4F24]/15 pb-3">
              <h3 className="text-sm font-bold text-[#1F2912]">
                Ministry of Revenues PAYE &amp; POESSA Pension Summary ({taxSummary.year}-{String(taxSummary.month).padStart(2, '0')})
              </h3>
              <button onClick={() => setTaxSummary(null)} className="text-[#5A634A] hover:text-[#1F2912] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-[#F4F5F2] border border-[#3D4F24]/15">
                <span className="text-[#5A634A] block">Total Taxable Income</span>
                <span className="font-mono font-bold text-[#1F2912]">{formatETB(taxSummary.totals.taxableIncome)}</span>
              </div>
              <div className="p-3 rounded-lg bg-[#F4F5F2] border border-[#3D4F24]/15">
                <span className="text-[#5A634A] block">Total PAYE Tax Payable</span>
                <span className="font-mono font-bold text-red-700">{formatETB(taxSummary.totals.incomeTaxPaye)}</span>
              </div>
              <div className="p-3 rounded-lg bg-[#F4F5F2] border border-[#3D4F24]/15">
                <span className="text-[#5A634A] block">7% + 11% Combined Pension (18%)</span>
                <span className="font-mono font-bold text-emerald-700">{formatETB(taxSummary.totals.totalPension18Pct)}</span>
              </div>
              <div className="p-3 rounded-lg bg-[#F4F5F2] border border-[#3D4F24]/15">
                <span className="text-[#5A634A] block">Total Net Payroll Disbursed</span>
                <span className="font-mono font-bold text-[#C27B0E]">{formatETB(taxSummary.totals.netPay)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
