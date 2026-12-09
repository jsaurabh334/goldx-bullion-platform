import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  TrendingUp,
  Percent,
  Layers,
  Award,
  Sparkles,
  Users,
  ShieldAlert,
  ShieldCheck,
  Plus,
  Play,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  Coins,
  ArrowUpRight,
  RefreshCw,
} from 'lucide-react';

export const AdminEarningsHub = () => {
  const {
    earningsConfig,
    earningsLevels,
    earningsRanks,
    earningsBonanzas,
    adminEarningsSummary,
    updateEarningsConfig,
    createLevelConfig,
    updateLevelConfig,
    deleteLevelConfig,
    createRankConfig,
    updateRankConfig,
    deleteRankConfig,
    createBonanzaCampaign,
    updateBonanzaCampaign,
    triggerPassiveAccrual,
    refreshDatabaseData,
    usersList,
    ledger,
  } = useApp();

  const [activeTab, setActiveTab] = useState('overview'); // overview, passive, referral, levels, ranks, bonanzas, attribution
  const [loadingAction, setLoadingAction] = useState(false);
  const [feedback, setFeedback] = useState({ message: '', type: '' });

  // Passive config form
  const [passiveForm, setPassiveForm] = useState({
    passiveMonthlyRate: earningsConfig?.passiveMonthlyRate ?? 10,
    passiveMinRate: earningsConfig?.passiveMinRate ?? 6,
    passiveMaxRate: earningsConfig?.passiveMaxRate ?? 10,
    passiveEnabled: earningsConfig?.passiveEnabled ?? true,
    passiveComplianceApproved: earningsConfig?.passiveComplianceApproved ?? true,
  });

  // Direct referral config form
  const [referralForm, setReferralForm] = useState({
    directReferralPercent: earningsConfig?.directReferralPercent ?? 3,
    directReferralMinTx: earningsConfig?.directReferralMinTx ?? 10,
    directReferralMaxTx: earningsConfig?.directReferralMaxTx ?? 50000,
    directReferralEnabled: earningsConfig?.directReferralEnabled ?? true,
    activationFee: earningsConfig?.activationFee ?? 100,
    levelUpgradeFee: earningsConfig?.levelUpgradeFee ?? 1000,
  });

  useEffect(() => {
    if (!earningsConfig) return;
    setPassiveForm({
      passiveMonthlyRate: earningsConfig.passiveMonthlyRate ?? 10,
      passiveMinRate: earningsConfig.passiveMinRate ?? 6,
      passiveMaxRate: earningsConfig.passiveMaxRate ?? 10,
      passiveEnabled: earningsConfig.passiveEnabled ?? true,
      passiveComplianceApproved: earningsConfig.passiveComplianceApproved ?? true,
    });
    setReferralForm({
      directReferralPercent: earningsConfig.directReferralPercent ?? 3,
      directReferralMinTx: earningsConfig.directReferralMinTx ?? 10,
      directReferralMaxTx: earningsConfig.directReferralMaxTx ?? 50000,
      directReferralEnabled: earningsConfig.directReferralEnabled ?? true,
      activationFee: earningsConfig.activationFee ?? 100,
      levelUpgradeFee: earningsConfig.levelUpgradeFee ?? 1000,
    });
  }, [earningsConfig]);

  // Modal / Add Level
  const [showLevelModal, setShowLevelModal] = useState(false);
  const [editingLevelId, setEditingLevelId] = useState(null);
  const [levelForm, setLevelForm] = useState({
    levelNumber: (earningsLevels?.length || 0) + 1,
    name: '',
    rewardAmount: 100,
    requiredReferrals: 3,
    requiredTeamVolume: 1000,
    upgradeFee: 1000,
    active: true,
  });

  // Modal / Add Rank
  const [showRankModal, setShowRankModal] = useState(false);
  const [editingRankId, setEditingRankId] = useState(null);
  const [rankForm, setRankForm] = useState({
    name: '',
    order: (earningsRanks?.length || 0) + 1,
    rewardPercent: 2,
    fixedReward: 100,
    requiredVolume: 2500,
    requiredDirects: 0,
    badgeIcon: 'Award',
    active: true,
  });

  // Modal / Add Bonanza
  const [showBonanzaModal, setShowBonanzaModal] = useState(false);
  const [editingBonanzaId, setEditingBonanzaId] = useState(null);
  const [bonanzaForm, setBonanzaForm] = useState({
    title: '',
    description: '',
    bannerUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
    bonusPercent: 5,
    minInvestment: 500,
    maxInvestment: 10000,
    maxBonus: 500,
    budget: 25000,
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
    active: true,
  });

  const showMsg = (msg, type = 'success') => {
    setFeedback({ message: msg, type });
    setTimeout(() => setFeedback({ message: '', type: '' }), 5000);
  };

  const handleSavePassive = async (e) => {
    e.preventDefault();
    setLoadingAction(true);
    const updated = {
      ...earningsConfig,
      ...passiveForm,
    };
    const res = await updateEarningsConfig(updated);
    setLoadingAction(false);
    if (res.success) {
      showMsg('Passive income configuration updated successfully!');
    } else {
      showMsg(res.error || 'Failed to update configuration', 'error');
    }
  };

  const handleSaveReferral = async (e) => {
    e.preventDefault();
    setLoadingAction(true);
    const updated = {
      ...earningsConfig,
      ...referralForm,
    };
    const res = await updateEarningsConfig(updated);
    setLoadingAction(false);
    if (res.success) {
      showMsg('Direct referral & fees rules updated successfully!');
    } else {
      showMsg(res.error || 'Failed to update rules', 'error');
    }
  };

  const handleRunPassiveAccrual = async () => {
    setLoadingAction(true);
    const res = await triggerPassiveAccrual();
    setLoadingAction(false);
    if (res.success) {
      showMsg(res.data?.message || 'Accrual run complete!');
      refreshDatabaseData(true);
    } else {
      showMsg(res.error || 'Accrual run failed', 'error');
    }
  };

  const openCreateLevelModal = () => {
    setEditingLevelId(null);
    setLevelForm({
      levelNumber: (earningsLevels?.length || 0) + 1,
      name: '',
      rewardAmount: 100,
      requiredReferrals: 3,
      requiredTeamVolume: 1000,
      upgradeFee: 1000,
      active: true,
    });
    setShowLevelModal(true);
  };

  const openEditLevelModal = (lvl) => {
    setEditingLevelId(lvl.id);
    setLevelForm({
      levelNumber: lvl.levelNumber ?? 1,
      name: lvl.name || '',
      rewardAmount: lvl.rewardAmount ?? 100,
      requiredReferrals: lvl.requiredReferrals ?? 0,
      requiredTeamVolume: lvl.requiredTeamVolume ?? 0,
      upgradeFee: lvl.upgradeFee ?? 1000,
      active: lvl.active !== false,
      createdAt: lvl.createdAt || '',
    });
    setShowLevelModal(true);
  };

  const handleAddLevelSubmit = async (e) => {
    e.preventDefault();
    if (!levelForm.name) return;
    setLoadingAction(true);
    const res = editingLevelId
      ? await updateLevelConfig(editingLevelId, levelForm)
      : await createLevelConfig(levelForm);
    setLoadingAction(false);
    if (res.success) {
      setShowLevelModal(false);
      showMsg(editingLevelId ? 'Level configuration updated!' : 'New dynamic level created!');
      setEditingLevelId(null);
      setLevelForm({
        levelNumber: (earningsLevels?.length || 0) + 2,
        name: '',
        rewardAmount: 100,
        requiredReferrals: 3,
        requiredTeamVolume: 1000,
        upgradeFee: 1000,
        active: true,
      });
    } else {
      showMsg(res.error || 'Failed to save level', 'error');
    }
  };

  const openCreateRankModal = () => {
    setEditingRankId(null);
    setRankForm({
      name: '',
      order: (earningsRanks?.length || 0) + 1,
      rewardPercent: 2,
      fixedReward: 100,
      requiredVolume: 2500,
      requiredDirects: 0,
      badgeIcon: 'Award',
      active: true,
    });
    setShowRankModal(true);
  };

  const openEditRankModal = (rnk) => {
    setEditingRankId(rnk.id);
    setRankForm({
      name: rnk.name || '',
      order: rnk.order ?? 1,
      rewardPercent: rnk.rewardPercent ?? 2,
      fixedReward: rnk.fixedReward ?? 100,
      requiredVolume: rnk.requiredVolume ?? 2500,
      requiredDirects: rnk.requiredDirects ?? 5,
      badgeIcon: rnk.badgeIcon || 'Award',
      active: rnk.active !== false,
    });
    setShowRankModal(true);
  };

  const handleAddRankSubmit = async (e) => {
    e.preventDefault();
    if (!rankForm.name) return;
    setLoadingAction(true);
    const res = editingRankId
      ? await updateRankConfig(editingRankId, rankForm)
      : await createRankConfig(rankForm);
    setLoadingAction(false);
    if (res.success) {
      setShowRankModal(false);
      showMsg(editingRankId ? 'Rank tier updated & user ranks evaluated!' : 'New rank tier created & user ranks evaluated!');
      setEditingRankId(null);
      setRankForm({
        name: '',
        order: (earningsRanks?.length || 0) + 2,
        rewardPercent: 2,
        fixedReward: 100,
        requiredVolume: 2500,
        requiredDirects: 0,
        badgeIcon: 'Award',
        active: true,
      });
      refreshDatabaseData(true);
    } else {
      showMsg(res.error || 'Failed to save rank', 'error');
    }
  };

  const openCreateBonanzaModal = () => {
    setEditingBonanzaId(null);
    setBonanzaForm({
      title: '',
      description: '',
      bannerUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
      bonusPercent: 5,
      minInvestment: 500,
      maxInvestment: 10000,
      maxBonus: 500,
      budget: 25000,
      startDate: new Date().toISOString().split('T')[0],
      endDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
      active: true,
    });
    setShowBonanzaModal(true);
  };

  const openEditBonanzaModal = (b) => {
    setEditingBonanzaId(b.id);
    setBonanzaForm({
      title: b.title || '',
      description: b.description || '',
      bannerUrl: b.bannerUrl || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
      bonusPercent: b.bonusPercent ?? 5,
      minInvestment: b.minInvestment ?? 500,
      maxInvestment: b.maxInvestment ?? 10000,
      maxBonus: b.maxBonus ?? 500,
      budget: b.budget ?? 25000,
      spent: b.spent ?? 0,
      participantsCount: b.participantsCount ?? 0,
      startDate: b.startDate || new Date().toISOString().split('T')[0],
      endDate: b.endDate || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
      active: b.active !== false,
    });
    setShowBonanzaModal(true);
  };

  const handleAddBonanzaSubmit = async (e) => {
    e.preventDefault();
    if (!bonanzaForm.title) return;
    setLoadingAction(true);
    const res = editingBonanzaId
      ? await updateBonanzaCampaign(editingBonanzaId, bonanzaForm)
      : await createBonanzaCampaign(bonanzaForm);
    setLoadingAction(false);
    if (res.success) {
      setShowBonanzaModal(false);
      showMsg(editingBonanzaId ? 'Bonanza campaign updated!' : 'Bonanza campaign published!');
      setEditingBonanzaId(null);
      setBonanzaForm({
        title: '',
        description: '',
        bannerUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
        bonusPercent: 5,
        minInvestment: 500,
        maxInvestment: 10000,
        maxBonus: 500,
        budget: 25000,
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        active: true,
      });
    } else {
      showMsg(res.error || 'Failed to save bonanza', 'error');
    }
  };

  const metrics = adminEarningsSummary?.metrics || {
    totalPassiveDisbursed: 0,
    totalDirectReferral: 0,
    totalLevelRewards: 0,
    totalRankRewards: 0,
    totalBonanzaPaid: 0,
    totalActivationFees: 0,
    totalUpgradeFees: 0,
    totalEarningsDisbursed: 0,
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Earnings & Rewards Engine</h1>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
              5-Tier Architecture
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Centralized configuration & financial control for Passive, Referral, Level, Rank, and Bonanza streams.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => refreshDatabaseData()}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition flex items-center gap-2 shadow-xs"
          >
            <RefreshCw size={14} /> Refresh Data
          </button>
          <button
            onClick={handleRunPassiveAccrual}
            disabled={loadingAction || !earningsConfig?.passiveComplianceApproved}
            className={`px-4 py-2 rounded-xl text-xs font-bold text-white transition flex items-center gap-2 shadow-xs ${
              earningsConfig?.passiveComplianceApproved
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-slate-400 cursor-not-allowed'
            }`}
          >
            <Play size={14} /> Run Passive Accrual
          </button>
        </div>
      </div>

      {/* Alert / Feedback message */}
      {feedback.message && (
        <div
          className={`p-4 rounded-xl border flex items-center gap-3 text-sm font-medium ${
            feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {feedback.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Compliance Status Notice */}
      <div className="p-4 rounded-2xl border border-slate-200 bg-linear-to-r from-amber-500/10 via-amber-500/5 to-transparent flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-amber-500 text-white shrink-0 mt-0.5">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900">Regulatory Compliance & Financial Integrity Gate</h4>
            <p className="text-xs text-slate-600 mt-0.5">
              All passive monthly yields are non-guaranteed market-linked allocations. Actual payout dispatch remains subject to dual admin ledger reconciliation and verified 100 USDT account ID activation.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold border ${
              earningsConfig?.passiveComplianceApproved
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                : 'bg-amber-100 text-amber-800 border-amber-300'
            }`}
          >
            {earningsConfig?.passiveComplianceApproved ? 'Compliance Approved' : 'Compliance Pending'}
          </span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 pb-px">
        {[
          { id: 'overview', label: 'Overview & Metrics', icon: TrendingUp },
          { id: 'passive', label: '1. Passive Income', icon: Coins },
          { id: 'referral', label: '2. Direct Referral & Fees', icon: Percent },
          { id: 'levels', label: '3. Dynamic Levels', icon: Layers },
          { id: 'ranks', label: '4. Rank & Rewards Matrix', icon: Award },
          { id: 'bonanzas', label: '5. Bonanza Campaigns', icon: Sparkles },
          { id: 'attribution', label: 'Agent Attribution & Ledger', icon: Users },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-bold tracking-wide transition shrink-0 ${
                isActive
                  ? 'border-b-2 border-amber-600 text-amber-700 bg-amber-50/50'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Icon size={16} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Earnings Disbursed</span>
              <div className="text-2xl font-black text-slate-900 mt-2 font-mono">
                {Number(metrics.totalEarningsDisbursed || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} USDT
              </div>
              <p className="text-xs text-emerald-600 font-semibold mt-1 flex items-center gap-1">
                <ArrowUpRight size={14} /> Cumulative across all 5 streams
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">100 USDT ID Activation Fees</span>
              <div className="text-2xl font-black text-indigo-700 mt-2 font-mono">
                {Number(metrics.totalActivationFees || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} USDT
              </div>
              <p className="text-xs text-slate-500 font-medium mt-1">Platform ID creation revenue</p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">1,000 USDT Upgrade Fees</span>
              <div className="text-2xl font-black text-purple-700 mt-2 font-mono">
                {Number(metrics.totalUpgradeFees || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} USDT
              </div>
              <p className="text-xs text-slate-500 font-medium mt-1">Level tier upgrades collected</p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Passive Yield Disbursed</span>
              <div className="text-2xl font-black text-amber-700 mt-2 font-mono">
                {Number(metrics.totalPassiveDisbursed || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} USDT
              </div>
              <p className="text-xs text-slate-500 font-medium mt-1">Accrued on active FD plans</p>
            </div>
          </div>

          {/* Breakdown cards for the 5 categories */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <span className="text-xs font-bold text-slate-500">1. Passive Income</span>
              <div className="text-lg font-bold text-slate-900 mt-1 font-mono">
                {Number(metrics.totalPassiveDisbursed || 0).toFixed(2)} USDT
              </div>
              <span className="text-xs text-slate-500">Rate: {earningsConfig?.passiveMonthlyRate || 10}% / mo</span>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <span className="text-xs font-bold text-slate-500">2. Direct Referral</span>
              <div className="text-lg font-bold text-slate-900 mt-1 font-mono">
                {Number(metrics.totalDirectReferral || 0).toFixed(2)} USDT
              </div>
              <span className="text-xs text-slate-500">Comm: {earningsConfig?.directReferralPercent || 3}%</span>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <span className="text-xs font-bold text-slate-500">3. Level Rewards</span>
              <div className="text-lg font-bold text-slate-900 mt-1 font-mono">
                {Number(metrics.totalLevelRewards || 0).toFixed(2)} USDT
              </div>
              <span className="text-xs text-slate-500">Levels: {earningsLevels?.length || 0} active</span>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <span className="text-xs font-bold text-slate-500">4. Rank Rewards</span>
              <div className="text-lg font-bold text-slate-900 mt-1 font-mono">
                {Number(metrics.totalRankRewards || 0).toFixed(2)} USDT
              </div>
              <span className="text-xs text-slate-500">Ranks: {earningsRanks?.length || 0} tiers</span>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <span className="text-xs font-bold text-slate-500">5. Bonanza Offers</span>
              <div className="text-lg font-bold text-slate-900 mt-1 font-mono">
                {Number(metrics.totalBonanzaPaid || 0).toFixed(2)} USDT
              </div>
              <span className="text-xs text-slate-500">Campaigns: {earningsBonanzas?.length || 0}</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PASSIVE INCOME */}
      {activeTab === 'passive' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <h3 className="text-lg font-bold text-slate-900">Passive Income Configuration</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure recurring monthly investment-linked returns. Initial business recommendation: 6% to 10% monthly.
            </p>

            <form onSubmit={handleSavePassive} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Monthly Percentage (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    max="30"
                    value={passiveForm.passiveMonthlyRate}
                    onChange={(e) =>
                      setPassiveForm({ ...passiveForm, passiveMonthlyRate: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
                    required
                  />
                  <span className="text-xs text-slate-500 mt-1 block">Default target: 8.0%</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Minimum Allowed (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={passiveForm.passiveMinRate}
                    onChange={(e) =>
                      setPassiveForm({ ...passiveForm, passiveMinRate: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
                    required
                  />
                  <span className="text-xs text-slate-500 mt-1 block">Bound lower limit (6.0%)</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Maximum Allowed (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={passiveForm.passiveMaxRate}
                    onChange={(e) =>
                      setPassiveForm({ ...passiveForm, passiveMaxRate: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
                    required
                  />
                  <span className="text-xs text-slate-500 mt-1 block">Bound upper limit (10.0%)</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/50">
                  <input
                    type="checkbox"
                    id="passiveEnabled"
                    checked={passiveForm.passiveEnabled}
                    onChange={(e) => setPassiveForm({ ...passiveForm, passiveEnabled: e.target.checked })}
                    className="h-4 w-4 rounded text-amber-600 focus:ring-amber-500"
                  />
                  <label htmlFor="passiveEnabled" className="text-xs font-bold text-slate-800 cursor-pointer">
                    Enable Passive Income Facility
                    <span className="block text-xs font-normal text-slate-500">
                      When deactivated, no daily/monthly accruals are generated.
                    </span>
                  </label>
                </div>

                <div className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/50">
                  <input
                    type="checkbox"
                    id="passiveCompliance"
                    checked={passiveForm.passiveComplianceApproved}
                    onChange={(e) =>
                      setPassiveForm({ ...passiveForm, passiveComplianceApproved: e.target.checked })
                    }
                    className="h-4 w-4 rounded text-amber-600 focus:ring-amber-500"
                  />
                  <label htmlFor="passiveCompliance" className="text-xs font-bold text-slate-800 cursor-pointer">
                    Legal & Compliance Approval Granted
                    <span className="block text-xs font-normal text-slate-500">
                      Compliance gate check. Keep disabled until legal sign-off.
                    </span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={loadingAction}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition shadow-xs"
                >
                  Save Passive Configuration
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: DIRECT REFERRAL & MANDATORY FEES */}
      {activeTab === 'referral' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <h3 className="text-lg font-bold text-slate-900">Direct Referral & Platform Fees Rules</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage one-time direct referral commissions, 100 USDT ID Activation fees, and 1,000 USDT level upgrade fees.
            </p>

            <form onSubmit={handleSaveReferral} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Direct Referral Commission (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="50"
                    value={referralForm.directReferralPercent}
                    onChange={(e) =>
                      setReferralForm({
                        ...referralForm,
                        directReferralPercent: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
                    required
                  />
                  <span className="text-xs text-slate-500 mt-1 block">Default: 10% on direct referral activation</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Account ID Activation Fee (USDT)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    value={referralForm.activationFee}
                    onChange={(e) =>
                      setReferralForm({ ...referralForm, activationFee: parseFloat(e.target.value) || 100 })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-amber-50/40"
                    required
                  />
                  <span className="text-xs text-slate-500 mt-1 block">Mandatory 100 USDT one-time ID fee</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Level Upgrade Fee (USDT)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    value={referralForm.levelUpgradeFee}
                    onChange={(e) =>
                      setReferralForm({
                        ...referralForm,
                        levelUpgradeFee: parseFloat(e.target.value) || 1000,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-indigo-50/40"
                    required
                  />
                  <span className="text-xs text-slate-500 mt-1 block">Mandatory 1,000 USDT level-up fee</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Min Qualifying Transaction (USDT)
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={referralForm.directReferralMinTx}
                    onChange={(e) =>
                      setReferralForm({
                        ...referralForm,
                        directReferralMinTx: parseFloat(e.target.value) || 10,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Max Qualifying Transaction (USDT)
                  </label>
                  <input
                    type="number"
                    step="100"
                    value={referralForm.directReferralMaxTx}
                    onChange={(e) =>
                      setReferralForm({
                        ...referralForm,
                        directReferralMaxTx: parseFloat(e.target.value) || 50000,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/50">
                <input
                  type="checkbox"
                  id="directRefEnabled"
                  checked={referralForm.directReferralEnabled}
                  onChange={(e) =>
                    setReferralForm({ ...referralForm, directReferralEnabled: e.target.checked })
                  }
                  className="h-4 w-4 rounded text-amber-600 focus:ring-amber-500"
                />
                <label htmlFor="directRefEnabled" className="text-xs font-bold text-slate-800 cursor-pointer">
                  Enable Direct Referral Income Facility
                  <span className="block text-xs font-normal text-slate-500">
                    Controls whether sponsors receive instant 10% commission on eligible direct referral activities.
                  </span>
                </label>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={loadingAction}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition shadow-xs"
                >
                  Save Referral & Fee Rules
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 4: DYNAMIC LEVELS */}
      {activeTab === 'levels' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Dynamic Level Income Structure</h3>
              <p className="text-xs text-slate-500">
                Create unlimited tiers with configurable fixed rewards, referral volume criteria, and the 1,000 USDT upgrade fee.
              </p>
            </div>
            <button
              onClick={openCreateLevelModal}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 transition flex items-center gap-2 shadow-xs"
            >
              <Plus size={16} /> Add New Level
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-bold">
                  <th className="p-3.5">Tier</th>
                  <th className="p-3.5">Level Name</th>
                  <th className="p-3.5">Fixed Reward</th>
                  <th className="p-3.5">Upgrade Fee</th>
                  <th className="p-3.5">Required Directs</th>
                  <th className="p-3.5">Team Volume</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(earningsLevels || []).map((lvl) => (
                  <tr key={lvl.id} className="hover:bg-slate-50/60 transition">
                    <td className="p-3.5 font-bold text-slate-900">Level {lvl.levelNumber}</td>
                    <td className="p-3.5 font-semibold text-slate-800">{lvl.name}</td>
                    <td className="p-3.5 font-mono font-bold text-emerald-700">{lvl.rewardAmount} USDT</td>
                    <td className="p-3.5 font-mono text-purple-700 font-semibold">{lvl.upgradeFee || 1000} USDT</td>
                    <td className="p-3.5 font-medium text-slate-600">{lvl.requiredReferrals} users</td>
                    <td className="p-3.5 font-mono text-slate-600">{lvl.requiredTeamVolume} USDT</td>
                    <td className="p-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                          lvl.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {lvl.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEditLevelModal(lvl)}
                          aria-label={`Edit ${lvl.name}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          onClick={() => deleteLevelConfig(lvl.id)}
                          aria-label={`Delete ${lvl.name}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: RANK & REWARDS MATRIX */}
      {activeTab === 'ranks' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Rank & Rewards Matrix</h3>
              <p className="text-xs text-slate-500">
                Dynamic ranks (Bronze to Apex) with configurable 2% volume rewards and milestone bonuses.
              </p>
            </div>
            <button
              onClick={openCreateRankModal}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 transition flex items-center gap-2 shadow-xs"
            >
              <Plus size={16} /> Add New Rank
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-bold">
                  <th className="p-3.5">Order</th>
                  <th className="p-3.5">Rank Title</th>
                  <th className="p-3.5">Reward %</th>
                  <th className="p-3.5">Fixed Bonus</th>
                  <th className="p-3.5">Qualifying Volume</th>
                  <th className="p-3.5">Direct Referrals</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(earningsRanks || []).map((rnk) => (
                  <tr key={rnk.id} className="hover:bg-slate-50/60 transition">
                    <td className="p-3.5 font-bold text-slate-900">#{rnk.order}</td>
                    <td className="p-3.5 font-bold text-slate-800 flex items-center gap-2">
                      <Award size={14} className="text-amber-500" />
                      {rnk.name}
                    </td>
                    <td className="p-3.5 font-mono font-bold text-amber-700">{rnk.rewardPercent}%</td>
                    <td className="p-3.5 font-mono text-emerald-700 font-bold">{rnk.fixedReward} USDT</td>
                    <td className="p-3.5 font-mono text-slate-600">{rnk.requiredVolume} USDT</td>
                    <td className="p-3.5 font-medium text-slate-600">{rnk.requiredDirects} direct users</td>
                    <td className="p-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                          rnk.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {rnk.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEditRankModal(rnk)}
                          aria-label={`Edit ${rnk.name}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          onClick={() => deleteRankConfig(rnk.id)}
                          aria-label={`Delete ${rnk.name}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: BONANZA CAMPAIGNS */}
      {activeTab === 'bonanzas' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Bonanza Promotional Campaigns</h3>
              <p className="text-xs text-slate-500">
                Configurable festive and limited-period incentive campaigns with budget enforcement.
              </p>
            </div>
            <button
              onClick={openCreateBonanzaModal}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 transition flex items-center gap-2 shadow-xs"
            >
              <Plus size={16} /> Create Bonanza Campaign
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(earningsBonanzas || []).map((b) => (
              <div key={b.id} className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                        b.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {b.active ? 'Active Campaign' : 'Concluded'}
                    </span>
                    <span className="text-xs font-mono font-bold text-amber-700">+{b.bonusPercent}% Bonus</span>
                  </div>

                  <h4 className="text-base font-bold text-slate-900 mt-2">{b.title}</h4>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">{b.description}</p>

                  <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-500 block">Min Allocation</span>
                      <span className="font-mono font-bold text-slate-800">{b.minInvestment} USDT</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-500 block">Max Bonus Cap</span>
                      <span className="font-mono font-bold text-slate-800">{b.maxBonus} USDT</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-500 block">Total Budget</span>
                      <span className="font-mono font-bold text-slate-800">{b.budget} USDT</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-500 block">Spent / Claimed</span>
                      <span className="font-mono font-bold text-emerald-700">{b.spent} USDT</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>Validity: {b.startDate} to {b.endDate}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-700">{b.participantsCount || 0} participants</span>
                    <button
                      type="button"
                      onClick={() => openEditBonanzaModal(b)}
                      aria-label={`Edit ${b.title}`}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition"
                    >
                      <Edit2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: AGENT ATTRIBUTION & FINANCIAL LEDGER */}
      {activeTab === 'attribution' && (
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Agent-to-User Downline Attribution</h3>
            <p className="text-xs text-slate-500">
              Complete visibility into which agent onboarded which users, 100 USDT ID activation status, and tier levels.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-bold">
                  <th className="p-3.5">User</th>
                  <th className="p-3.5">Sponsor / Agent</th>
                  <th className="p-3.5">ID Activation</th>
                  <th className="p-3.5">Level Tier</th>
                  <th className="p-3.5">Total Invested</th>
                  <th className="p-3.5">Deposit Wallet</th>
                  <th className="p-3.5">Joined Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(usersList || []).map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/60 transition">
                    <td className="p-3.5">
                      <div className="font-bold text-slate-900">{u.name}</div>
                      <div className="text-slate-500 font-mono text-[11px]">{u.email}</div>
                    </td>
                    <td className="p-3.5 font-mono font-semibold text-indigo-700">
                      {u.referredBy || u.assignedAgent || 'Direct Admin'}
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                          u.isActivated
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-rose-100 text-rose-800 border border-rose-300'
                        }`}
                      >
                        {u.isActivated ? 'Activated (100 USDT)' : 'Pending ID Activation'}
                      </span>
                    </td>
                    <td className="p-3.5 font-bold text-slate-800">
                      Level {u.currentLevel || 1}
                    </td>
                    <td className="p-3.5 font-mono font-bold text-slate-900">
                      {Number(u.totalInvested || 0).toFixed(2)} USDT
                    </td>
                    <td className="p-3.5 font-mono text-slate-600">
                      {Number(u.depositWallet || 0).toFixed(2)} USDT
                    </td>
                    <td className="p-3.5 text-slate-500 font-mono">{u.createdAt?.split(' ')[0] || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: ADD LEVEL */}
      {showLevelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">
              {editingLevelId ? 'Edit Dynamic Level' : 'Create New Dynamic Level'}
            </h3>
            <p className="text-xs text-slate-500 mt-1">Configure level achievement rewards and criteria.</p>

            <form onSubmit={handleAddLevelSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Level Number</label>
                <input
                  type="number"
                  min="1"
                  value={levelForm.levelNumber}
                  onChange={(e) => setLevelForm({ ...levelForm, levelNumber: parseInt(e.target.value) || 1 })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Level Name</label>
                <input
                  type="text"
                  placeholder="e.g. Platinum Ambassador"
                  value={levelForm.name}
                  onChange={(e) => setLevelForm({ ...levelForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Reward (USDT)</label>
                  <input
                    type="number"
                    step="10"
                    value={levelForm.rewardAmount}
                    onChange={(e) => setLevelForm({ ...levelForm, rewardAmount: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Upgrade Fee</label>
                  <input
                    type="number"
                    step="100"
                    value={levelForm.upgradeFee}
                    onChange={(e) => setLevelForm({ ...levelForm, upgradeFee: parseFloat(e.target.value) || 1000 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Required Directs</label>
                  <input
                    type="number"
                    value={levelForm.requiredReferrals}
                    onChange={(e) => setLevelForm({ ...levelForm, requiredReferrals: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Team Volume (USDT)</label>
                  <input
                    type="number"
                    step="500"
                    value={levelForm.requiredTeamVolume}
                    onChange={(e) => setLevelForm({ ...levelForm, requiredTeamVolume: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setShowLevelModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loadingAction}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 transition"
                >
                  {editingLevelId ? 'Save Level' : 'Create Level'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD RANK */}
      {showRankModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">
              {editingRankId ? 'Edit Rank Tier' : 'Create New Rank Tier'}
            </h3>
            <p className="text-xs text-slate-500 mt-1">Configure volume percentage and milestone rewards.</p>

            <form onSubmit={handleAddRankSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Rank Title</label>
                <input
                  type="text"
                  placeholder="e.g. Diamond Director"
                  value={rankForm.name}
                  onChange={(e) => setRankForm({ ...rankForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Rank Order</label>
                  <input
                    type="number"
                    value={rankForm.order}
                    onChange={(e) => setRankForm({ ...rankForm, order: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Reward (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={rankForm.rewardPercent}
                    onChange={(e) => setRankForm({ ...rankForm, rewardPercent: parseFloat(e.target.value) || 2 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                    required
                  />
                </div>
              </div>

                <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="admin-rank-fixed-reward" className="block text-xs font-semibold text-slate-700 uppercase mb-1">Achievement Bonus (USDT)</label>
                  <input
                    id="admin-rank-fixed-reward"
                    type="number"
                    min="0"
                    step="10"
                    value={rankForm.fixedReward}
                    onChange={(e) => setRankForm({ ...rankForm, fixedReward: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-semibold font-mono"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="admin-rank-target-volume" className="block text-xs font-semibold text-slate-700 uppercase mb-1">Target Amount (USDT)</label>
                  <input
                    id="admin-rank-target-volume"
                    type="number"
                    min="0"
                    step="100"
                    value={rankForm.requiredVolume}
                    onChange={(e) => setRankForm({ ...rankForm, requiredVolume: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-semibold font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label htmlFor="admin-rank-directs" className="block text-xs font-semibold text-slate-700 uppercase mb-1">Min Active Directs</label>
                  <input
                    id="admin-rank-directs"
                    type="number"
                    min="0"
                    step="1"
                    value={rankForm.requiredDirects}
                    onChange={(e) => setRankForm({ ...rankForm, requiredDirects: parseInt(e.target.value, 10) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-semibold font-mono"
                  />
                </div>
                <label className="flex items-center gap-2 pt-5 cursor-pointer text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={rankForm.active !== false}
                    onChange={(e) => setRankForm({ ...rankForm, active: e.target.checked })}
                    className="rounded border-slate-300 text-slate-900"
                  />
                  <span>Active (users can achieve)</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setShowRankModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loadingAction}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 transition"
                >
                  {editingRankId ? 'Save Rank' : 'Create Rank'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD BONANZA */}
      {showBonanzaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">
              {editingBonanzaId ? 'Edit Bonanza Campaign' : 'Publish Bonanza Campaign'}
            </h3>
            <p className="text-xs text-slate-500 mt-1">Create festive or milestone bonus offers.</p>

            <form onSubmit={handleAddBonanzaSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Campaign Title</label>
                <input
                  type="text"
                  placeholder="e.g. Diwali Forex USDT Bonanza"
                  value={bonanzaForm.title}
                  onChange={(e) => setBonanzaForm({ ...bonanzaForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Description</label>
                <textarea
                  rows="2"
                  placeholder="Campaign details..."
                  value={bonanzaForm.description}
                  onChange={(e) => setBonanzaForm({ ...bonanzaForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Bonus (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={bonanzaForm.bonusPercent}
                    onChange={(e) => setBonanzaForm({ ...bonanzaForm, bonusPercent: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Total Budget</label>
                  <input
                    type="number"
                    step="1000"
                    value={bonanzaForm.budget}
                    onChange={(e) => setBonanzaForm({ ...bonanzaForm, budget: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Min Investment</label>
                  <input
                    type="number"
                    step="50"
                    value={bonanzaForm.minInvestment}
                    onChange={(e) => setBonanzaForm({ ...bonanzaForm, minInvestment: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Max Bonus Cap</label>
                  <input
                    type="number"
                    step="50"
                    value={bonanzaForm.maxBonus}
                    onChange={(e) => setBonanzaForm({ ...bonanzaForm, maxBonus: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setShowBonanzaModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loadingAction}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 transition"
                >
                  {editingBonanzaId ? 'Save Campaign' : 'Publish Campaign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
