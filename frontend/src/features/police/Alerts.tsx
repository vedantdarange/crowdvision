import { useState, useRef } from 'react';
import { Link } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Alert, AlertDetail, AlertStatus, ApiOne } from '@contract/types';
import { apiClient, ApiRequestError } from '@/lib/apiClient';
import { queryKeys as k } from '@/lib/queryKeys';
import {
  rejectPendingToast,
  resolvePendingToast,
  startPendingToast,
} from '@/lib/toast';
import { TimeTooltip } from '@/components/TimeTooltip';
import { useSession } from '@/features/auth';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { LevelBadge } from '@/components/status/LevelBadge';
import { updateAlert, useDelay } from './data';

const targets = {
  acknowledge: 'ACKNOWLEDGED',
  respond: 'RESPONDING',
  resolve: 'RESOLVED',
} as const;
type Action = keyof typeof targets;
const available: Record<AlertStatus, Action[]> = {
  NEW: ['acknowledge', 'respond', 'resolve'],
  ACKNOWLEDGED: ['respond', 'resolve'],
  RESPONDING: ['resolve'],
  RESOLVED: [],
  AUTO_CLEARED: [],
};
const primaryAction: Partial<Record<AlertStatus, Action>> = {
  NEW: 'acknowledge',
  ACKNOWLEDGED: 'respond',
  RESPONDING: 'resolve',
};
export const label = (value: string) =>
  value[0]!.toUpperCase() + value.slice(1).toLowerCase().replaceAll('_', ' ');
type Selection = { alert: Alert; action: Action; trigger: HTMLElement };
export type Choose = (selection: Selection) => void;

export function Age({
  ts,
  mode = 'past',
}: {
  ts: string | null;
  mode?: 'past' | 'future';
}) {
  return <TimeTooltip ts={ts} mode={mode} />;
}
export function Status({ alert }: { alert: Alert }) {
  return (
    <div className="space-y-1">
      <span className="font-medium">{label(alert.status)}</span>
      {alert.status === 'NEW' && !alert.condition_active && (
        <small className="review-chip">
          Condition cleared - awaiting review
        </small>
      )}
    </div>
  );
}
export function Actions({ alert, choose }: { alert: Alert; choose: Choose }) {
  const nextPrimary = primaryAction[alert.status];
  return (
    <div className="police-actions">
      {available[alert.status].map((action) => (
        <Button
          key={action}
          type="button"
          variant={nextPrimary === action ? 'default' : 'outline'}
          onClick={(e) => choose({ alert, action, trigger: e.currentTarget })}
        >
          {label(action)}
        </Button>
      ))}
    </div>
  );
}
export function AlertCard({ alert, choose }: { alert: Alert; choose: Choose }) {
  return (
    <article className="alert-card">
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <Link
          className="inline-flex min-h-11 items-center font-semibold"
          to={'/police/alerts/' + alert.id}
        >
          {alert.zone_name} · #{alert.id}
        </Link>
        <LevelBadge level={alert.level} size="sm" />
      </div>
      <div className="flex w-full flex-wrap items-center justify-between gap-2 text-sm">
        <Status alert={alert} />
        <span className="text-muted-foreground text-xs">
          <Age ts={alert.created_at} />
        </span>
      </div>
      <Actions alert={alert} choose={choose} />
    </article>
  );
}
export function useAlertDialog() {
  const [selection, choose] = useState<Selection | null>(null);
  return {
    choose,
    dialog: selection && (
      <ActionDialog
        key={selection.alert.id + selection.action}
        selection={selection}
        close={() => choose(null)}
      />
    ),
  };
}
export function useAlertAction() {
  const client = useQueryClient();
  const generation = useRef(useSession.getState().generation).current;
  const sameSession = () => generation === useSession.getState().generation;
  return useMutation({
    mutationFn: ({
      alert,
      action,
      note = '',
    }: {
      alert: Alert;
      action: Action;
      note?: string;
    }) =>
      apiClient<ApiOne<Alert>>('/alerts/' + alert.id + '/' + action, {
        method: 'POST',
        body: note.trim() ? { note: note.trim() } : {},
      }),
    onMutate: async ({ alert, action }) => {
      const toastId = startPendingToast(
        `${label(action)} alert #${alert.id}...`,
      );
      await client.cancelQueries({ queryKey: ['alerts'] });
      const before =
        client.getQueryData<AlertDetail>(k.alertDetail(alert.id)) ?? alert;
      const pages = client.getQueriesData({
        queryKey: ['alerts'],
        predicate: (q) => typeof q.queryKey[1] === 'object',
      });
      if (sameSession())
        updateAlert(client, { ...before, status: targets[action] }, false);
      return {
        toastId,
        before,
        optimistic: client.getQueryData(k.alertDetail(alert.id)),
        pages: pages.map(([key, original]) => ({
          key,
          original,
          optimistic: client.getQueryData(key),
        })),
      };
    },
    onError: (error, { alert }, snapshot) => {
      if (!sameSession()) return;
      if (
        snapshot &&
        client.getQueryData(k.alertDetail(alert.id)) === snapshot.optimistic
      ) {
        // Restore exact page membership, including rows pushed off the page.
        // Only replace pages that received no intervening socket updates.
        const untouched = snapshot.pages.filter(
          (p) => client.getQueryData(p.key) === p.optimistic,
        );
        updateAlert(client, snapshot.before, false);
        for (const p of untouched) client.setQueryData(p.key, p.original);
      }
      rejectPendingToast(
        snapshot?.toastId,
        error instanceof ApiRequestError &&
          error.status === 409 &&
          error.code === 'INVALID_TRANSITION'
          ? 'Someone already updated this alert'
          : error.message,
      );
    },
    onSuccess: ({ data }, _vars, snapshot) => {
      if (sameSession()) {
        updateAlert(client, data, false);
        resolvePendingToast(
          snapshot?.toastId,
          `Alert #${data.id} ${label(data.status).toLowerCase()}.`,
        );
      }
    },
    onSettled: () => {
      if (sameSession())
        void client.invalidateQueries({ queryKey: ['alerts'] });
    },
  });
}
function ActionDialog({
  selection,
  close,
}: {
  selection: Selection;
  close: () => void;
}) {
  const { alert, action, trigger } = selection;
  const [note, setNote] = useState('');
  const user = useSession((s) => s.user);
  const delay = useDelay(action === 'resolve' && user?.role === 'admin');
  const mutation = useAlertAction();
  const noteId = `alert-action-note-${alert.id}-${action}`;

  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v && !mutation.isPending) close();
      }}
    >
      <DialogContent
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          (trigger.isConnected
            ? trigger
            : document.getElementById('main')
          )?.focus();
        }}
      >
        <DialogTitle>
          {label(action)} alert #{alert.id}
        </DialogTitle>
        <DialogDescription>
          {alert.zone_name}.{' '}
          {action === 'resolve'
            ? 'Confirm resolution: a new alert is raised if the zone is still over the limit after ' +
              (delay.data
                ? delay.data.reraise_after_s + ' seconds.'
                : 'the re-raise delay configured in Settings.')
            : 'Add an optional operational note for the alert timeline.'}
        </DialogDescription>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!mutation.isPending)
              mutation.mutate({ alert, action, note }, { onSettled: close });
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor={noteId}>Optional note</Label>
            <Textarea
              id={noteId}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <div className="police-actions justify-end">
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              variant="default"
              pending={mutation.isPending}
              pendingText={`${label(action)}...`}
            >
              {label(action)}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
