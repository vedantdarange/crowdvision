import { toast } from 'sonner';

export type ToastId = string | number | undefined;

type ToastLike = typeof toast & {
  loading?: (message: string) => string | number;
  success?: (message: string, data?: { id?: string | number }) => unknown;
  error?: (message: string, data?: { id?: string | number }) => unknown;
};

/** Start a loading toast if the active Sonner implementation supports it. */
export function startPendingToast(message: string): ToastId {
  const t = toast as ToastLike;
  if (typeof t.loading === 'function') {
    return t.loading(message);
  }
  return undefined;
}

/** Update an existing loading toast (or show a new success toast) once the server acknowledges. */
export function resolvePendingToast(id: ToastId, message: string): void {
  const t = toast as ToastLike;
  if (typeof t.success !== 'function') return;
  if (id !== undefined) {
    t.success(message, { id });
  } else {
    t.success(message);
  }
}

/** Update an existing loading toast (or show a new error toast) when an operation fails. */
export function rejectPendingToast(id: ToastId, message: string): void {
  const t = toast as ToastLike;
  if (typeof t.error !== 'function') return;
  if (id !== undefined) {
    t.error(message, { id });
  } else {
    t.error(message);
  }
}
