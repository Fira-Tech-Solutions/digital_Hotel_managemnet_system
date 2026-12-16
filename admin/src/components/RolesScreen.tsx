import React, { useState, useEffect } from 'react';
import {
  Shield,
  Search,
  Plus,
  X,
  Check,
  ChevronDown,
  ChevronUp,
  Lock,
  Edit3,
  Trash2,
} from 'lucide-react';
import { Role, Permission } from '../types';
import { apiRequest } from '../lib/api';

interface RolesScreenProps {
  roles: Role[];
  onCreateRole: (data: Omit<Role, 'id' | 'permissionCount' | 'permissions'>) => void;
  onUpdateRolePermissions: (roleId: string, permissionIds: string[]) => void;
  onDeleteRole: (id: string) => void;
}

type PermissionCatalog = Record<string, { id: string; action: string; description?: string }[]>;

export const RolesScreen: React.FC<RolesScreenProps> = ({
  roles,
  onCreateRole,
  onUpdateRolePermissions,
  onDeleteRole,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [editingPermissions, setEditingPermissions] = useState<string[]>([]);
  const [isEditingPerms, setIsEditingPerms] = useState(false);
  const [catalog, setCatalog] = useState<PermissionCatalog>({});
  const [roleDetailsMap, setRoleDetailsMap] = useState<Record<string, Permission[]>>({});

  useEffect(() => {
    apiRequest<PermissionCatalog>('/api/admin/auth/permissions')
      .then((data) => {
        if (data && typeof data === 'object') setCatalog(data);
      })
      .catch(() => {});
  }, []);

  const loadRoleDetails = async (role: Role) => {
    if (roleDetailsMap[role.id] || role.permissions.length > 0) return;
    try {
      const detail = await apiRequest<{ permissions: Permission[] }>(`/api/admin/auth/roles/${role.id}`);
      if (detail?.permissions) {
        setRoleDetailsMap((prev) => ({ ...prev, [role.id]: detail.permissions }));
      }
    } catch {
      // handled silently
    }
  };

  const getRolePerms = (role: Role): Permission[] =>
    roleDetailsMap[role.id] || role.permissions || [];

  const filtered = roles.filter(
    (r) =>
      r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newName) {
      onCreateRole({ name: newName, description: newDescription, isSystem: false });
      setNewName('');
      setNewDescription('');
      setIsAddModalOpen(false);
    }
  };

  const startEditPermissions = async (role: Role) => {
    await loadRoleDetails(role);
    const currentPerms = roleDetailsMap[role.id] || role.permissions || [];
    setEditingPermissions(currentPerms.map((p) => p.id));
    setIsEditingPerms(true);
    setExpandedId(role.id);
  };

  const togglePermission = (permId: string) => {
    setEditingPermissions((prev) =>
      prev.includes(permId) ? prev.filter((id) => id !== permId) : [...prev, permId]
    );
  };

  const savePermissions = (roleId: string) => {
    onUpdateRolePermissions(roleId, editingPermissions);
    setIsEditingPerms(false);
  };

  const toggleResourcePerms = (resource: string) => {
    const resourcePerms = (catalog[resource] || []).map((p) => p.id);
    const allSelected = resourcePerms.length > 0 && resourcePerms.every((id) => editingPermissions.includes(id));
    if (allSelected) {
      setEditingPermissions((prev) => prev.filter((id) => !resourcePerms.includes(id)));
    } else {
      setEditingPermissions((prev) => [...new Set([...prev, ...resourcePerms])]);
    }
  };

  const resources = Object.keys(catalog);

  return (
    <div className="flex-1 overflow-y-auto bg-[#F4F5F2] text-[#1F2912] p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#3D4F24]/15">
        <div>
          <h2 className="text-xl font-bold text-[#1F2912] tracking-tight">Roles & Permissions</h2>
          <p className="text-xs text-[#5A634A] mt-0.5">
            Manage role-based access control and live database permission assignments.
          </p>
        </div>
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white text-[#1F2912] shadow-md shadow-amber-500/20 transition-all cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>+ Create Role</span>
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A634A]" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search roles..."
          className="w-full pl-10 pr-3.5 py-2 bg-white border border-[#3D4F24]/15 rounded-xl text-xs text-[#1F2912] placeholder-[#5A634A]/60 focus:outline-none focus:border-[#3D4F24]"
        />
      </div>

      {/* Roles Table */}
      <div className="rounded-2xl bg-white border border-[#3D4F24]/15 shadow-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-white text-[#5A634A] uppercase tracking-wider font-semibold border-b border-[#3D4F24]/15">
              <tr>
                <th className="py-3.5 px-6"></th>
                <th className="py-3.5 px-6">Name</th>
                <th className="py-3.5 px-6">Description</th>
                <th className="py-3.5 px-6 text-center">System</th>
                <th className="py-3.5 px-6 text-center">Permissions</th>
                <th className="py-3.5 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#3D4F24]/10 text-[#1F2912]">
              {filtered.map((role) => {
                const isExpanded = expandedId === role.id;
                const rolePerms = getRolePerms(role);
                const rolePermIds = rolePerms.map((p) => p.id);

                return (
                  <React.Fragment key={role.id}>
                    <tr
                      className="hover:bg-[#F4F5F2] transition-colors cursor-pointer"
                      onClick={() => {
                        const nextId = isExpanded ? null : role.id;
                        setExpandedId(nextId);
                        if (nextId) loadRoleDetails(role);
                      }}
                    >
                      <td className="py-4 px-3 text-center">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-[#5A634A] inline" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[#5A634A] inline" />
                        )}
                      </td>
                      <td className="py-4 px-6">
                        <span className="font-bold text-sm text-[#1F2912]">{role.name}</span>
                      </td>
                      <td className="py-4 px-6">
                        <span className="text-[#5A634A] text-[11px]">{role.description}</span>
                      </td>
                      <td className="py-4 px-6 text-center">
                        {role.isSystem ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500/10 border border-purple-500/30 text-purple-700 text-[10px] font-bold">
                            <Lock className="w-2.5 h-2.5" />
                            System
                          </span>
                        ) : (
                          <span className="text-[#5A634A] text-[11px]">-</span>
                        )}
                      </td>
                      <td className="py-4 px-6 text-center">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F4F5F2] text-[#3D4F24] text-[11px] font-bold border border-[#3D4F24]/20">
                          {role.permissionCount}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right">
                        {!role.isSystem && (
                          <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => startEditPermissions(role)}
                              className="p-1.5 rounded-lg bg-[#F4F5F2] hover:bg-[#3D4F24] text-[#3D4F24] hover:text-white transition-colors cursor-pointer"
                              title="Manage Permissions"
                            >
                              <Shield className="w-3.5 h-3.5" />
                            </button>
                            {deleteConfirmId === role.id ? (
                              <div className="flex gap-1">
                                <button
                                  onClick={() => {
                                    onDeleteRole(role.id);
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
                                onClick={() => setDeleteConfirmId(role.id)}
                                className="p-1.5 rounded-lg bg-[#F4F5F2] hover:bg-red-500/20 text-[#5A634A] hover:text-red-600 transition-colors"
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>

                    {/* Expanded Permissions Matrix */}
                    {isExpanded && (
                      <tr className="bg-white">
                        <td colSpan={6} className="px-6 py-4">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <h4 className="text-[11px] font-bold uppercase text-[#5A634A] tracking-wider">
                                Permission Matrix
                              </h4>
                              {!role.isSystem && (
                                <div className="flex gap-2">
                                  {isEditingPerms ? (
                                    <>
                                      <button
                                        onClick={() => savePermissions(role.id)}
                                        className="px-3 py-1 bg-emerald-500/20 text-emerald-700 text-[11px] font-bold rounded-lg border border-emerald-500/30 hover:bg-emerald-500/30"
                                      >
                                        Save Permissions
                                      </button>
                                      <button
                                        onClick={() => setIsEditingPerms(false)}
                                        className="px-3 py-1 bg-[#F4F5F2] text-[#5A634A] text-[11px] font-bold rounded-lg border border-[#3D4F24]/20 hover:text-[#1F2912]"
                                      >
                                        Cancel
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      onClick={() => startEditPermissions(role)}
                                      className="px-3 py-1 bg-[#E59A1C]/15 text-[#C27B0E] text-[11px] font-bold rounded-lg border border-[#E59A1C]/35 hover:bg-[#3D4F24] hover:text-white hover:border-[#3D4F24] transition-colors cursor-pointer"
                                    >
                                      <Edit3 className="w-3 h-3 inline mr-1" />Edit Permissions
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>

                            {resources.length === 0 ? (
                              <p className="text-xs text-[#5A634A] py-4">Loading permissions catalog...</p>
                            ) : (
                              <div className="space-y-2">
                                {resources.map((resource) => {
                                  const resPerms = catalog[resource] || [];
                                  const activeIds = isEditingPerms ? editingPermissions : rolePermIds;
                                  const allSelected =
                                    resPerms.length > 0 && resPerms.every((p) => activeIds.includes(p.id));

                                  return (
                                    <div
                                      key={resource}
                                      className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white border border-[#3D4F24]/15"
                                    >
                                      <div className="flex items-center gap-2 min-w-[140px]">
                                        <span className="font-semibold text-[#1F2912] capitalize">{resource.replace(/_/g, ' ')}</span>
                                        {!role.isSystem && isEditingPerms && (
                                          <button
                                            onClick={() => toggleResourcePerms(resource)}
                                            className="text-[10px] text-[#C27B0E] hover:text-[#C27B0E] font-semibold"
                                          >
                                            {allSelected ? 'None' : 'All'}
                                          </button>
                                        )}
                                      </div>

                                      <div className="flex flex-wrap gap-2">
                                        {resPerms.map((p) => {
                                          const isChecked = activeIds.includes(p.id);
                                          return (
                                            <button
                                              key={p.id}
                                              type="button"
                                              disabled={!isEditingPerms || role.isSystem}
                                              onClick={() => togglePermission(p.id)}
                                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all flex items-center gap-1.5 ${
                                                isChecked
                                                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700'
                                                  : 'bg-[#F4F5F2] border-[#3D4F24]/20 text-[#5A634A]'
                                              }`}
                                            >
                                              {isChecked && <Check className="w-3 h-3" />}
                                              <span className="capitalize">{p.action}</span>
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#5A634A] text-xs">
                    <Shield className="w-8 h-8 mx-auto mb-2 text-[#5A634A]" />
                    No roles found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Role Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md bg-[#151921] border border-[#3D4F24]/20 rounded-2xl p-6 text-[#1F2912] shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#3D4F24]/15 mb-4">
              <h3 className="text-base font-bold text-[#1F2912]">Create Role</h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-[#5A634A] hover:text-[#1F2912]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#3D4F24] mb-1">Role Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Front Desk"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3D4F24] mb-1">Description</label>
                <textarea
                  placeholder="Describe the role..."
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
                  Create Role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
