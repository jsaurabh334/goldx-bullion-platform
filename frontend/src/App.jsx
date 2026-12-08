import React, { Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';

// Layout
import { DashboardLayout } from './components/layout/DashboardLayout';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';

// Chunk-error resilient lazy loader: retries once and triggers a single guarded
// hard reload if an older open tab requests hashed assets replaced by a new deploy.
const isChunkError = (err) => {
  const msg = String(err?.message || err || '');
  return /dynamically imported module|importing a module script failed|loading chunk|chunkloaderror|unable to preload css/i.test(
    msg
  );
};

const lazyNamed = (loader, name) =>
  React.lazy(async () => {
    try {
      const module = await loader();
      return { default: module[name] };
    } catch (firstErr) {
      if (!isChunkError(firstErr)) throw firstErr;
      try {
        await new Promise((r) => setTimeout(r, 150));
        const retried = await loader();
        return { default: retried[name] };
      } catch (retryErr) {
        if (typeof window !== 'undefined' && isChunkError(retryErr)) {
          try {
            const lastReload = Number(sessionStorage.getItem('goldfx_chunk_reload') || 0);
            if (Date.now() - lastReload > 15000) {
              sessionStorage.setItem('goldfx_chunk_reload', String(Date.now()));
              window.location.reload();
              return new Promise(() => {});
            }
          } catch {}
        }
        throw retryErr;
      }
    }
  });

// Public Home (Lazy Loaded)
const LandingPage = lazyNamed(() => import('./pages/LandingPage'), 'LandingPage');

// Super Admin Pages (Lazy Loaded)
const AdminDashboard = lazyNamed(() => import('./pages/admin/AdminDashboard'), 'AdminDashboard');
const AdminUsers = lazyNamed(() => import('./pages/admin/AdminUsers'), 'AdminUsers');
const AdminPlans = lazyNamed(() => import('./pages/admin/AdminPlans'), 'AdminPlans');
const AdminInvestments = lazyNamed(() => import('./pages/admin/AdminInvestments'), 'AdminInvestments');
const AdminLedger = lazyNamed(() => import('./pages/admin/AdminLedger'), 'AdminLedger');
const AdminDeposits = lazyNamed(() => import('./pages/admin/AdminDeposits'), 'AdminDeposits');
const AdminWithdrawals = lazyNamed(() => import('./pages/admin/AdminWithdrawals'), 'AdminWithdrawals');
const AdminKYC = lazyNamed(() => import('./pages/admin/AdminKYC'), 'AdminKYC');
const AdminFraudRisk = lazyNamed(() => import('./pages/admin/AdminFraudRisk'), 'AdminFraudRisk');
const AdminAutomation = lazyNamed(() => import('./pages/admin/AdminAutomation'), 'AdminAutomation');
const AdminGateways = lazyNamed(() => import('./pages/admin/AdminGateways'), 'AdminGateways');
const AdminCommissions = lazyNamed(() => import('./pages/admin/AdminCommissions'), 'AdminCommissions');
const AdminSecurity = lazyNamed(() => import('./pages/admin/AdminSecurity'), 'AdminSecurity');
const AdminCMS = lazyNamed(() => import('./pages/admin/AdminCMS'), 'AdminCMS');
const AdminReports = lazyNamed(() => import('./pages/admin/AdminReports'), 'AdminReports');
const AdminEarningsHub = lazyNamed(() => import('./pages/admin/AdminEarningsHub'), 'AdminEarningsHub');

// Agent & Investor Unified Portal Pages (Lazy Loaded)
const AgentDashboard = lazyNamed(() => import('./pages/agent/AgentDashboard'), 'AgentDashboard');
const AgentReferrals = lazyNamed(() => import('./pages/agent/AgentReferrals'), 'AgentReferrals');
const AgentCampaigns = lazyNamed(() => import('./pages/agent/AgentCampaigns'), 'AgentCampaigns');
const AgentTeam = lazyNamed(() => import('./pages/agent/AgentTeam'), 'AgentTeam');
const AgentCommissions = lazyNamed(() => import('./pages/agent/AgentCommissions'), 'AgentCommissions');
const AgentWallet = lazyNamed(() => import('./pages/agent/AgentWallet'), 'AgentWallet');
const UserPlans = lazyNamed(() => import('./pages/user/UserPlans'), 'UserPlans');
const UserInvestments = lazyNamed(() => import('./pages/user/UserInvestments'), 'UserInvestments');
const UserDeposit = lazyNamed(() => import('./pages/user/UserDeposit'), 'UserDeposit');
const UserBankAccounts = lazyNamed(() => import('./pages/user/UserBankAccounts'), 'UserBankAccounts');
const UserKYC = lazyNamed(() => import('./pages/user/UserKYC'), 'UserKYC');
const UserSecuritySettings = lazyNamed(() => import('./pages/user/UserSecuritySettings'), 'UserSecuritySettings');
const UserSupport = lazyNamed(() => import('./pages/user/UserSupport'), 'UserSupport');
const UserEarnings = lazyNamed(() => import('./pages/user/UserEarnings'), 'UserEarnings');

// Sleek Shimmer Skeleton Fallback for Smooth Route Transitions
const RouteFallback = () => (
  <div className="min-h-[50vh] flex flex-col items-center justify-center p-8 space-y-4 animate-in fade-in">
    <div className="w-10 h-10 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-sm animate-pulse">
      <span className="font-black text-amber-400 text-lg">G</span>
    </div>
    <div className="space-y-2 text-center w-full max-w-xs">
      <div className="h-3.5 w-36 bg-slate-200 rounded-full animate-pulse mx-auto"></div>
      <div className="h-2.5 w-48 bg-slate-100 rounded-full animate-pulse mx-auto"></div>
    </div>
  </div>
);

// Portal guard: a signed-out visitor goes to login, and a signed-in user is
// redirected to the portal matching their actual role.
const ProtectedRoute = ({ role, children }) => {
  const { currentUser } = useApp();
  if (!currentUser) return <Navigate to="/login" replace />;
  const normalizedRole = currentUser.role === 'user' ? 'agent' : currentUser.role;
  if (normalizedRole !== role) return <Navigate to={`/${normalizedRole}`} replace />;
  return children;
};

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <ErrorBoundary>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Public Home & Auth */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* 1. Super Admin Extended Portal */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute role="admin">
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminDashboard />} />
                <Route path="agents" element={<AdminUsers />} />
                <Route path="users" element={<AdminUsers />} />
                <Route path="plans" element={<AdminPlans />} />
                <Route path="investments" element={<AdminInvestments />} />
                <Route path="ledger" element={<AdminLedger />} />
                <Route path="deposits" element={<AdminDeposits />} />
                <Route path="withdrawals" element={<AdminWithdrawals />} />
                <Route path="kyc" element={<AdminKYC />} />
                <Route path="fraud-risk" element={<AdminFraudRisk />} />
                <Route path="automation" element={<AdminAutomation />} />
                <Route path="gateways" element={<AdminGateways />} />
                <Route path="commissions" element={<AdminCommissions />} />
                <Route path="earnings" element={<AdminEarningsHub />} />
                <Route path="security" element={<AdminSecurity />} />
                <Route path="cms" element={<AdminCMS />} />
                <Route path="reports" element={<AdminReports />} />
              </Route>

              {/* 2. Unified Partner & Investor Portal (Agent) */}
              <Route
                path="/agent"
                element={
                  <ProtectedRoute role="agent">
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AgentDashboard />} />
                <Route path="plans" element={<UserPlans />} />
                <Route path="investments" element={<UserInvestments />} />
                <Route path="deposit" element={<UserDeposit />} />
                <Route path="wallet" element={<AgentWallet />} />
                <Route path="bank-accounts" element={<UserBankAccounts />} />
                <Route path="earnings" element={<UserEarnings />} />
                <Route path="referrals" element={<AgentReferrals />} />
                <Route path="campaigns" element={<AgentCampaigns />} />
                <Route path="team" element={<AgentTeam />} />
                <Route path="commissions" element={<AgentCommissions />} />
                <Route path="kyc" element={<UserKYC />} />
                <Route path="security" element={<UserSecuritySettings />} />
                <Route path="support" element={<UserSupport />} />
              </Route>

              {/* Legacy /user/* paths cleanly redirect to unified /agent/* portal */}
              <Route path="/user" element={<Navigate to="/agent" replace />} />
              <Route path="/user/plans" element={<Navigate to="/agent/plans" replace />} />
              <Route path="/user/investments" element={<Navigate to="/agent/investments" replace />} />
              <Route path="/user/deposit" element={<Navigate to="/agent/deposit" replace />} />
              <Route path="/user/wallet" element={<Navigate to="/agent/wallet" replace />} />
              <Route path="/user/bank-accounts" element={<Navigate to="/agent/bank-accounts" replace />} />
              <Route path="/user/earnings" element={<Navigate to="/agent/earnings" replace />} />
              <Route path="/user/referrals" element={<Navigate to="/agent/referrals" replace />} />
              <Route path="/user/kyc" element={<Navigate to="/agent/kyc" replace />} />
              <Route path="/user/security" element={<Navigate to="/agent/security" replace />} />
              <Route path="/user/support" element={<Navigate to="/agent/support" replace />} />
              <Route path="/user/*" element={<Navigate to="/agent" replace />} />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </BrowserRouter>
    </AppProvider>
  );
}
