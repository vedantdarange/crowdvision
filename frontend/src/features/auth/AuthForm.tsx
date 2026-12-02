import { useState } from 'react';
import { Link, matchRoutes, Navigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import type { Role } from '@contract/types';
import { routes } from '@/app/router';
import { ApiRequestError } from '@/lib/apiClient';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { login, registerCitizen } from './api';
import { useSession } from './session';
import { allows, home } from './access';
import { SessionCheckingCard } from './RequireRole';

function destination(next: string | null, role: Role) {
  if (!next?.startsWith('/') || /^\/\/|[\\\x00-\x1f]/.test(next))
    return home(role);
  const url = new URL(next, location.origin);
  const matches = matchRoutes(routes, url.pathname);
  const leaf = matches?.at(-1)?.route;
  if (
    url.origin !== location.origin ||
    url.pathname.startsWith('//') ||
    !leaf ||
    ['*', '/login', '/register', '/forbidden'].includes(leaf.path ?? '')
  )
    return home(role);
  if (
    matches?.some(
      (m) => m.route.handle?.role && !allows(role, m.route.handle.role),
    )
  )
    return home(role);
  return url.pathname + url.search + url.hash;
}

const credentials = z.object({
  name: z.string(),
  email: z.email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});
const registration = credentials.extend({
  name: z.string().trim().min(1, 'Enter your name.'),
  password: z.string().min(8, 'Use at least 8 characters.'),
});
type Values = z.infer<typeof credentials>;
type FieldKey = keyof Values;

const messages: Record<number, string> = {
  401: 'Email or password is incorrect.',
  403: 'Your account is disabled. Contact an administrator.',
  409: 'This email is already registered.',
  429: 'Too many attempts. Please try again later.',
};

const FIELD_META: Readonly<
  Record<FieldKey, { label: string; placeholder: string }>
> = {
  name: { label: 'Name', placeholder: 'Your full name' },
  email: { label: 'Email', placeholder: 'you@example.com' },
  password: { label: 'Password', placeholder: 'Enter your password' },
};

function AuthForm({ creating = false }: { creating?: boolean }) {
  const mode = creating ? 'register' : 'login';
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(creating ? registration : credentials),
    defaultValues: { name: '', email: '', password: '' },
  });
  const [showPassword, setShowPassword] = useState(false);
  const [params] = useSearchParams();
  const next = params.get('next');
  const user = useSession((s) => s.user);
  const tokens = useSession((s) => s.tokens);

  if (user) return <Navigate replace to={destination(next, user.role)} />;
  if (tokens) return <SessionCheckingCard />;

  async function submit(values: Values) {
    try {
      const { data } = creating
        ? await registerCitizen(values)
        : await login({ email: values.email, password: values.password });
      useSession.getState().signIn(data);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        if (error.status === 422) {
          let mapped = false;
          for (const field of ['email', 'password', 'name'] as const) {
            const detail = error.details?.[field];
            if (
              (field !== 'name' || creating) &&
              Array.isArray(detail) &&
              typeof detail[0] === 'string'
            ) {
              setError(field, { message: detail[0] }, { shouldFocus: !mapped });
              mapped = true;
            }
          }
          if (mapped) return;
        }
        setError('root', { message: messages[error.status] ?? error.message });
      } else
        setError('root', { message: 'Could not connect. Please try again.' });
    }
  }

  const title = creating ? 'Create citizen account' : 'Sign in';
  const visibleFields: FieldKey[] = creating
    ? ['name', 'email', 'password']
    : ['email', 'password'];

  return (
    <section className="cv-panel auth-card mx-auto my-8 max-w-md text-card-foreground">
      <p className="eyebrow">CrowdVision · Connected for safety</p>
      <h1 className="mb-3 mt-5 text-3xl font-semibold">{title}</h1>
      <p className="mb-7 text-muted-foreground">
        {creating
          ? 'A safer venue starts with people who care. Join your community.'
          : 'Welcome back. Your workspace is ready when you are.'}
      </p>
      <form noValidate onSubmit={handleSubmit(submit)} className="grid gap-4">
        {visibleFields.map((key) => {
          const inputId = `auth-${key}`;
          const errorId = `${inputId}-error`;
          const hintId = `${inputId}-hint`;
          const fieldError = errors[key];
          const hint =
            creating && key === 'password'
              ? 'Use at least 8 characters.'
              : undefined;
          const describedBy = fieldError ? errorId : hint ? hintId : undefined;
          const isPassword = key === 'password';
          const autoComplete = isPassword
            ? creating
              ? 'new-password'
              : 'current-password'
            : key;

          return (
            <div className="grid gap-2" key={key}>
              <Label htmlFor={inputId}>{FIELD_META[key].label}</Label>
              {isPassword ? (
                <div className="relative flex items-center">
                  <Input
                    id={inputId}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={autoComplete}
                    placeholder={
                      creating
                        ? 'Create a password'
                        : FIELD_META[key].placeholder
                    }
                    className="pr-12"
                    aria-invalid={!!fieldError}
                    aria-describedby={describedBy}
                    {...register(key)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                    aria-pressed={showPassword}
                    className="absolute right-1 top-1/2 flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              ) : (
                <Input
                  id={inputId}
                  type={key === 'email' ? 'email' : 'text'}
                  autoComplete={autoComplete}
                  placeholder={FIELD_META[key].placeholder}
                  aria-invalid={!!fieldError}
                  aria-describedby={describedBy}
                  {...register(key)}
                />
              )}
              {fieldError ? (
                <p
                  id={errorId}
                  role="alert"
                  className="flex items-center gap-1.5 text-xs font-medium text-critical"
                >
                  <AlertCircle
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{fieldError.message}</span>
                </p>
              ) : (
                hint && (
                  <p id={hintId} className="text-xs text-muted-foreground">
                    {hint}
                  </p>
                )
              )}
            </div>
          );
        })}

        {errors.root?.message && (
          <Alert variant="critical" role="alert">
            <AlertCircle aria-hidden="true" />
            <AlertDescription>{errors.root.message}</AlertDescription>
          </Alert>
        )}

        <Button
          type="submit"
          size="lg"
          className="w-full"
          pending={isSubmitting}
          pendingText={mode === 'login' ? 'Signing in…' : 'Creating account…'}
        >
          {title}
        </Button>
      </form>
      <Link
        className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4"
        to={{
          pathname: creating ? '/login' : '/register',
          search: params.toString(),
        }}
      >
        {creating ? 'Sign in' : 'Create citizen account'}
      </Link>
    </section>
  );
}

export function LoginForm() {
  return <AuthForm />;
}

export function RegisterForm() {
  return <AuthForm creating />;
}
