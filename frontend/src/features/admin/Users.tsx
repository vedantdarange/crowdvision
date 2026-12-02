import { useDeferredValue, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, ShieldCheck, UserPlus } from 'lucide-react';
import type { Role, User } from '@contract/types';
import { EmptyState } from '@/components/EmptyState';
import { TableSkeleton } from '@/components/PageSkeletons';
import { SuspenseBoundary } from '@/components/SuspenseBoundary';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSession } from '@/features/auth';
import { ApiRequestError } from '@/lib/apiClient';
import { cn } from '@/lib/utils';
import { ManagementPage, Pager, WriteError } from './ManagementLayout';
import { useUsers, useWriteUser } from './managementApi';

const roles: Role[] = ['citizen', 'police', 'admin'];

const ROLE_LABELS: Record<Role, string> = {
  citizen: 'Citizen',
  police: 'Police',
  admin: 'Admin',
};

const ROLE_BADGE_CLASSES: Record<Role, string> = {
  citizen: 'border-border bg-secondary text-secondary-foreground',
  police: 'border-border bg-info-bg text-info',
  admin: 'border-primary/30 bg-primary/10 text-foreground',
};

const createSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name.'),
  email: z.email('Enter a valid email address.'),
  password: z.string().min(8, 'Use at least 8 characters.'),
  role: z.enum(['police', 'admin']),
});

type CreateFormValues = z.infer<typeof createSchema>;

interface RoleChangeTarget {
  user: User;
  nextRole: Role;
  trigger: HTMLElement;
}

