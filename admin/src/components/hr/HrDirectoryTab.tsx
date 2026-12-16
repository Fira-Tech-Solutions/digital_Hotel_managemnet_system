import React, { useState, useMemo } from 'react';
import {
  Users,
  Plus,
  Search,
  Key,
  Shield,
  FileText,
  Calendar,
  AlertTriangle,
  X,
  CheckCircle,
  Loader2,
  UserPlus,
  Building2,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatDualDateDisplay, formatETB } from '../../utils/ethiopianCalendar';
import {
  HrDepartment,
  HrEmployee,
  HrJobRole,
  EmploymentStatus,
  ContractType,
} from './types';

interface HrDirectoryTabProps {
  employees: HrEmployee[];
  departments: HrDepartment[];
  jobRoles: HrJobRole[];
  availableRbacRoles: string[];
  onRefresh: () => void;
}

type ProfileTab = 'kyc' | 'contract' | 'documents' | 'leaves' | 'disciplinary';

const STATUS_BADGE: Record<EmploymentStatus, string> = {
  PROBATION: 'bg-[#E59A1C]/15 text-[#C27B0E] border-[#E59A1C]/35',
  ACTIVE: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30',
  ON_LEAVE: 'bg-blue-500/15 text-blue-700 border-blue-500/30',
  SUSPENDED: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  TERMINATED: 'bg-red-500/15 text-red-700 border-red-500/30',
};

