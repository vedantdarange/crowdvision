import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import type {
  AnalyticsSummary,
  ApiList,
  ApiOne,
  AuditLog,
  Settings,
  User,
} from '@contract/types';
import { ApiRequestError, apiClient } from '@/lib/apiClient';
import { queryKeys as k } from '@/lib/queryKeys';
import {
  rejectPendingToast,
  resolvePendingToast,
  startPendingToast,
} from '@/lib/toast';

type Filters = Record<string, string>;
function parameters(filters: Filters) {
  return new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value !== ''),
  ).toString();
}

export function useUsers(filters: Filters) {
  return useSuspenseQuery({
    queryKey: k.users(filters),
    queryFn: ({ signal }) =>
      apiClient<ApiList<User>>('/users?' + parameters(filters), { signal }),
  });
}

export function useAudit(filters: Filters) {
  return useSuspenseQuery({
    queryKey: k.audit(filters),
    queryFn: ({ signal }) =>
      apiClient<ApiList<AuditLog>>('/audit-logs?' + parameters(filters), {
        signal,
      }),
  });
}

type UserWrite =
  | { id: number; body: Partial<Pick<User, 'role' | 'is_active'>> }
  | {
      id?: never;
      body: Pick<User, 'name' | 'email'> & {
        password: string;
        role: 'admin' | 'police';
      };
    };

export function useWriteUser() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: UserWrite) =>
      apiClient<ApiOne<User>>(id === undefined ? '/users' : '/users/' + id, {
        method: id === undefined ? 'POST' : 'PATCH',
        body,
      }),
    onMutate: (input) => ({
      toastId: startPendingToast(
        input.id === undefined ? 'Creating account…' : 'Updating account…',
      ),
    }),
    onSuccess: async (_, input, context) => {
      resolvePendingToast(
        context?.toastId,
        input.id === undefined ? 'Account created.' : 'Account updated.',
      );
      await Promise.all(
        ['users', 'audit'].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
    onError: (error, input, context) => {
      const fallback =
        input.id === undefined
          ? 'Could not create account.'
          : 'Could not update account.';
      const msg =
        error instanceof ApiRequestError &&
        error.status === 409 &&
        input.id === undefined
          ? 'An account already uses this email.'
          : error instanceof Error && error.message
            ? error.message
            : fallback;
      rejectPendingToast(context?.toastId, msg);
    },
  });
}

export function useSettings() {
  return useSuspenseQuery({
    queryKey: k.settings,
    queryFn: async ({ signal }) =>
      (await apiClient<ApiOne<Settings>>('/settings', { signal })).data,
  });
}

export function useSaveSettings() {
  const client = useQueryClient();
  return useMutation({
    scope: { id: 'admin-settings' },
    mutationFn: async (body: Partial<Settings>) =>
      (
        await apiClient<ApiOne<Settings>>('/settings', {
          method: 'PATCH',
          body,
        })
      ).data,
    onMutate: () => ({
      toastId: startPendingToast('Saving settings…'),
    }),
    onSuccess: (data, _vars, context) => {
      client.setQueryData(k.settings, data);
      for (const key of [k.help, k.config, ['audit']])
        void client.invalidateQueries({ queryKey: key });
      resolvePendingToast(context?.toastId, 'Settings saved.');
    },
    onError: (error, _vars, context) => {
      rejectPendingToast(
        context?.toastId,
        error instanceof Error && error.message
          ? error.message
          : 'Could not save settings.',
      );
    },
  });
}

export type Range = { from: string; to: string };

export function useAnalytics(range: Range) {
  const params = parameters(range);
  return useSuspenseQuery({
    queryKey: k.analytics(params),
    queryFn: async ({ signal }) =>
      (
        await apiClient<ApiOne<AnalyticsSummary>>(
          '/analytics/summary?' + params,
          { signal },
        )
      ).data,
  });
}

export async function downloadAlerts(range: Range) {
  const toastId = startPendingToast('Preparing alerts CSV…');
  try {
    const blob = await apiClient<Blob>(
      '/analytics/export/alerts.csv?' + parameters(range),
      { responseType: 'blob' },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'alerts.csv';
    document.body.append(link);
    try {
      link.click();
    } finally {
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    resolvePendingToast(toastId, 'Downloaded alerts.csv.');
  } catch (error) {
    rejectPendingToast(
      toastId,
      error instanceof Error && error.message
        ? error.message
        : 'Could not download alerts CSV.',
    );
    throw error;
  }
}
