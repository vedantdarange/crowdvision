import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import type { Role } from '@contract/types';
import { Navigate, useLocation } from 'react-router';
import { useSession } from './session';
import { allows, loginPath } from './access';
import { AccessPage } from './AccessPage';

/** Shared status card shown while restoring an authenticated session from stored tokens. */
export function SessionCheckingCard() {
  return (
    <section
      role="status"
      aria-live="polite"
      className="cv-panel mx-auto my-12 flex max-w-md items-center justify-center gap-3 p-6 text-sm font-medium text-foreground"
    >
      <Loader2
        className="size-5 shrink-0 animate-spin text-primary"
        aria-hidden="true"
      />
      <span>Checking your session…</span>
    </section>
  );
}

export function RequireRole({
  role,
  children,
}: {
  role: Role;
  children: ReactNode;
}) {
  const { user, tokens, logoutFromPath } = useSession();
  const location = useLocation();
  if (!user && tokens) return <SessionCheckingCard />;
  if (!user) {
    const currentPath = location.pathname + location.search + location.hash;
    if (logoutFromPath === currentPath) {
      return <Navigate replace to="/" />;
    }
    return <Navigate replace to={loginPath(currentPath)} />;
  }
  return allows(user.role, role) ? children : <AccessPage />;
}