export const HrDirectoryTab: React.FC<HrDirectoryTabProps> = ({
  employees,
  departments,
  jobRoles,
  availableRbacRoles,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [contractFilter, setContractFilter] = useState('');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<HrEmployee | null>(null);
  const [profileTab, setProfileTab] = useState<ProfileTab>('kyc');
  const [provisionTarget, setProvisionTarget] = useState<HrEmployee | null>(null);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create Employee Form State
  const [newEmp, setNewEmp] = useState({
    fullName: '',
    gender: 'FEMALE',
    dateOfBirth: '1996-01-01',
    phoneNumber: '+2519',
    email: '',
    faydaId: '',
    kebeleId: '',
    tinNumber: '',
    pensionNumber: '',
    bankName: 'Commercial Bank of Ethiopia',
    bankAccountNumber: '',
    departmentId: departments[0]?.id || '',
    roleId: jobRoles[0]?.id || '',
    hireDate: new Date().toISOString().slice(0, 10),
    contractType: 'INDEFINITE' as ContractType,
    contractEndDate: '',
    basicSalary: '7500',
    transportAllowance: '600',
    housingAllowance: '0',
    positionAllowance: '0',
    emergencyContactName: '',
    emergencyContactPhone: '',
  });

  // Provision Account Modal State
  const [provForm, setProvForm] = useState({
    email: '',
    password: '',
    rbacRoleName: 'RECEPTIONIST',
    legacyRole: 'WAITER' as 'OWNER' | 'MANAGER' | 'KITCHEN' | 'WAITER',
  });

  // Quick add Document & Disciplinary forms inside profile drawer
  const [docForm, setDocForm] = useState({
    documentType: 'FOOD_HANDLER_HEALTH_CERT',
    fileUrl: '',
    issueDate: new Date().toISOString().slice(0, 10),
    expiryDate: '',
  });
  const [discForm, setDiscForm] = useState({
    incidentDate: new Date().toISOString().slice(0, 10),
    actionType: 'VERBAL_WARNING',
    description: '',
  });

  const filteredEmployees = useMemo(() => {
    return employees.filter((e) => {
      if (deptFilter && e.departmentId !== deptFilter) return false;
      if (statusFilter && e.employmentStatus !== statusFilter) return false;
      if (contractFilter && e.contractType !== contractFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          e.fullName.toLowerCase().includes(q) ||
          e.employeeCode.toLowerCase().includes(q) ||
          e.phoneNumber.toLowerCase().includes(q) ||
          (e.tinNumber || '').includes(q)
        );
      }
      return true;
    });
  }, [employees, deptFilter, statusFilter, contractFilter, search]);

  const rolesForSelectedDept = useMemo(() => {
    const targetDept = newEmp.departmentId || departments[0]?.id;
    const filtered = jobRoles.filter((r) => r.departmentId === targetDept);
    return filtered.length > 0 ? filtered : jobRoles;
  }, [jobRoles, newEmp.departmentId, departments]);

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      await apiRequest('/api/hr/employees', {
        method: 'POST',
        body: {
          ...newEmp,
          departmentId: newEmp.departmentId || departments[0]?.id,
          roleId: newEmp.roleId || rolesForSelectedDept[0]?.id,
          contractEndDate: newEmp.contractEndDate || null,
        },
      });
      setShowCreateModal(false);
      onRefresh();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to create employee');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (emp: HrEmployee, employmentStatus: EmploymentStatus) => {
    setSaving(true);
    try {
      const updated = await apiRequest<HrEmployee>(`/api/hr/employees/${emp.id}/status`, {
        method: 'PATCH',
        body: { employmentStatus },
      });
      setSelectedEmployee(updated);
      onRefresh();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Status update failed');
    } finally {
      setSaving(false);
    }
  };

  const handleProvisionAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!provisionTarget) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const updated = await apiRequest<HrEmployee>(
        `/api/hr/employees/${provisionTarget.id}/provision-account`,
        {
          method: 'POST',
          body: provForm,
        }
      );
      setProvisionTarget(null);
      if (selectedEmployee?.id === updated.id) setSelectedEmployee(updated);
      onRefresh();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to provision system account');
    } finally {
      setSaving(false);
    }
  };

  const handleAddDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee) return;
    setSaving(true);
    try {
      await apiRequest(`/api/hr/employees/${selectedEmployee.id}/documents`, {
        method: 'POST',
        body: {
          ...docForm,
          expiryDate: docForm.expiryDate || null,
        },
      });
      setDocForm({ ...docForm, fileUrl: '', expiryDate: '' });
      onRefresh();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to attach document');
    } finally {
      setSaving(false);
    }
  };

  const handleAddDisciplinary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee) return;
    setSaving(true);
    try {
      await apiRequest(`/api/hr/employees/${selectedEmployee.id}/disciplinary`, {
        method: 'POST',
        body: discForm,
      });
      setDiscForm({ ...discForm, description: '' });
      onRefresh();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to record disciplinary action');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#3D4F24]/15 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#F4F5F2] border border-[#3D4F24]/15 text-xs w-60">
            <Search className="w-3.5 h-3.5 text-[#5A634A]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, code, phone, TIN..."
              className="bg-transparent text-[#1F2912] placeholder-[#5A634A]/60 focus:outline-none w-full"
            />
          </div>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="bg-[#F4F5F2] border border-[#3D4F24]/15 rounded-lg px-3 py-2 text-xs text-[#1F2912]"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#F4F5F2] border border-[#3D4F24]/15 rounded-lg px-3 py-2 text-xs text-[#1F2912]"
          >
            <option value="">All Statuses</option>
            <option value="PROBATION">Probation</option>
            <option value="ACTIVE">Active</option>
            <option value="ON_LEAVE">On Leave</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="TERMINATED">Terminated</option>
          </select>

          <select
            value={contractFilter}
            onChange={(e) => setContractFilter(e.target.value)}
            className="bg-[#F4F5F2] border border-[#3D4F24]/15 rounded-lg px-3 py-2 text-xs text-[#1F2912]"
          >
            <option value="">All Contracts</option>
            <option value="INDEFINITE">Indefinite</option>
            <option value="FIXED_TERM">Fixed Term</option>
            <option value="SEASONAL">Seasonal</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            setErrorMsg(null);
            setShowCreateModal(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white text-[#1F2912] text-xs font-bold cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Employee
        </button>
      </div>

      {/* Employee Directory Table */}
      <div className="bg-white border border-[#3D4F24]/15 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-[#F4F5F2] text-[#5A634A] border-b border-[#3D4F24]/15">
            <tr>
              <th className="py-3 px-4 font-semibold">Employee</th>
              <th className="py-3 px-4 font-semibold">Department &amp; Role</th>
              <th className="py-3 px-4 font-semibold">Contract &amp; Hire Date</th>
              <th className="py-3 px-4 font-semibold">Basic Salary</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">System Access &amp; Profile</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#3D4F24]/10">
            {filteredEmployees.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-[#5A634A]">
                  No employees matching filter. Click &ldquo;Add Employee&rdquo; to onboard hotel staff.
                </td>
              </tr>
            ) : (
              filteredEmployees.map((emp) => {
                const hireDual = formatDualDateDisplay(emp.hireDate);
                return (
                  <tr
                    key={emp.id}
                    className="hover:bg-[#F4F5F2] transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#1F2912]">{emp.fullName}</div>
                      <div className="text-[11px] text-[#5A634A] font-mono">
                        {emp.employeeCode} | {emp.phoneNumber}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-[#1F2912] font-medium">{emp.department.name}</div>
                      <div className="text-[11px] text-[#5A634A]">
                        {emp.role.roleName}
                        {emp.role.isServiceChargeEligible && (
                          <span className="ml-1.5 text-[#5D7430]">(SC Pool)</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-[#1F2912]">{emp.contractType.replace(/_/g, ' ')}</div>
                      <div className="text-[10px] text-[#5A634A]">
                        {hireDual.gregorian} ({hireDual.ethiopian})
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[#C27B0E] font-semibold">
                      {formatETB(emp.basicSalary)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded border text-[10px] font-bold ${STATUS_BADGE[emp.employmentStatus]}`}
                      >
                        {emp.employmentStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      {!emp.userId ? (
                        <button
                          type="button"
                          onClick={() => {
                            setProvisionTarget(emp);
                            setProvForm({
                              email: emp.email || '',
                              password: '',
                              rbacRoleName: 'RECEPTIONIST',
                              legacyRole: 'WAITER',
                            });
                            setErrorMsg(null);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-500/15 border border-blue-500/30 text-blue-700 hover:bg-blue-500/25 text-[11px] font-semibold cursor-pointer"
                        >
                          <UserPlus className="w-3 h-3" /> Provision Login
                        </button>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold ${
                            emp.user?.isActive
                              ? 'bg-emerald-500/10 text-emerald-700 border border-emerald-500/25'
                              : 'bg-red-500/10 text-red-700 border border-red-500/25'
                          }`}
                        >
                          <Key className="w-3 h-3" />
                          {emp.user?.isActive ? 'Login Active' : 'Suspended'}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedEmployee(emp);
                          setProfileTab('kyc');
                          setErrorMsg(null);
                        }}
                        className="px-2.5 py-1 rounded bg-[#F4F5F2] hover:bg-[#3D4F24]/10 text-[#1F2912] text-[11px] font-semibold cursor-pointer"
                      >
                        Profile
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add Employee Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#3D4F24]/20 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#3D4F24]/15 bg-[#F4F5F2]">
              <h3 className="text-sm font-bold text-[#1F2912]">Onboard Ethiopian Hotel Employee</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-[#5A634A] hover:text-[#1F2912] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateEmployee} className="p-6 overflow-y-auto space-y-4 text-xs">
              {errorMsg && (
                <div className="p-3 rounded bg-red-500/10 border border-red-500/30 text-red-700">{errorMsg}</div>
              )}

              <div className="grid sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[#5A634A] mb-1">Full Legal Name *</label>
                  <input
                    required
                    type="text"
                    value={newEmp.fullName}
                    onChange={(e) => setNewEmp({ ...newEmp, fullName: e.target.value })}
                    className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912]"
                  />
                </div>
                <div>
                  <label className="block text-[#5A634A] mb-1">Gender</label>
                  <select
                    value={newEmp.gender}
                    onChange={(e) => setNewEmp({ ...newEmp, gender: e.target.value })}
                    className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912]"
                  >
                    <option value="FEMALE">Female</option>
                    <option value="MALE">Male</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#5A634A] mb-1">Phone Number *</label>
                  <input
                    required
                    type="tel"
                    value={newEmp.phoneNumber}
                    onChange={(e) => setNewEmp({ ...newEmp, phoneNumber: e.target.value })}
                    className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#5A634A] mb-1">Email</label>
                  <input
                    type="email"
                    value={newEmp.email}
                    onChange={(e) => setNewEmp({ ...newEmp, email: e.target.value })}
                    className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912]"
                  />
                </div>
                <div>
                  <label className="block text-[#5A634A] mb-1">Date of Birth</label>
                  <input
                    type="date"
                    value={newEmp.dateOfBirth}
                    onChange={(e) => setNewEmp({ ...newEmp, dateOfBirth: e.target.value })}
                    className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-4 gap-3 pt-2 border-t border-[#3D4F24]/15">
                <div>
                  <label className="block text-[#5A634A] mb-1">Fayda / Kebele ID</label>
                  <input
                    type="text"
                    value={newEmp.faydaId}
                    onChange={(e) => setNewEmp({ ...newEmp, faydaId: e.target.value })}
                    className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#5A634A] mb-1">10-Digit TIN</label>
                  <input
                    type="text"
                    maxLength={10}
                    value={newEmp.tinNumber}
                    onChange={(e) => setNewEmp({ ...newEmp, tinNumber: e.target.value.replace(/\D/g, '') })}
                    className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#5A634A] mb-1">POESSA Pension ID</label>
                  <input
                    type="text"
                    value={newEmp.pensionNumber}
                    onChange={(e) => setNewEmp({ ...newEmp, pensionNumber: e.target.value })}
                    className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#5A634A] mb-1">Bank Account No.</label>
                  <input
                    type="text"
                    value={newEmp.bankAccountNumber}
                    onChange={(e) => setNewEmp({ ...newEmp, bankAccountNumber: e.target.value })}
                    className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912] font-mono"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-4 gap-3 pt-2 border-t border-[#3D4F24]/15">
                <div>
                  <label className="block text-[#5A634A] mb-1">Department *</label>
                  <select
                    value={newEmp.departmentId || departments[0]?.id || ''}
                    onChange={(e) => {
                      const dId = e.target.value;
                      const firstRole = jobRoles.find((r) => r.departmentId === dId) || jobRoles[0];
                      setNewEmp({ ...newEmp, departmentId: dId, roleId: firstRole?.id || '' });
                    }}
                    className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912]"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#5A634A] mb-1">Job Role *</label>
                  <select
                    value={newEmp.roleId || rolesForSelectedDept[0]?.id || ''}
                    onChange={(e) => setNewEmp({ ...newEmp, roleId: e.target.value })}
                    className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912]"
                  >
                    {rolesForSelectedDept.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.roleName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#5A634A] mb-1">Hire Date * (+60d Probation)</label>
                  <input
                    required
                    type="date"
                    value={newEmp.hireDate}
                    onChange={(e) => setNewEmp({ ...newEmp, hireDate: e.target.value })}
                    className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912]"
                  />
                </div>
                <div>
                  <label className="block text-[#5A634A] mb-1">Contract Type *</label>
                  <select
                    value={newEmp.contractType}
                    onChange={(e) => setNewEmp({ ...newEmp, contractType: e.target.value as ContractType })}
                    className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912]"
                  >
                    <option value="INDEFINITE">Indefinite (Permanent)</option>
                    <option value="FIXED_TERM">Fixed Term</option>
                    <option value="SEASONAL">Seasonal</option>
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-4 gap-3 pt-2 border-t border-[#3D4F24]/15">
                <div>
                  <label className="block text-[#5A634A] mb-1">Basic Salary (ETB) *</label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={newEmp.basicSalary}
                    onChange={(e) => setNewEmp({ ...newEmp, basicSalary: e.target.value })}
                    className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#C27B0E] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#5A634A] mb-1">Transport Allow. (ETB)</label>
                  <input
                    type="number"
                    min={0}
                    value={newEmp.transportAllowance}
                    onChange={(e) => setNewEmp({ ...newEmp, transportAllowance: e.target.value })}
                    className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#5A634A] mb-1">Housing Allow. (ETB)</label>
                  <input
                    type="number"
                    min={0}
                    value={newEmp.housingAllowance}
                    onChange={(e) => setNewEmp({ ...newEmp, housingAllowance: e.target.value })}
                    className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#5A634A] mb-1">Position Allow. (ETB)</label>
                  <input
                    type="number"
                    min={0}
                    value={newEmp.positionAllowance}
                    onChange={(e) => setNewEmp({ ...newEmp, positionAllowance: e.target.value })}
                    className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912] font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#3D4F24]/15">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded bg-[#F4F5F2] text-[#3D4F24] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white text-[#1F2912] font-bold cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Create Employee Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Multi-Tab Employee Profile Drawer */}
      {selectedEmployee && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-2xl bg-white border-l border-[#3D4F24]/15 h-full flex flex-col shadow-2xl">
            <div className="px-6 py-4 border-b border-[#3D4F24]/15 bg-[#F4F5F2] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#1F2912]">{selectedEmployee.fullName}</h3>
                <p className="text-xs text-[#5A634A] font-mono">
                  {selectedEmployee.employeeCode} | {selectedEmployee.department.name} ({selectedEmployee.role.roleName})
                </p>
              </div>
              <button onClick={() => setSelectedEmployee(null)} className="text-[#5A634A] hover:text-[#1F2912] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Profile Sub-Tabs */}
            <div className="flex gap-1 px-6 pt-3 border-b border-[#3D4F24]/15 bg-[#F4F5F2] overflow-x-auto text-xs">
              {[
                { id: 'kyc' as ProfileTab, label: 'Personal & KYC' },
                { id: 'contract' as ProfileTab, label: 'Contract & Salary' },
                { id: 'documents' as ProfileTab, label: 'Documents & Health Certs' },
                { id: 'leaves' as ProfileTab, label: 'Leave Balances' },
                { id: 'disciplinary' as ProfileTab, label: 'Disciplinary History' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setProfileTab(t.id)}
                  className={`px-3 py-2 font-semibold border-b-2 whitespace-nowrap cursor-pointer ${
                    profileTab === t.id
                      ? 'border-amber-400 text-[#C27B0E]'
                      : 'border-transparent text-[#5A634A] hover:text-[#1F2912]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              {profileTab === 'kyc' && (
                <div className="grid sm:grid-cols-2 gap-3">
                  {[
                    ['Phone', selectedEmployee.phoneNumber],
                    ['Email', selectedEmployee.email || '—'],
                    ['Fayda / Kebele ID', selectedEmployee.faydaId || selectedEmployee.kebeleId || '—'],
                    ['10-Digit TIN', selectedEmployee.tinNumber || '—'],
                    ['POESSA Pension ID', selectedEmployee.pensionNumber || '—'],
                    ['Bank', `${selectedEmployee.bankName || '—'} | ${selectedEmployee.bankAccountNumber || '—'}`],
                    ['Emergency Contact', `${selectedEmployee.emergencyContactName || '—'} (${selectedEmployee.emergencyContactPhone || '—'})`],
                    ['Linked System Login', selectedEmployee.user ? `${selectedEmployee.user.email} (${selectedEmployee.user.isActive ? 'Active' : 'Suspended'})` : 'Not Provisioned'],
                  ].map(([k, v]) => (
                    <div key={k} className="p-3 rounded-lg bg-[#F4F5F2] border border-[#3D4F24]/15">
                      <span className="text-[#5A634A] block text-[11px]">{k}</span>
                      <span className="text-[#1F2912] font-semibold mt-0.5 block break-all">{v}</span>
                    </div>
                  ))}
                </div>
              )}

              {profileTab === 'contract' && (
                <div className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-[#F4F5F2] border border-[#3D4F24]/15">
                      <span className="text-[#5A634A] block text-[11px]">Hire Date</span>
                      <span className="text-[#1F2912] font-semibold">
                        {formatDualDateDisplay(selectedEmployee.hireDate).gregorian} ({formatDualDateDisplay(selectedEmployee.hireDate).ethiopian})
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-[#F4F5F2] border border-[#3D4F24]/15">
                      <span className="text-[#5A634A] block text-[11px]">60-Working-Day Probation Ends</span>
                      <span className="text-[#C27B0E] font-semibold">
                        {selectedEmployee.probationEndDate
                          ? `${formatDualDateDisplay(selectedEmployee.probationEndDate).gregorian} (${formatDualDateDisplay(selectedEmployee.probationEndDate).ethiopian})`
                          : '—'}
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-[#F4F5F2] border border-[#3D4F24]/15">
                      <span className="text-[#5A634A] block text-[11px]">Basic Salary (ETB)</span>
                      <span className="text-[#C27B0E] font-bold font-mono text-sm">{formatETB(selectedEmployee.basicSalary)}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-[#F4F5F2] border border-[#3D4F24]/15">
                      <span className="text-[#5A634A] block text-[11px]">Monthly Allowances</span>
                      <span className="text-[#1F2912] font-mono">
                        Transport: {formatETB(selectedEmployee.transportAllowance)} | Housing: {formatETB(selectedEmployee.housingAllowance)}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F4F5F2] border border-[#3D4F24]/15 space-y-2">
                    <span className="font-bold text-[#1F2912] block">Employment Lifecycle Action</span>
                    <p className="text-[11px] text-[#5A634A]">
                      Setting status to SUSPENDED or TERMINATED automatically deactivates linked PMS/POS system login access.
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {(['PROBATION', 'ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED'] as EmploymentStatus[]).map((st) => (
                        <button
                          key={st}
                          disabled={saving || selectedEmployee.employmentStatus === st}
                          onClick={() => handleStatusChange(selectedEmployee, st)}
                          className={`px-3 py-1.5 rounded font-bold cursor-pointer border ${
                            selectedEmployee.employmentStatus === st
                              ? STATUS_BADGE[st]
                              : 'bg-[#F4F5F2] border-[#3D4F24]/20 text-[#3D4F24] hover:text-[#1F2912]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {profileTab === 'documents' && (
                <div className="space-y-4">
                  <form onSubmit={handleAddDocument} className="p-4 rounded-xl bg-[#F4F5F2] border border-[#3D4F24]/15 space-y-3">
                    <span className="font-bold text-[#1F2912] block">Attach Compliance Document / Health Certificate</span>
                    <div className="grid sm:grid-cols-2 gap-2">
                      <select
                        value={docForm.documentType}
                        onChange={(e) => setDocForm({ ...docForm, documentType: e.target.value })}
                        className="bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-2.5 py-1.5 text-[#1F2912]"
                      >
                        <option value="FOOD_HANDLER_HEALTH_CERT">Food Handler Health Cert</option>
                        <option value="ID_CARD">Fayda / Kebele ID</option>
                        <option value="POLICE_CLEARANCE">Police Clearance</option>
                        <option value="GUARANTOR_FORM">Guarantor Form</option>
                        <option value="CONTRACT">Signed Contract</option>
                      </select>
                      <input
                        type="date"
                        value={docForm.expiryDate}
                        onChange={(e) => setDocForm({ ...docForm, expiryDate: e.target.value })}
                        className="bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-2.5 py-1.5 text-[#1F2912]"
                        placeholder="Expiry Date"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        required
                        type="text"
                        value={docForm.fileUrl}
                        onChange={(e) => setDocForm({ ...docForm, fileUrl: e.target.value })}
                        placeholder="Document URL or scanned certificate reference"
                        className="flex-1 bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-2.5 py-1.5 text-[#1F2912]"
                      />
                      <button type="submit" disabled={saving} className="px-3 py-1.5 rounded bg-[#E59A1C] text-[#1F2912] font-bold cursor-pointer">
                        Add
                      </button>
                    </div>
                  </form>
                  <div className="space-y-2">
                    {(selectedEmployee.documents || []).map((doc) => (
                      <div key={doc.id} className="p-3 rounded-lg bg-[#F4F5F2] border border-[#3D4F24]/15 flex items-center justify-between">
                        <div>
                          <span className="font-bold text-[#1F2912]">{doc.documentType.replace(/_/g, ' ')}</span>
                          <p className="text-[11px] text-[#5A634A]">
                            Status: {doc.verificationStatus} {doc.expiryDate ? `(Expires ${doc.expiryDate.slice(0, 10)})` : ''}
                          </p>
                        </div>
                        <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="text-[#C27B0E] underline">
                          View
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {profileTab === 'leaves' && (
                <div className="space-y-3">
                  {(selectedEmployee.leaveBalances || []).map((b) => (
                    <div key={b.year} className="p-4 rounded-xl bg-[#F4F5F2] border border-[#3D4F24]/15 grid grid-cols-3 gap-3">
                      <div>
                        <span className="text-[#5A634A] block text-[11px]">Annual Entitled ({b.year})</span>
                        <span className="text-lg font-bold text-[#1F2912] font-mono">{Number(b.annualEntitledDays)} days</span>
                      </div>
                      <div>
                        <span className="text-[#5A634A] block text-[11px]">Annual Remaining</span>
                        <span className="text-lg font-bold text-[#5D7430] font-mono">
                          {Number(b.annualEntitledDays) - Number(b.annualUsedDays)} days
                        </span>
                      </div>
                      <div>
                        <span className="text-[#5A634A] block text-[11px]">Sick Used (12m)</span>
                        <span className="text-lg font-bold text-[#C27B0E] font-mono">{b.sickDaysUsed12m} / 180</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {profileTab === 'disciplinary' && (
                <div className="space-y-4">
                  <form onSubmit={handleAddDisciplinary} className="p-4 rounded-xl bg-[#F4F5F2] border border-[#3D4F24]/15 space-y-2.5">
                    <span className="font-bold text-[#1F2912] block">Log Disciplinary Action</span>
                    <div className="grid sm:grid-cols-2 gap-2">
                      <select
                        value={discForm.actionType}
                        onChange={(e) => setDiscForm({ ...discForm, actionType: e.target.value })}
                        className="bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-2.5 py-1.5 text-[#1F2912]"
                      >
                        <option value="VERBAL_WARNING">Verbal Warning</option>
                        <option value="WRITTEN_WARNING">Written Warning</option>
                        <option value="FINAL_WARNING">Final Warning</option>
                        <option value="SUSPENSION">Suspension (Deactivates Login)</option>
                        <option value="TERMINATION">Termination (Deactivates Login)</option>
                      </select>
                      <input
                        type="date"
                        value={discForm.incidentDate}
                        onChange={(e) => setDiscForm({ ...discForm, incidentDate: e.target.value })}
                        className="bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-2.5 py-1.5 text-[#1F2912]"
                      />
                    </div>
                    <textarea
                      required
                      rows={2}
                      value={discForm.description}
                      onChange={(e) => setDiscForm({ ...discForm, description: e.target.value })}
                      placeholder="Incident summary & Ethiopian Labour Proc. Art. 27 justification..."
                      className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-2.5 py-1.5 text-[#1F2912]"
                    />
                    <button type="submit" disabled={saving} className="px-3 py-1.5 rounded bg-red-500 text-white font-bold cursor-pointer">
                      Record Action
                    </button>
                  </form>
                  {(selectedEmployee.disciplinaryRecords || []).map((rec) => (
                    <div key={rec.id} className="p-3 rounded-lg bg-[#F4F5F2] border border-[#3D4F24]/15">
                      <div className="flex justify-between font-bold text-red-700">
                        <span>{rec.actionType.replace(/_/g, ' ')}</span>
                        <span className="text-[#5A634A] font-mono">{rec.incidentDate.slice(0, 10)}</span>
                      </div>
                      <p className="text-[#3D4F24] mt-1">{rec.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* One-Click Provision System Account Modal */}
      {provisionTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#3D4F24]/20 rounded-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#3D4F24]/15 bg-[#F4F5F2]">
              <h3 className="text-sm font-bold text-[#1F2912]">Provision PMS/POS Login</h3>
              <button onClick={() => setProvisionTarget(null)} className="text-[#5A634A] hover:text-[#1F2912] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleProvisionAccount} className="p-5 space-y-3 text-xs">
              {errorMsg && <div className="p-2.5 rounded bg-red-500/10 text-red-700">{errorMsg}</div>}
              <p className="text-[#5A634A]">
                Create an RBAC login for <strong className="text-[#1F2912]">{provisionTarget.fullName}</strong> ({provisionTarget.department.name}).
              </p>
              <div>
                <label className="block text-[#5A634A] mb-1">Work Email *</label>
                <input
                  required
                  type="email"
                  value={provForm.email}
                  onChange={(e) => setProvForm({ ...provForm, email: e.target.value })}
                  className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912]"
                />
              </div>
              <div>
                <label className="block text-[#5A634A] mb-1">Temporary Password (8+ chars) *</label>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={provForm.password}
                  onChange={(e) => setProvForm({ ...provForm, password: e.target.value })}
                  className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912]"
                />
              </div>
              <div>
                <label className="block text-[#5A634A] mb-1">RBAC Role *</label>
                <select
                  value={provForm.rbacRoleName}
                  onChange={(e) => setProvForm({ ...provForm, rbacRoleName: e.target.value })}
                  className="w-full bg-[#F4F5F2] border border-[#3D4F24]/20 rounded px-3 py-2 text-[#1F2912]"
                >
                  {availableRbacRoles.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setProvisionTarget(null)} className="px-3 py-1.5 rounded bg-[#F4F5F2] text-[#3D4F24] cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-4 py-1.5 rounded bg-blue-500 hover:bg-blue-400 text-white font-bold cursor-pointer">
                  {saving ? 'Provisioning...' : 'Provision Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
