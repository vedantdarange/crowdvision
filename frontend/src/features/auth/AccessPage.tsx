import { Link } from 'react-router';
import { Compass, ShieldAlert } from 'lucide-react';
import { EmptyState } from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { home } from './access';
import { useSession } from './session';

export function AccessPage({ missing = false }: { missing?: boolean }) {
  const user = useSession((s) => s.user);
  const destination = user ? home(user.role) : '/';
  const title = missing ? 'Page not found' : 'Forbidden';

  return (
    <section className="mx-auto max-w-xl px-4 py-8">
      <div className="cv-panel space-y-5 p-6 sm:p-8">
        <div className="space-y-1.5 text-center">
          <p className="eyebrow justify-center">
            {missing ? '404 · Route unavailable' : '403 · Restricted area'}
          </p>
          <h1 className="text-3xl font-semibold text-foreground">{title}</h1>
        </div>
        <EmptyState
          icon={missing ? Compass : ShieldAlert}
          title={
            missing
              ? 'We could not find that page'
              : 'You do not have permission to view this page'
          }
          description={
            missing
              ? 'The link may be outdated or the address may have been mistyped. Return to your workspace to continue.'
              : 'Your current account role cannot access this workspace. Return to your assigned home page or sign in with an authorized account.'
          }
          action={
            <Button asChild className="min-h-11">
              <Link to={destination}>Return home</Link>
            </Button>
          }
        />
      </div>
    </section>
  );
}
