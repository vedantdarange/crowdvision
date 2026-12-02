import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { Megaphone, TriangleAlert } from 'lucide-react';
import type { ZoneState } from '@contract/types';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ApiRequestError } from '@/lib/apiClient';
import { AdvisoryCard } from './AdvisoryCard';
import { useCreateAdvisory } from './api';

const TITLE_MAX = 255;
const BODY_MAX = 4000;

const advisorySchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Enter an advisory title.')
    .max(TITLE_MAX, 'Keep title within 255 characters.'),
  body: z
    .string()
    .trim()
    .min(1, 'Enter the advisory message.')
    .max(BODY_MAX, 'Keep message within 4000 characters.'),
  severity: z.enum(['INFO', 'WARNING', 'URGENT']),
  zone_id: z.string(),
  expires_at: z.string().refine((value) => {
    if (!value.trim()) return true;
    const ms = Date.parse(value);
    return Number.isFinite(ms) && ms > Date.now();
  }, 'Expiry time must be in the future.'),
});

type AdvisoryFormValues = z.infer<typeof advisorySchema>;

export function AdvisoryForm({ zones }: { zones: ZoneState[] }) {
  const createMutation = useCreateAdvisory();
  const [previewCreatedAt] = useState(() => new Date().toISOString());

  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AdvisoryFormValues>({
    resolver: zodResolver(advisorySchema),
    defaultValues: {
      title: '',
      body: '',
      severity: 'INFO',
      zone_id: '',
      expires_at: '',
    },
  });

  const watched = useWatch({ control });
  const titleValue = watched.title ?? '';
  const bodyValue = watched.body ?? '';
  const severityValue = watched.severity ?? 'INFO';
  const zoneIdValue = watched.zone_id ?? '';
  const expiresAtValue = watched.expires_at ?? '';

  const selectedZone = zoneIdValue
    ? (zones.find((z) => String(z.id) === zoneIdValue) ?? null)
    : null;
  const scopeSummary = selectedZone ? selectedZone.name : 'All zones (public)';

  const trimmedExpiry = expiresAtValue.trim();
  const parsedExpiryMs = trimmedExpiry ? Date.parse(trimmedExpiry) : NaN;
  const previewExpiresAt = Number.isFinite(parsedExpiryMs)
    ? new Date(parsedExpiryMs).toISOString()
    : null;
  const expirySummary = !trimmedExpiry
    ? 'No expiry (active until retracted)'
    : Number.isFinite(parsedExpiryMs)
      ? `Expires ${new Date(parsedExpiryMs).toLocaleString()}`
      : 'Invalid expiry time';

  async function onSubmit(values: AdvisoryFormValues) {
    try {
      const zoneId = values.zone_id ? Number(values.zone_id) : null;
      const expiresAt = values.expires_at.trim()
        ? new Date(values.expires_at).toISOString()
        : null;

      await createMutation.mutateAsync({
        title: values.title.trim(),
        body: values.body.trim(),
        severity: values.severity,
        zone_id: zoneId,
        expires_at: expiresAt,
      });

      reset({
        title: '',
        body: '',
        severity: 'INFO',
        zone_id: '',
        expires_at: '',
      });
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 422) {
        let mapped = false;
        for (const field of [
          'title',
          'body',
          'severity',
          'zone_id',
          'expires_at',
        ] as const) {
          const detail = error.details?.[field];
          if (Array.isArray(detail) && typeof detail[0] === 'string') {
            setError(field, { message: detail[0] }, { shouldFocus: !mapped });
            mapped = true;
          }
        }
        if (mapped) return;
      }
      setError('root', {
        message:
          error instanceof Error
            ? error.message
            : 'Could not publish advisory.',
      });
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(onSubmit)(e)}
      className="glass grid gap-4"
      noValidate
    >
      <h2>Publish new advisory</h2>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="adv-title">Title</Label>
          <span
            id="adv-title-count"
            className="tabular-nums text-xs text-muted-foreground"
          >
            {titleValue.length} / {TITLE_MAX}
          </span>
        </div>
        <Input
          id="adv-title"
          maxLength={TITLE_MAX}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={
            errors.title ? 'adv-title-error adv-title-count' : 'adv-title-count'
          }
          placeholder="E.g. Use East Gate exit lane"
          {...register('title')}
        />
        {errors.title && (
          <p
            id="adv-title-error"
            role="alert"
            className="text-critical text-sm"
          >
            {errors.title.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="adv-body">Message</Label>
          <span
            id="adv-body-count"
            className="tabular-nums text-xs text-muted-foreground"
          >
            {bodyValue.length} / {BODY_MAX}
          </span>
        </div>
        <Textarea
          id="adv-body"
          rows={4}
          maxLength={BODY_MAX}
          aria-invalid={Boolean(errors.body)}
          aria-describedby={
            errors.body ? 'adv-body-error adv-body-count' : 'adv-body-count'
          }
          placeholder="Clear instructions for visitors on site."
          {...register('body')}
        />
        {errors.body && (
          <p id="adv-body-error" role="alert" className="text-critical text-sm">
            {errors.body.message}
          </p>
        )}
      </div>

      <div className="police-filters">
        <div className="space-y-1.5">
          <Label htmlFor="adv-severity">Severity</Label>
          <Controller
            name="severity"
            control={control}
            render={({ field }) => (
              <select
                id="adv-severity"
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
              >
                <option value="INFO">Info</option>
                <option value="WARNING">Warning</option>
                <option value="URGENT">Urgent</option>
              </select>
            )}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="adv-zone">Scope</Label>
          <Controller
            name="zone_id"
            control={control}
            render={({ field }) => (
              <select
                id="adv-zone"
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
              >
                <option value="">All zones (global)</option>
                {zones
                  .filter((z) => z.is_active)
                  .map((z) => (
                    <option key={z.id} value={String(z.id)}>
                      {z.name}
                    </option>
                  ))}
              </select>
            )}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="adv-expires">Optional expiry (local time)</Label>
          <Input
            id="adv-expires"
            type="datetime-local"
            aria-invalid={Boolean(errors.expires_at)}
            aria-describedby={
              errors.expires_at
                ? 'adv-expires-error adv-expires-hint'
                : 'adv-expires-hint'
            }
            {...register('expires_at')}
          />
          <p id="adv-expires-hint" className="text-xs text-muted-foreground">
            Leave blank to keep active until retracted.
          </p>
          {errors.expires_at && (
            <p
              id="adv-expires-error"
              role="alert"
              className="text-critical text-sm"
            >
              {errors.expires_at.message}
            </p>
          )}
        </div>
      </div>

      <section
        aria-label="Live advisory preview"
        className="cv-inset space-y-3 p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold tracking-wide text-muted-foreground uppercase">
            Live public preview
          </span>
          <span className="text-muted-foreground">
            Scope: <strong className="text-foreground">{scopeSummary}</strong> ·{' '}
            <span>{expirySummary}</span>
          </span>
        </div>

        <AdvisoryCard
          preview
          headingLevel="h3"
          advisory={{
            title: titleValue.trim() || 'Advisory title preview',
            body:
              bodyValue.trim() ||
              'Write visitor instructions above to preview how this advisory appears on public pages.',
            severity: severityValue,
            zone_id: selectedZone ? selectedZone.id : null,
            zone_name: selectedZone ? selectedZone.name : null,
            created_at: previewCreatedAt,
            expires_at: previewExpiresAt,
          }}
        />
      </section>

      {errors.root && (
        <Alert variant="critical" role="alert">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>{errors.root.message}</AlertDescription>
        </Alert>
      )}

      <div>
        <Button
          type="submit"
          className="min-h-11 gap-2"
          pending={isSubmitting || createMutation.isPending}
          pendingText="Publishing..."
        >
          <Megaphone size={16} aria-hidden="true" />
          Broadcast advisory
        </Button>
      </div>
    </form>
  );
}
