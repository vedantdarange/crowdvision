import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Advisory, AdvisorySeverity, ApiOne } from '@contract/types';
import { apiClient, ApiRequestError } from '@/lib/apiClient';
import {
  rejectPendingToast,
  resolvePendingToast,
  startPendingToast,
} from '@/lib/toast';
import { updateAdvisory } from '@/features/realtime/cache';

export { useAdvisories } from '@/features/zones/api';

export interface CreateAdvisoryInput {
  title: string;
  body: string;
  severity: AdvisorySeverity;
  zone_id?: number | null;
  expires_at?: string | null;
}

export function useCreateAdvisory() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateAdvisoryInput) =>
      (
        await apiClient<ApiOne<Advisory>>('/advisories', {
          method: 'POST',
          body: {
            title: input.title,
            body: input.body,
            severity: input.severity,
            ...(input.zone_id != null ? { zone_id: input.zone_id } : {}),
            ...(input.expires_at ? { expires_at: input.expires_at } : {}),
          },
        })
      ).data,
    onMutate: () => ({
      toastId: startPendingToast('Broadcasting advisory...'),
    }),
    onSuccess: (created, _vars, ctx) => {
      updateAdvisory(client, created.id, created);
      void client.invalidateQueries({ queryKey: ['advisories'] });
      resolvePendingToast(ctx?.toastId, 'Advisory broadcast.');
    },
    onError: (error, _vars, ctx) => {
      rejectPendingToast(
        ctx?.toastId,
        error instanceof ApiRequestError && error.status === 422
          ? 'Check the highlighted advisory fields.'
          : error instanceof ApiRequestError
            ? error.message
            : 'Could not publish advisory.',
      );
    },
  });
}

export function useRetractAdvisory() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await apiClient<void>(`/advisories/${id}`, { method: 'DELETE' });
      return id;
    },
    onMutate: () => ({
      toastId: startPendingToast('Retracting advisory...'),
    }),
    onSuccess: (id, _vars, ctx) => {
      updateAdvisory(client, id);
      void client.invalidateQueries({ queryKey: ['advisories'] });
      resolvePendingToast(ctx?.toastId, 'Advisory retracted.');
    },
    onError: (error, _vars, ctx) => {
      rejectPendingToast(
        ctx?.toastId,
        error instanceof ApiRequestError
          ? error.message
          : 'Could not retract advisory.',
      );
    },
  });
}
