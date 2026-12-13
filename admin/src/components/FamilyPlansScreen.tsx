import React, { useMemo, useState } from 'react';
import { FamilyPlanItem } from '../types';
import {
  Check,
  Copy,
  Gift,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
  Calendar,
  Percent,
  Phone,
  Mail,
} from 'lucide-react';

interface FamilyPlansScreenProps {
  plans: FamilyPlanItem[];
  onCreatePlan: (payload: {
    familyName: string;
    code?: string;
    packageName: string;
    stayDays: number;
    discountPercent: number;
    contactPhone?: string;
    contactEmail?: string;
    expiresAt?: string;
    notes?: string;
  }) => Promise<void>;
  onTogglePlanStatus: (id: string, isActive: boolean) => Promise<void>;
  onDeletePlan: (id: string) => Promise<void>;
}

const PACKAGE_PRESETS = [
  { name: 'Weekend Family Escape', days: 3, discount: 10 },
  { name: 'Weekly Family Retreat', days: 7, discount: 15 },
  { name: 'Extended VIP Family Stay', days: 14, discount: 20 },
  { name: 'Holiday Family Celebration', days: 5, discount: 12 },
];

export const FamilyPlansScreen: React.FC<FamilyPlansScreenProps> = ({
  plans,
  onCreatePlan,
  onTogglePlanStatus,
  onDeletePlan,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [familyName, setFamilyName] = useState('');
  const [code, setCode] = useState('');
  const [packageName, setPackageName] = useState('Weekend Family Escape');
  const [stayDays, setStayDays] = useState<number>(3);
  const [discountPercent, setDiscountPercent] = useState<number>(10);
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [notes, setNotes] = useState('');

  const filteredPlans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return plans;
    return plans.filter(
      (p) =>
        p.code.toLowerCase().includes(q) ||
        p.familyName.toLowerCase().includes(q) ||
        p.packageName.toLowerCase().includes(q) ||
        (p.contactPhone || '').toLowerCase().includes(q)
    );
  }, [plans, searchQuery]);

  const activeCount = plans.filter((p) => p.isActive).length;
  const totalUses = plans.reduce((acc, p) => acc + (p.ordersCount || 0), 0);
  const avgDiscount =
    plans.length > 0
      ? Math.round(plans.reduce((acc, p) => acc + p.discountPercent, 0) / plans.length)
      : 0;

  const generateCode = (name: string) => {
    const clean = name
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 5) || 'ADAMA';
    const rand = Math.floor(100 + Math.random() * 900);
    setCode(`FAM-${clean}-${rand}`);
  };

  const handleCopy = (id: string, text: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const resetForm = () => {
    setFamilyName('');
    setCode('');
    setPackageName('Weekend Family Escape');
    setStayDays(3);
    setDiscountPercent(10);
    setContactPhone('');
    setContactEmail('');
    setExpiresAt('');
    setNotes('');
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyName.trim()) {
      setFormError('Family or Guest Group Name is required.');
      return;
    }
    if (discountPercent <= 0 || discountPercent > 100) {
      setFormError('Discount percentage must be between 1% and 100%.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await onCreatePlan({
        familyName: familyName.trim(),
        code: code.trim() || undefined,
        packageName: packageName.trim() || 'Family Stay Package',
        stayDays: Number(stayDays) || 1,
        discountPercent: Number(discountPercent),
        contactPhone: contactPhone.trim() || undefined,
        contactEmail: contactEmail.trim() || undefined,
        expiresAt: expiresAt || undefined,
        notes: notes.trim() || undefined,
      });
      resetForm();
      setIsAddModalOpen(false);
    } catch (err: any) {
      setFormError(err?.message || 'Failed to register family plan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div id="family-plans-screen" className="space-y-6">
      {/* Header & Summary */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#181B21] p-5 rounded-2xl border border-slate-800/80">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Gift className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-white">Family Plan Loyalty Codes</h2>
          </div>
          <p className="text-xs text-slate-400">
            Register returning families with unique ETB dining discount codes instead of guest accounts. Guests still scan a Table or Room QR code first to dine or order.
          </p>
        </div>

        <button
          id="btn-create-family-plan"
          onClick={() => setIsAddModalOpen(true)}
          className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm rounded-xl transition-all flex items-center gap-2 shrink-0 shadow-lg shadow-amber-500/20"
        >
          <Plus className="w-4 h-4" />
          Register Family Plan
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#181B21] border border-slate-800/80 rounded-2xl p-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Registered Plans</p>
          <p className="text-2xl font-bold text-white mt-1">{plans.length}</p>
        </div>
        <div className="bg-[#181B21] border border-slate-800/80 rounded-2xl p-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Active Packages</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">{activeCount}</p>
        </div>
        <div className="bg-[#181B21] border border-slate-800/80 rounded-2xl p-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Avg Dining Discount</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">{avgDiscount}%</p>
        </div>
        <div className="bg-[#181B21] border border-slate-800/80 rounded-2xl p-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Orders Redeemed</p>
          <p className="text-2xl font-bold text-sky-400 mt-1">{totalUses}</p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by unique code (e.g. FAM-ADAMA-10), family name, phone, or package..."
          className="w-full pl-10 pr-4 py-2.5 bg-[#181B21] border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
        />
      </div>

      {/* Plans Grid */}
      {filteredPlans.length === 0 ? (
        <div className="bg-[#181B21] border border-slate-800/80 rounded-2xl p-10 text-center">
          <Gift className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <h3 className="text-white font-semibold mb-1">No Family Plans Found</h3>
          <p className="text-xs text-slate-400">
            Create a unique Family Plan code to reward repeat guests with multi-day stay dining discounts in ETB.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredPlans.map((plan) => {
            const isExpired = plan.expiresAt ? new Date(plan.expiresAt).getTime() < Date.now() : false;
            return (
              <div
                key={plan.id}
                className={`bg-[#181B21] border rounded-2xl p-5 flex flex-col justify-between transition-all ${
                  plan.isActive && !isExpired
                    ? 'border-slate-800 hover:border-amber-500/40'
                    : 'border-slate-800/50 opacity-75'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-xs font-bold tracking-wider">
                        {plan.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(plan.id, plan.code)}
                        className="ml-2 p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 align-middle"
                        title="Copy Family Code"
                      >
                        {copiedId === plan.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onTogglePlanStatus(plan.id, !plan.isActive)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                        isExpired
                          ? 'bg-red-500/15 text-red-300 border-red-500/30'
                          : plan.isActive
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : 'bg-slate-800 text-slate-400 border-slate-700'
                      }`}
                    >
                      {isExpired ? 'Expired' : plan.isActive ? 'Active' : 'Paused'}
                    </button>
                  </div>

                  <h3 className="text-base font-bold text-white">{plan.familyName}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{plan.packageName}</p>

                  <div className="grid grid-cols-3 gap-2 mt-4 p-3 rounded-xl bg-[#111317] border border-slate-800/80 text-center">
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase">Discount</p>
                      <p className="text-sm font-bold text-emerald-400">{plan.discountPercent}% OFF</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase">Stay Plan</p>
                      <p className="text-sm font-bold text-white">{plan.stayDays} Days</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase">Orders</p>
                      <p className="text-sm font-bold text-sky-400">{plan.ordersCount || 0}</p>
                    </div>
                  </div>

                  {(plan.contactPhone || plan.contactEmail || plan.expiresAt) && (
                    <div className="mt-3 space-y-1 text-xs text-slate-400">
                      {plan.contactPhone && (
                        <div className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-slate-500" />
                          <span>{plan.contactPhone}</span>
                        </div>
                      )}
                      {plan.contactEmail && (
                        <div className="flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-slate-500" />
                          <span className="truncate">{plan.contactEmail}</span>
                        </div>
                      )}
                      {plan.expiresAt && (
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-500" />
                          <span>Valid until {new Date(plan.expiresAt).toLocaleDateString()}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {plan.notes && (
                    <p className="mt-2.5 text-[11px] text-slate-400 italic line-clamp-2">"{plan.notes}"</p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-slate-800/80">
                  <span className="text-[11px] text-slate-500">
                    ETB subtotal discount on QR dine/room orders
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeletePlan(plan.id)}
                    className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                    title="Delete Family Plan"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Register Family Plan Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-[#181B21] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 bg-[#111317] border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <h3 className="text-base font-bold text-white">Register Family Stay Package</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Package Preset
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {PACKAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => {
                        setPackageName(preset.name);
                        setStayDays(preset.days);
                        setDiscountPercent(preset.discount);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        packageName === preset.name
                          ? 'border-amber-500 bg-amber-500/10 text-amber-200'
                          : 'border-slate-800 bg-[#111317] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <p className="text-xs font-semibold truncate">{preset.name}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {preset.days} days • {preset.discount}% off ETB
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Family Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={familyName}
                    onChange={(e) => setFamilyName(e.target.value)}
                    placeholder="e.g. Kebede Family"
                    className="w-full px-3 py-2 bg-[#111317] border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Unique Family Code
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      placeholder="Auto-generated if empty"
                      className="w-full px-3 py-2 bg-[#111317] border border-slate-700 rounded-xl text-sm font-mono text-amber-300 uppercase focus:outline-none focus:border-amber-500"
                    />
                    <button
                      type="button"
                      onClick={() => generateCode(familyName)}
                      className="px-2.5 py-2 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 rounded-xl shrink-0"
                    >
                      Gen
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-3 sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Stay Days
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={stayDays}
                    onChange={(e) => setStayDays(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#111317] border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="col-span-3 sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Discount (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      step={0.5}
                      value={discountPercent}
                      onChange={(e) => setDiscountPercent(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[#111317] border border-slate-700 rounded-xl text-sm text-emerald-400 font-bold focus:outline-none focus:border-amber-500"
                    />
                    <Percent className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
                <div className="col-span-3 sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Expires On
                  </label>
                  <input
                    type="date"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full px-3 py-2 bg-[#111317] border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Contact Phone
                  </label>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+251 9..."
                    className="w-full px-3 py-2 bg-[#111317] border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="family@example.com"
                    className="w-full px-3 py-2 bg-[#111317] border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Complimentary kids drink or stay package notes..."
                  className="w-full px-3 py-2 bg-[#111317] border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-sm font-bold rounded-xl"
                >
                  {submitting ? 'Saving...' : 'Create Family Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
