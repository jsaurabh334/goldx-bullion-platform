import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatUSDT } from '../../utils/formatters';
import { Layers, Plus, Edit2, TrendingUp, Calendar, ShieldCheck, Check, Sparkles, X } from 'lucide-react';

export const AdminPlans = () => {
  const { plans, createPlan, updatePlan } = useApp();
  const [showModal, setShowModal] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState(null);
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

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 tabular-nums">
        {(plans || []).map((p) => (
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
                  <span className="text-[11px] font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200 inline-block">
                    {p.category}
                  </span>
                  <div className="flex items-center gap-1.5">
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
                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                    >
                      <Edit2 size={14} />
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
              </div>
            </div>

            <div className="pt-6">
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-semibold bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 w-full justify-center">
                <ShieldCheck size={16} /> 100% Forex USDT Managed Liquidity
              </span>
            </div>
          </div>
        ))}
      </div>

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

              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-semibold mb-1 text-sm">Category Label</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-900"
                >
                  <option value="Daily Return">Daily Return (Standard Payout)</option>
                  <option value="Fixed Maturity">Fixed Maturity Term Contract</option>
                  <option value="High Net Worth">High Net Worth VIP Tier</option>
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
    </div>
  );
};
