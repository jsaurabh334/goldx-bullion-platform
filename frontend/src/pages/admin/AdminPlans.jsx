import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import { Layers, Plus, Edit2, Trash2, TrendingUp, Calendar, ShieldCheck, Check, Sparkles, X, Search, AlertTriangle } from 'lucide-react';

export const AdminPlans = () => {
  const { plans, investments, createPlan, updatePlan, deletePlan } = useApp();
  const [showModal, setShowModal] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [planToDelete, setPlanToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    dailyRoi: 0.3333,
    monthlyRoi: 10.0,
    tenureDays: 90,
    minAmount: 100,
    maxAmount: 50000,
    category: 'USDT FD · 10%/mo (3 Months)',
    description: '',
    compounding: false,
    popular: false,
    status: 'active',
  });

  const [planError, setPlanError] = useState('');

  const planUsageMap = useMemo(() => {
    const map = new Map();
    for (const inv of investments || []) {
      const pid = inv.planId;
      if (!pid) continue;
      const cur = map.get(pid) || { active: 0, total: 0, capital: 0 };
      cur.total += 1;
      if (String(inv.status || '').toLowerCase() === 'active') {
        cur.active += 1;
        cur.capital += Number(inv.amount || 0);
      }
      map.set(pid, cur);
    }
    return map;
  }, [investments]);

  const filteredPlans = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return (plans || []).filter((p) => {
      const st = String(p.status || 'active').toLowerCase();
      const matchesStatus = statusFilter === 'ALL' || st === statusFilter.toLowerCase();
      const matchesSearch =
        !q ||
        (p.name || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [plans, statusFilter, searchTerm]);

  const openCreateModal = () => {
    setEditingPlanId(null);
    setPlanError('');
    setFormData({
      name: '',
      dailyRoi: 0.3333,
      monthlyRoi: 10.0,
      tenureDays: 90,
      minAmount: 100,
      maxAmount: 50000,
      category: 'USDT FD · 10%/mo (3 Months)',
      description: '',
      compounding: false,
      popular: false,
      status: 'active',
    });
    setShowModal(true);
  };

  const openEditModal = (plan) => {
    setEditingPlanId(plan.id);
    setPlanError('');
    setFormData({
      name: plan.name || '',
      dailyRoi: plan.dailyRoi ?? 0.3333,
      monthlyRoi: plan.monthlyRoi ?? Number(((plan.dailyRoi || 0.3333) * 30).toFixed(2)),
      tenureDays: plan.tenureDays ?? 90,
      minAmount: Math.max(100, plan.minAmount ?? 100),
      maxAmount: plan.maxAmount ?? 50000,
      category: plan.category || 'USDT FD',
      description: plan.description || '',
      compounding: Boolean(plan.compounding),
      popular: Boolean(plan.popular),
      status: plan.status || 'active',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setPlanError('');
    const monthly = parseFloat(formData.monthlyRoi) || Number((parseFloat(formData.dailyRoi || 0) * 30).toFixed(2));
    const daily = parseFloat(formData.dailyRoi) || Number((monthly / 30).toFixed(4));
    const payload = {
      ...formData,
      monthlyRoi: monthly,
      dailyRoi: daily,
      tenureDays: parseInt(formData.tenureDays, 10),
      minAmount: Math.max(100, parseFloat(formData.minAmount) || 100),
      maxAmount: parseFloat(formData.maxAmount),
    };
    const res = editingPlanId
      ? await updatePlan(editingPlanId, payload)
      : await createPlan(payload);
    if (!res?.success) {
      setPlanError(res?.error || `Could not ${editingPlanId ? 'update' : 'create'} plan.`);
      return;
    }
    setShowModal(false);
    setEditingPlanId(null);
  };

  const openDeleteModal = (plan) => {
    setDeleteError('');
    setPlanToDelete(plan);
  };

  const handleConfirmDelete = async () => {
    if (!planToDelete) return;
    setIsDeleting(true);
    setDeleteError('');
    const res = await deletePlan(planToDelete.id);
    setIsDeleting(false);
    if (!res?.success) {
      setDeleteError(res?.error || 'Could not delete this FD plan.');
      return;
    }
    setPlanToDelete(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight text-balance">
            Forex USDT Plans
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Yield tiers, tenures, and capital allocation limits
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus size={15} strokeWidth={1.75} className="text-amber-400" />
          <span>New Plan</span>
        </button>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 text-xs">
        <div className="flex items-center gap-1.5">
          {[
            { id: 'ALL', label: 'All Plans', count: (plans || []).length },
            { id: 'active', label: 'Active', count: (plans || []).filter((p) => (p.status || 'active').toLowerCase() === 'active').length },
            { id: 'paused', label: 'Paused', count: (plans || []).filter((p) => (p.status || 'active').toLowerCase() === 'paused').length },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg font-medium transition flex items-center gap-1.5 ${
                statusFilter === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>{tab.label}</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${statusFilter === tab.id ? 'bg-amber-400 text-slate-950 font-bold' : 'bg-slate-200 text-slate-600'}`}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-64 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 focus-within:ring-1 focus-within:ring-slate-900">
          <Search size={13} className="text-slate-400 shrink-0" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search FD plans..."
            aria-label="Search FD plans"
            className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          {searchTerm && (
            <button type="button" onClick={() => setSearchTerm('')} className="text-slate-400 hover:text-slate-700">
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Plans Grid */}
      {filteredPlans.length === 0 ? (
        <div className="p-10 rounded-xl bg-white border border-slate-200 text-center space-y-2">
          <p className="text-sm font-medium text-slate-700">No FD plans match your filter.</p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('ALL');
              setSearchTerm('');
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium"
          >
            Reset Filters
          </button>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 tabular-nums">
        {filteredPlans.map((p) => {
          const usage = planUsageMap.get(p.id) || { active: 0, total: 0, capital: 0 };
          return (
          <div
            key={p.id}
            className={`p-5 rounded-xl bg-white border transition flex flex-col justify-between hover:border-slate-300 relative ${
              p.popular ? 'border-slate-900' : 'border-slate-200'
            }`}
          >
            {p.popular && (
              <span className="absolute -top-2.5 right-4 px-2.5 py-0.5 rounded-md bg-slate-900 text-amber-400 font-semibold text-[10px] uppercase tracking-wider">
                Most Popular
              </span>
            )}

            <div className="space-y-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200 inline-block truncate max-w-[165px]">
                    {p.category}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                        p.status === 'paused' ? 'bg-slate-50 text-slate-600 border-slate-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {p.status === 'paused' ? 'Paused' : 'Active'}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditModal(p)}
                      aria-label={`Edit ${p.name}`}
                      title={`Edit ${p.name}`}
                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openDeleteModal(p)}
                      aria-label={`Delete ${p.name}`}
                      title={usage.active > 0 ? `${usage.active} active FD(s) running` : `Delete ${p.name}`}
                      className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/70 transition"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <h3 className="text-xl font-bold text-slate-900 font-['Space_Grotesk'] pt-1">{p.name}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{p.description}</p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                <div className="flex justify-between items-baseline">
                  <span className="text-xs uppercase font-semibold text-slate-500">Monthly Interest:</span>
                  <span className="text-2xl font-bold text-emerald-700 font-mono">
                    {Number(p.monthlyRoi || (p.dailyRoi * 30).toFixed(2))}% / mo
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Daily FD Wallet Credit:</span>
                  <span className="font-bold text-emerald-700 font-mono">{p.dailyRoi}% / day</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">FD Tenure:</span>
                  <span className="font-bold text-slate-900 font-mono">{Math.round((p.tenureDays || 90) / 30)} Months ({p.tenureDays} Days)</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Total Maturity ROI:</span>
                  <span className="font-bold text-amber-800 font-mono">
                    {(Number(p.monthlyRoi || (p.dailyRoi * 30)) * ((p.tenureDays || 90) / 30)).toFixed(1)}%
                  </span>
                </div>
              </div>

              <div className="space-y-2 text-sm text-slate-700 border-t border-slate-100 pt-3">
                <div className="flex justify-between">
                  <span className="text-slate-500">Min Investment:</span>
                  <strong className="font-mono text-slate-900">{formatUSDT(p.minAmount)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Max Investment:</span>
                  <strong className="font-mono text-slate-900">{formatUSDT(p.maxAmount)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Compounding:</span>
                  <span className="font-semibold text-slate-900">{p.compounding ? 'Enabled' : 'Simple ROI'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">FD Contracts:</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {usage.active} active · {usage.total} total ({formatUSDT(usage.capital, false)})
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-6">
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-semibold bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 w-full justify-center">
                <ShieldCheck size={16} /> 100% Forex USDT Managed Liquidity
              </span>
            </div>
          </div>
          );
        })}
      </div>
      )}

      {/* Add Plan Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <form
            onSubmit={handleSubmit}
            className="relative w-full max-w-lg bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 sm:p-8 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900 font-['Space_Grotesk']">
                {editingPlanId ? 'Edit Forex USDT Plan' : 'Create New Forex USDT Plan'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowModal(false);
                  setEditingPlanId(null);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            {planError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {planError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-semibold mb-1 text-sm">Plan Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Royal Gold FD 90"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1 text-sm">Monthly Interest (%) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={formData.monthlyRoi ?? ''}
                  onChange={(e) => {
                    const m = e.target.value;
                    const d = m !== '' ? Number((parseFloat(m) / 30).toFixed(4)) : '';
                    setFormData({ ...formData, monthlyRoi: m, dailyRoi: d });
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-emerald-700 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1 text-sm">Daily FD Rate (%) *</label>
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={formData.dailyRoi}
                  onChange={(e) => {
                    const d = e.target.value;
                    const m = d !== '' ? Number((parseFloat(d) * 30).toFixed(2)) : '';
                    setFormData({ ...formData, dailyRoi: d, monthlyRoi: m });
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-900 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1 text-sm">Tenure (Days) *</label>
                <input
                  type="number"
                  required
                  value={formData.tenureDays}
                  onChange={(e) => setFormData({ ...formData, tenureDays: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-900 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1 text-sm">Min Deposit Amount (USDT) *</label>
                <input
                  type="number"
                  required
                  value={formData.minAmount}
                  onChange={(e) => setFormData({ ...formData, minAmount: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-900 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1 text-sm">Max Deposit Amount (USDT) *</label>
                <input
                  type="number"
                  required
                  value={formData.maxAmount}
                  onChange={(e) => setFormData({ ...formData, maxAmount: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-900 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1 text-sm">Category Label</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-900"
                >
                  {formData.category &&
                    ![
                      'USDT FD · 10%/mo (3 Months)',
                      'USDT FD · 13.4%/mo (6 Months)',
                      'USDT FD · 16.66%/mo (12 Months)',
                      'Daily Return',
                      'Fixed Maturity',
                      'High Net Worth',
                    ].includes(formData.category) && (
                      <option value={formData.category}>{formData.category}</option>
                    )}
                  <option value="USDT FD · 10%/mo (3 Months)">USDT FD · 10%/mo (3 Months)</option>
                  <option value="USDT FD · 13.4%/mo (6 Months)">USDT FD · 13.4%/mo (6 Months)</option>
                  <option value="USDT FD · 16.66%/mo (12 Months)">USDT FD · 16.66%/mo (12 Months)</option>
                  <option value="Daily Return">Daily Return (Standard Payout)</option>
                  <option value="Fixed Maturity">Fixed Maturity Term Contract</option>
                  <option value="High Net Worth">High Net Worth VIP Tier</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1 text-sm">Plan Status</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-900"
                >
                  <option value="active">Active (Open for New FDs)</option>
                  <option value="paused">Paused (Hidden from New Subscriptions)</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-semibold mb-1 text-sm">Description for Investors</label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Explain return calculation, tenure, and capital safety..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                />
              </div>
            </div>

              <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowModal(false);
                  setEditingPlanId(null);
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-semibold text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm shadow-xs"
              >
                {editingPlanId ? 'Save Changes' : 'Create Plan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Plan Confirmation Modal */}
      {planToDelete && (() => {
        const usage = planUsageMap.get(planToDelete.id) || { active: 0, total: 0, capital: 0 };
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
            <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                    <AlertTriangle size={20} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 font-['Space_Grotesk']">Delete FD Plan</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{planToDelete.name}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPlanToDelete(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Yield &amp; Tenure:</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {planToDelete.monthlyRoi}%/mo · {planToDelete.tenureDays} days
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Active Contracts:</span>
                  <span className={`font-mono font-semibold ${usage.active > 0 ? 'text-rose-700' : 'text-slate-900'}`}>
                    {usage.active} active ({formatUSDT(usage.capital, false)})
                  </span>
                </div>
              </div>

              {usage.active > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium">
                  This plan has <strong>{usage.active}</strong> running FD contract(s). Active plans cannot be deleted until settled — you can pause it instead.
                </div>
              )}

              {deleteError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {deleteError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPlanToDelete(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeleting || usage.active > 0}
                  onClick={handleConfirmDelete}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs transition flex items-center gap-1.5"
                >
                  <Trash2 size={13} />
                  <span>{isDeleting ? 'Deleting...' : 'Confirm Delete'}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