function CreateUser() {
  const form = useForm<CreateFormValues>({
    resolver: zodResolver(createSchema),
    defaultValues: { name: '', email: '', password: '', role: 'police' },
  });
  const write = useWriteUser();
  const [showPassword, setShowPassword] = useState(false);
  const [fieldHandledError, setFieldHandledError] = useState(false);

  const { errors } = form.formState;

  const submitForm = form.handleSubmit((body) => {
    setFieldHandledError(false);
    write.mutate(
      { body },
      {
        onSuccess: () => {
          form.reset({ name: '', email: '', password: '', role: 'police' });
          setShowPassword(false);
          setFieldHandledError(false);
        },
        onError: (error) => {
          if (error instanceof ApiRequestError && error.status === 409) {
            form.setError(
              'email',
              { message: 'An account already uses this email.' },
              { shouldFocus: true },
            );
            setFieldHandledError(true);
            return;
          }
          if (error instanceof ApiRequestError && error.status === 422) {
            let mapped = false;
            for (const key of ['name', 'email', 'password', 'role'] as const) {
              const detail = error.details?.[key];
              if (Array.isArray(detail) && typeof detail[0] === 'string') {
                form.setError(
                  key,
                  { message: detail[0] },
                  { shouldFocus: !mapped },
                );
                mapped = true;
              }
            }
            if (mapped) {
              setFieldHandledError(true);
            }
          }
        },
      },
    );
  });

  return (
    <form
      noValidate
      className="glass space-y-4"
      onSubmit={(event) => {
        write.reset();
        setFieldHandledError(false);
        void submitForm(event);
      }}
    >
      <div>
        <h2>Create staff account</h2>
        <p className="text-sm text-muted-foreground">
          Add police or administrator accounts with a temporary password.
        </p>
      </div>

      <fieldset
        disabled={write.isPending}
        className="grid gap-4 sm:grid-cols-2"
      >
        <div className="space-y-1.5">
          <Label htmlFor="create-user-name">Name</Label>
          <Input
            id="create-user-name"
            type="text"
            autoComplete="off"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={
              errors.name ? 'create-user-name-error' : undefined
            }
            {...form.register('name')}
          />
          {errors.name && (
            <p
              id="create-user-name-error"
              role="alert"
              className="text-sm text-critical"
            >
              {errors.name.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="create-user-email">Email</Label>
          <Input
            id="create-user-email"
            type="email"
            autoComplete="off"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={
              errors.email ? 'create-user-email-error' : undefined
            }
            {...form.register('email')}
          />
          {errors.email && (
            <p
              id="create-user-email-error"
              role="alert"
              className="text-sm text-critical"
            >
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="create-user-password">
            Temporary password (8+ characters)
          </Label>
          <div className="relative">
            <Input
              id="create-user-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              className="pr-12"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password ? 'create-user-password-error' : undefined
              }
              {...form.register('password')}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="absolute top-1/2 right-1 -translate-y-1/2"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((value) => !value)}
            >
              {showPassword ? (
                <EyeOff className="size-4" aria-hidden="true" />
              ) : (
                <Eye className="size-4" aria-hidden="true" />
              )}
            </Button>
          </div>
          {errors.password && (
            <p
              id="create-user-password-error"
              role="alert"
              className="text-sm text-critical"
            >
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="create-user-role">Account role</Label>
          <select
            id="create-user-role"
            className="min-h-11 w-full rounded-[13px] border border-input bg-card px-3 text-sm text-foreground"
            aria-invalid={Boolean(errors.role)}
            aria-describedby={
              errors.role ? 'create-user-role-error' : undefined
            }
            {...form.register('role')}
          >
            <option value="police">Police</option>
            <option value="admin">Admin</option>
          </select>
          {errors.role && (
            <p
              id="create-user-role-error"
              role="alert"
              className="text-sm text-critical"
            >
              {errors.role.message}
            </p>
          )}
        </div>
      </fieldset>

      <WriteError error={fieldHandledError ? null : write.error} />

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
        <p className="text-xs text-muted-foreground">
          Accounts created here are active immediately.
        </p>
        <Button
          type="submit"
          pending={write.isPending}
          pendingText="Creating account…"
        >
          <UserPlus className="size-4" aria-hidden="true" />
          Create account
        </Button>
      </div>
    </form>
  );
}

function RoleChangeDialog({
  target,
  close,
}: {
  target: RoleChangeTarget;
  close: () => void;
}) {
  const { user, nextRole, trigger } = target;
  const write = useWriteUser();

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !write.isPending) close();
      }}
    >
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          (trigger.isConnected
            ? trigger
            : document.getElementById('main')
          )?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Confirm role change</DialogTitle>
          <DialogDescription>
            Change <strong>{user.name}</strong> from{' '}
            <strong>{ROLE_LABELS[user.role]}</strong> to{' '}
            <strong>{ROLE_LABELS[nextRole]}</strong>?
          </DialogDescription>
        </DialogHeader>
        <WriteError error={write.error} />
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={write.isPending}>
              Cancel
            </Button>
          </DialogClose>
          <Button
            type="button"
            pending={write.isPending}
            pendingText="Updating role…"
            onClick={() =>
              write.mutate(
                { id: user.id, body: { role: nextRole } },
                { onSuccess: () => close() },
              )
            }
          >
            Confirm role change
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function UserRow({
  user,
  self,
  onRequestRoleChange,
}: {
  user: User;
  self: boolean;
  onRequestRoleChange: (target: RoleChangeTarget) => void;
}) {
  const write = useWriteUser();

  return (
    <li className="glass flex flex-col justify-between gap-3 rounded-2xl p-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-heading text-lg font-semibold leading-snug">
              {user.name}
            </h3>
            <p className="text-sm text-muted-foreground break-all">
              {user.email}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                ROLE_BADGE_CLASSES[user.role],
              )}
            >
              {ROLE_LABELS[user.role]}
            </span>
            <span
              className={cn(
                'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                user.is_active
                  ? 'border-safe/30 bg-safe-bg text-safe'
                  : 'border-border bg-muted text-muted-foreground',
              )}
            >
              {user.is_active ? 'Active' : 'Inactive'}
            </span>
          </div>
        </div>

        <div className="grid gap-3 pt-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor={`user-role-${user.id}`}>Role for {user.name}</Label>
            <select
              id={`user-role-${user.id}`}
              className="min-h-11 w-full rounded-[13px] border border-input bg-card px-3 text-sm text-foreground disabled:cursor-not-allowed disabled:opacity-50"
              disabled={self || write.isPending}
              value={user.role}
              onChange={(event) => {
                const nextRole = event.target.value as Role;
                if (nextRole !== user.role) {
                  onRequestRoleChange({
                    user,
                    nextRole,
                    trigger: event.currentTarget,
                  });
                }
              }}
            >
              {roles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={self || write.isPending}
            pending={write.isPending}
            pendingText={user.is_active ? 'Disabling…' : 'Enabling…'}
            onClick={() =>
              write.mutate({
                id: user.id,
                body: { is_active: !user.is_active },
              })
            }
          >
            {user.is_active ? 'Disable' : 'Enable'} {user.name}
          </Button>
        </div>
      </div>

      {self && (
        <p className="flex items-center gap-2 rounded-xl border border-border bg-surface-inset px-3 py-2 text-xs text-muted-foreground">
          <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
          <span>
            Your account is protected so you retain administrator access.
          </span>
        </p>
      )}

      <WriteError error={write.error} />
    </li>
  );
}

type UserFilters = {
  q: string;
  role: string;
  is_active: string;
  page: string;
};

function DirectoryResults({
  filters,
  hasActiveFilters,
  resetFilters,
  setPage,
  onRequestRoleChange,
}: {
  filters: UserFilters;
  hasActiveFilters: boolean;
  resetFilters: () => void;
  setPage: (page: number) => void;
  onRequestRoleChange: (target: RoleChangeTarget) => void;
}) {
  const self = useSession((s) => s.user?.id);
  const { data } = useUsers(filters);

  return (
    <>
      {data.data.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {data.data.map((user) => (
            <UserRow
              key={user.id}
              user={user}
              self={self === user.id}
              onRequestRoleChange={onRequestRoleChange}
            />
          ))}
        </ul>
      ) : (
        <EmptyState
          variant={hasActiveFilters ? 'filtered' : 'empty'}
          title={hasActiveFilters ? 'No matching accounts' : 'No accounts yet'}
          description={
            hasActiveFilters
              ? 'No accounts match the active search or filters.'
              : 'Create a staff account above to add operators or administrators.'
          }
          action={
            hasActiveFilters ? (
              <Button type="button" variant="outline" onClick={resetFilters}>
                Reset filters
              </Button>
            ) : undefined
          }
        />
      )}
      <Pager data={data.pagination} setPage={setPage} />
    </>
  );
}

const INITIAL_FILTERS: UserFilters = {
  q: '',
  role: '',
  is_active: '',
  page: '1',
};

function Directory() {
  const [filters, setFilters] = useState<UserFilters>(INITIAL_FILTERS);
  const [roleTarget, setRoleTarget] = useState<RoleChangeTarget | null>(null);
  const deferredFilters = useDeferredValue(filters);
  const hasActiveFilters = Boolean(
    filters.q || filters.role || filters.is_active,
  );

  function filter(key: keyof UserFilters, value: string) {
    setFilters((current) => ({ ...current, page: '1', [key]: value }));
  }

  function resetFilters() {
    setFilters(INITIAL_FILTERS);
  }

  return (
    <section aria-label="Account directory" className="space-y-4">
      <div className="glass space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2>Account directory</h2>
          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetFilters}
            >
              Clear filters
            </Button>
          )}
        </div>
        <div className="police-filters !my-0">
          <div className="space-y-1.5">
            <Label htmlFor="users-filter-q">Search name or email</Label>
            <Input
              id="users-filter-q"
              type="search"
              placeholder="Search accounts…"
              value={filters.q}
              onChange={(event) => filter('q', event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="users-filter-role">Filter by role</Label>
            <select
              id="users-filter-role"
              value={filters.role}
              onChange={(event) => filter('role', event.target.value)}
            >
              <option value="">All roles</option>
              {roles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="users-filter-status">Account status</Label>
            <select
              id="users-filter-status"
              value={filters.is_active}
              onChange={(event) => filter('is_active', event.target.value)}
            >
              <option value="">All statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>
        </div>
      </div>

      <SuspenseBoundary fallback={<TableSkeleton rows={4} />}>
        <DirectoryResults
          filters={deferredFilters}
          hasActiveFilters={hasActiveFilters}
          resetFilters={resetFilters}
          setPage={(page) => filter('page', String(page))}
          onRequestRoleChange={setRoleTarget}
        />
      </SuspenseBoundary>

      {roleTarget && (
        <RoleChangeDialog
          key={`${roleTarget.user.id}-${roleTarget.nextRole}`}
          target={roleTarget}
          close={() => setRoleTarget(null)}
        />
      )}
    </section>
  );
}

export function Component() {
  return (
    <ManagementPage
      title="Users"
      description="Create police and administrator accounts, change roles with confirmation, and control account access."
    >
      <CreateUser />
      <Directory />
    </ManagementPage>
  );
}
