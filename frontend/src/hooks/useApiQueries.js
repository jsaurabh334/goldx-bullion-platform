import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API_BASE, apiFetch } from '../context/AppContext';

export const useCommissionRatesQuery = () =>
  useQuery({
    queryKey: ['commissionRates'],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const res = await apiFetch('/admin/commissions/rates');
      if (!res.ok) throw new Error('Failed to load commission rates');
      return res.json();
    },
  });

export const useSecurityPolicyQuery = () =>
  useQuery({
    queryKey: ['adminPolicy'],
    staleTime: 2 * 60 * 1000,
    queryFn: async () => {
      const res = await apiFetch('/admin/policy');
      if (!res.ok) throw new Error('Failed to load security policies');
      return res.json();
    },
  });

export const useAuditLogsQuery = () =>
  useQuery({
    queryKey: ['securityAuditLogs'],
    staleTime: 30 * 1000,
    queryFn: async () => {
      const res = await apiFetch('/admin/security/audit-logs');
      if (!res.ok) throw new Error('Failed to load audit logs');
      const list = await res.json();
      if (!Array.isArray(list)) return [];
      return list.map((entry, idx) => ({
        id: entry.id || `AUD-${1000 + idx}`,
        date: entry.timestamp || entry.date || '',
        action: entry.action || 'EVENT',
        actor: entry.actorId || entry.actor || 'SYSTEM',
        target: entry.targetId || entry.target || 'PLATFORM',
        details: entry.details || '',
        ip: entry.ip || '127.0.0.1',
        status: entry.status || 'SUCCESS',
      }));
    },
  });

export const useSecurityActionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ endpoint }) => {
      const res = await apiFetch(endpoint, { method: 'POST', body: JSON.stringify({}) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Security action failed');
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['securityAuditLogs'] });
    },
  });
};

export const useUserPreferencesQuery = (userId) =>
  useQuery({
    queryKey: ['userPreferences', userId || 'anon'],
    enabled: Boolean(userId),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const res = await apiFetch('/user/preferences');
      if (!res.ok) throw new Error('Failed to load user preferences');
      return res.json();
    },
  });

export const useVerifyCertificateQuery = (certNo, enabled) =>
  useQuery({
    queryKey: ['verifyCertificate', certNo || ''],
    enabled: Boolean(enabled && certNo),
    staleTime: 5 * 60 * 1000,
    retry: 0,
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/verify/${encodeURIComponent(certNo)}`);
      const data = await res.json().catch(() => ({}));
      return { valid: Boolean(res.ok && data?.valid) };
    },
  });
