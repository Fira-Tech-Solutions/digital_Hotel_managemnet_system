import React, { useState } from 'react';
import {
  Building2,
  Search,
  Plus,
  Edit3,
  Trash2,
  X,
  Check,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { Department } from '../types';

interface DepartmentsScreenProps {
  departments: Department[];
  onAddDepartment: (dept: Omit<Department, 'id' | 'stationCount'>) => void;
  onEditDepartment: (id: string, data: Partial<Department>) => void;
  onToggleDepartment: (id: string) => void;
  onDeleteDepartment: (id: string) => void;
}

export const DepartmentsScreen: React.FC<DepartmentsScreenProps> = ({
  departments,
  onAddDepartment,
  onEditDepartment,
  onToggleDepartment,
  onDeleteDepartment,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [editName, setEditName] = useState('');
  const [editCode, setEditCode] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const filtered = departments.filter(
    (d) =>
      d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newName && newCode) {
      onAddDepartment({ name: newName, code: newCode, description: newDescription, isActive: true });
      setNewName('');
      setNewCode('');
      setNewDescription('');
      setIsAddModalOpen(false);
    }
  };

  const startEdit = (dept: Department) => {
    setEditingId(dept.id);
    setEditName(dept.name);
    setEditCode(dept.code);
    setEditDescription(dept.description);
  };

  const saveEdit = (id: string) => {
    onEditDepartment(id, { name: editName, code: editCode, description: editDescription });
    setEditingId(null);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#F4F5F2] text-[#1F2912] p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#3D4F24]/15">
        <div>
          <h2 className="text-xl font-bold text-[#1F2912] tracking-tight">Departments</h2>
          <p className="text-xs text-[#5A634A] mt-0.5">
            Manage organizational departments and their station assignments.
          </p>
        </div>
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white text-[#1F2912] shadow-md shadow-amber-500/20 transition-all cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>+ Add Department</span>
        </button>
      </div>

      {/* Search */}
      <div className="flex flex-wrap items-center gap-3 p-3 bg-white border border-[#3D4F24]/15 rounded-2xl">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A634A]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search departments..."
            className="w-full pl-10 pr-3.5 py-2 bg-[#F4F5F2] border border-[#3D4F24]/15 rounded-xl text-xs text-[#1F2912] placeholder-[#5A634A]/60 focus:outline-none focus:border-[#3D4F24]"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white border border-[#3D4F24]/15 shadow-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-white text-[#5A634A] uppercase tracking-wider font-semibold border-b border-[#3D4F24]/15">
              <tr>
                <th className="py-3.5 px-6">Name</th>
                <th className="py-3.5 px-6">Code</th>
                <th className="py-3.5 px-6 text-center">Status</th>
                <th className="py-3.5 px-6 text-center">Stations</th>
                <th className="py-3.5 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#3D4F24]/10 text-[#1F2912]">
              {filtered.map((dept) => (
                <tr key={dept.id} className="hover:bg-[#F4F5F2] transition-colors">
                  <td className="py-4 px-6">
                    {editingId === dept.id ? (
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-[#3D4F24]/20 rounded-lg text-xs text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                      />
                    ) : (
                      <div>
                        <span className="font-bold text-sm text-[#1F2912]">{dept.name}</span>
                        {dept.description && (
                          <p className="text-[11px] text-[#5A634A] mt-0.5">{dept.description}</p>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="py-4 px-6">
                    {editingId === dept.id ? (
                      <input
                        value={editCode}
                        onChange={(e) => setEditCode(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-[#3D4F24]/20 rounded-lg text-xs text-[#1F2912] focus:outline-none focus:border-[#3D4F24] font-mono"
                      />
                    ) : (
                      <span className="px-2 py-0.5 rounded-md bg-[#F4F5F2] text-[#3D4F24] text-[11px] font-semibold font-mono">
                        {dept.code}
                      </span>
                    )}
                  </td>
                  <td className="py-4 px-6 text-center">
                    <button
                      onClick={() => onToggleDepartment(dept.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                        dept.isActive
                          ? 'bg-emerald-500/10 text-[#5D7430] border-emerald-500/30 hover:bg-emerald-500/20'
                          : 'bg-[#F4F5F2] text-[#5A634A] border-[#3D4F24]/20'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${dept.isActive ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                      <span>{dept.isActive ? 'Active' : 'Inactive'}</span>
                    </button>
                  </td>
                  <td className="py-4 px-6 text-center">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F4F5F2] text-[#3D4F24] text-[11px] font-bold border border-[#3D4F24]/20">
                      {dept.stationCount}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {editingId === dept.id ? (
                        <>
                          <button
                            onClick={() => saveEdit(dept.id)}
                            className="p-1.5 rounded-lg bg-emerald-500/20 text-[#5D7430] hover:bg-emerald-500/30 transition-colors"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="p-1.5 rounded-lg bg-[#F4F5F2] text-[#5A634A] hover:text-[#1F2912] transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => startEdit(dept)}
                            className="p-1.5 rounded-lg bg-[#F4F5F2] hover:bg-[#3D4F24] text-[#3D4F24] hover:text-white transition-colors cursor-pointer"
                            title="Edit"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {deleteConfirmId === dept.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => {
                                  onDeleteDepartment(dept.id);
                                  setDeleteConfirmId(null);
                                }}
                                className="p-1.5 rounded-lg bg-red-500/20 text-red-600 hover:bg-red-500/30 transition-colors"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setDeleteConfirmId(null)}
                                className="p-1.5 rounded-lg bg-[#F4F5F2] text-[#5A634A] hover:text-[#1F2912] transition-colors"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setDeleteConfirmId(dept.id)}
                              className="p-1.5 rounded-lg bg-[#F4F5F2] hover:bg-red-500/20 text-[#5A634A] hover:text-red-600 transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#5A634A] text-xs">
                    <Building2 className="w-8 h-8 mx-auto mb-2 text-[#5A634A]" />
                    No departments found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Department Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md bg-[#151921] border border-[#3D4F24]/20 rounded-2xl p-6 text-[#1F2912] shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#3D4F24]/15 mb-4">
              <h3 className="text-base font-bold text-[#1F2912]">Add Department</h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-[#5A634A] hover:text-[#1F2912]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#3D4F24] mb-1">Department Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Housekeeping"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3D4F24] mb-1">Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. HSK"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24] font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3D4F24] mb-1">Description</label>
                <textarea
                  placeholder="Optional description..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24] resize-none h-20"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2 border-t border-[#3D4F24]/15">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-[#5A634A] hover:text-[#1F2912]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#E59A1C] text-[#1F2912] font-bold text-xs rounded-xl shadow-md"
                >
                  Create Department
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
