import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  useFieldArray,
  useForm,
  type FieldErrors,
  type UseFormReturn,
} from 'react-hook-form';
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  LifeBuoy,
  MapPin,
  Phone,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { HelpInfo } from '@contract/types';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useSaveSettings } from './managementApi';
import { WriteError } from './ManagementLayout';
import { helpSchema } from './settingsSchema';

export interface HelpEditorMeta {
  isDirty: boolean;
  errorCount: number;
}

type HelpSectionKey = 'emergency_numbers' | 'medical_points' | 'exits';
type LocationGroup = 'medical_points' | 'exits';

function countSectionErrors(node: unknown): number {
  if (!node || typeof node !== 'object') return 0;
  if (Array.isArray(node)) {
    return node.reduce<number>(
      (sum, item) => sum + countSectionErrors(item),
      0,
    );
  }
  const record = node as Record<string, unknown>;
  let total = typeof record.message === 'string' && record.message ? 1 : 0;
  for (const [key, value] of Object.entries(record)) {
    if (key === 'ref' || key === 'message' || key === 'type') continue;
    total += countSectionErrors(value);
  }
  return total;
}

function collectSectionMessages(
  node: unknown,
  prefix: string,
  out: string[],
): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    node.forEach((item, index) =>
      collectSectionMessages(item, `${prefix} #${index + 1}`, out),
    );
    return;
  }
  const record = node as Record<string, unknown>;
  if (typeof record.message === 'string' && record.message) {
    out.push(`${prefix}: ${record.message}`);
  }
  for (const [key, value] of Object.entries(record)) {
    if (key === 'ref' || key === 'message' || key === 'type') continue;
    const label = key === 'root' ? prefix : `${prefix} (${key})`;
    collectSectionMessages(value, label, out);
  }
}

function SectionHeader({
  title,
  count,
  errorCount,
  open,
  icon: Icon,
}: {
  title: string;
  count: number;
  errorCount: number;
  open: boolean;
  icon: typeof Phone;
}) {
  return (
    <CollapsibleTrigger asChild>
      <button
        type="button"
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-border bg-surface-inset px-3.5 py-2.5 text-left transition-colors hover:bg-muted/60"
      >
        <span className="flex items-center gap-2.5">
          {open ? (
            <ChevronDown
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          ) : (
            <ChevronRight
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          )}
          <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
          <span className="font-heading text-base font-semibold text-foreground">
            {title}
          </span>
          <span className="rounded-full border border-border bg-card px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
            {count}
          </span>
        </span>
        {errorCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-critical/40 bg-critical-bg px-2.5 py-0.5 text-xs font-semibold text-critical">
            <AlertCircle className="size-3.5" aria-hidden="true" />
            {errorCount} {errorCount === 1 ? 'error' : 'errors'}
          </span>
        )}
      </button>
    </CollapsibleTrigger>
  );
}

function Places({
  form,
  name,
  title,
  open,
  onOpenChange,
}: {
  form: UseFormReturn<HelpInfo>;
  name: LocationGroup;
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name,
  });
  const sectionErrors = form.formState.errors[name];
  const errorCount = countSectionErrors(sectionErrors);

  return (
    <Collapsible
      open={open}
      onOpenChange={onOpenChange}
      className="space-y-3 rounded-2xl border border-border/80 bg-card/55 p-3.5"
    >
      <SectionHeader
        title={title}
        count={fields.length}
        errorCount={errorCount}
        open={open}
        icon={MapPin}
      />
      <CollapsibleContent className="space-y-3 pt-1">
        {!fields.length && (
          <p className="text-sm text-muted-foreground">
            No {title.toLowerCase()} listed.
          </p>
        )}
        {sectionErrors?.root?.message && (
          <p role="alert" className="text-sm text-critical">
            {sectionErrors.root.message}
          </p>
        )}
        {fields.map((field, i) => {
          const rowErrors = sectionErrors?.[i];
          const nameId = `help-${name}-${i}-name`;
          const noteId = `help-${name}-${i}-note`;
          return (
            <fieldset
              key={field.id}
              className="space-y-3 rounded-xl border border-border bg-card p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <legend className="text-sm font-semibold text-foreground">
                  {title} · {i + 1}
                </legend>
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={() => remove(i)}
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Remove row {i + 1}
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor={nameId}>Name</Label>
                  <Input
                    id={nameId}
                    maxLength={120}
                    aria-invalid={Boolean(rowErrors?.name)}
                    aria-describedby={
                      rowErrors?.name ? `${nameId}-error` : undefined
                    }
                    {...form.register(`${name}.${i}.name`)}
                  />
                  {rowErrors?.name && (
                    <p
                      id={`${nameId}-error`}
                      role="alert"
                      className="text-sm text-critical"
                    >
                      {rowErrors.name.message ?? 'Enter a name.'}
                    </p>
                  )}
                </div>

                {(['lat', 'lng'] as const).map((axis) => {
                  const axisId = `help-${name}-${i}-${axis}`;
                  const axisError = rowErrors?.[axis];
                  return (
                    <div key={axis} className="space-y-1.5">
                      <Label htmlFor={axisId}>
                        {axis === 'lat' ? 'Latitude' : 'Longitude'}
                      </Label>
                      <Input
                        id={axisId}
                        type="number"
                        step="any"
                        min={axis === 'lat' ? -90 : -180}
                        max={axis === 'lat' ? 90 : 180}
                        aria-invalid={Boolean(axisError)}
                        aria-describedby={
                          axisError ? `${axisId}-error` : undefined
                        }
                        {...form.register(`${name}.${i}.${axis}`, {
                          setValueAs: (v) =>
                            v === '' || v == null ? null : Number(v),
                        })}
                      />
                      {axisError && (
                        <p
                          id={`${axisId}-error`}
                          role="alert"
                          className="text-sm text-critical"
                        >
                          {axisError.message ??
                            (axis === 'lat'
                              ? 'Latitude must be between -90 and 90.'
                              : 'Longitude must be between -180 and 180.')}
                        </p>
                      )}
                    </div>
                  );
                })}

                <div className="space-y-1.5">
                  <Label htmlFor={noteId}>Note</Label>
                  <Input
                    id={noteId}
                    maxLength={500}
                    aria-invalid={Boolean(rowErrors?.note)}
                    aria-describedby={
                      rowErrors?.note ? `${noteId}-error` : undefined
                    }
                    {...form.register(`${name}.${i}.note`, {
                      setValueAs: (v) => v || null,
                    })}
                  />
                  {rowErrors?.note && (
                    <p
                      id={`${noteId}-error`}
                      role="alert"
                      className="text-sm text-critical"
                    >
                      {rowErrors.note.message ?? 'Keep note within 500 chars.'}
                    </p>
                  )}
                </div>
              </div>
            </fieldset>
          );
        })}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            onOpenChange(true);
            append({ name: '', lat: null, lng: null, note: null });
          }}
        >
          <Plus className="size-3.5" aria-hidden="true" />
          Add {name === 'exits' ? 'exit' : 'medical point'}
        </Button>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function HelpEditor({
  help,
  id,
  onMetaChange,
}: {
  help: HelpInfo;
  id?: string;
  onMetaChange?: (meta: HelpEditorMeta) => void;
}) {
  const form = useForm<HelpInfo>({
    defaultValues: help,
    resolver: zodResolver(helpSchema),
  });
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'emergency_numbers',
  });
  const save = useSaveSettings();
  const [openSections, setOpenSections] = useState<
    Record<HelpSectionKey, boolean>
  >({
    emergency_numbers: true,
    medical_points: true,
    exits: true,
  });

  const { errors, isDirty } = form.formState;
  const emergencyErrorCount = countSectionErrors(errors.emergency_numbers);
  const medicalErrorCount = countSectionErrors(errors.medical_points);
  const exitsErrorCount = countSectionErrors(errors.exits);
  const rootErrorCount = errors.root?.message ? 1 : 0;
  const totalErrorCount =
    emergencyErrorCount + medicalErrorCount + exitsErrorCount + rootErrorCount;

  useEffect(() => {
    onMetaChange?.({ isDirty, errorCount: totalErrorCount });
  }, [isDirty, totalErrorCount, onMetaChange]);

  function expandSectionsWithErrors(fieldErrors: FieldErrors<HelpInfo>) {
    setOpenSections((current) => ({
      emergency_numbers:
        current.emergency_numbers ||
        countSectionErrors(fieldErrors.emergency_numbers) > 0,
      medical_points:
        current.medical_points ||
        countSectionErrors(fieldErrors.medical_points) > 0,
      exits: current.exits || countSectionErrors(fieldErrors.exits) > 0,
    }));
  }

  const errorSummary: string[] = [];
  if (errors.root?.message) errorSummary.push(errors.root.message);
  collectSectionMessages(
    errors.emergency_numbers,
    'Emergency number',
    errorSummary,
  );
  collectSectionMessages(errors.medical_points, 'Medical point', errorSummary);
  collectSectionMessages(errors.exits, 'Exit', errorSummary);

  return (
    <form
      id={id}
      noValidate
      className="glass space-y-4 scroll-mt-6"
      onSubmit={form.handleSubmit(
        (help_info) =>
          save.mutate(
            { help_info },
            { onSuccess: (data) => form.reset(data.help_info) },
          ),
        (fieldErrors) => {
          expandSectionsWithErrors(fieldErrors);
        },
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 tabIndex={-1} className="flex items-center gap-2 outline-none">
            <LifeBuoy
              className="size-5 text-muted-foreground"
              aria-hidden="true"
            />
            Public help information
          </h2>
          <p className="text-sm text-muted-foreground">
            Emergency phone lines, first-aid points, and venue exits displayed
            on the public Help page.
          </p>
        </div>
        {totalErrorCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-critical/40 bg-critical-bg px-2.5 py-1 text-xs font-semibold text-critical">
            <AlertCircle className="size-3.5" aria-hidden="true" />
            {totalErrorCount}{' '}
            {totalErrorCount === 1 ? 'validation error' : 'validation errors'}
          </span>
        )}
      </div>

      {errorSummary.length > 0 && (
        <Alert variant="critical" role="alert">
          <AlertCircle aria-hidden="true" />
          <div className="space-y-1">
            <AlertTitle>Review public help entries before saving</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-4 space-y-0.5">
                {errorSummary.map((message, index) => (
                  <li
                    key={`${index}-${message}`}
                    className="rounded-none border-0 p-0"
                  >
                    {message}
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </div>
        </Alert>
      )}

      <fieldset className="space-y-4" disabled={save.isPending}>
        <Collapsible
          open={openSections.emergency_numbers}
          onOpenChange={(open) =>
            setOpenSections((current) => ({
              ...current,
              emergency_numbers: open,
            }))
          }
          className="space-y-3 rounded-2xl border border-border/80 bg-card/55 p-3.5"
        >
          <SectionHeader
            title="Emergency numbers"
            count={fields.length}
            errorCount={emergencyErrorCount}
            open={openSections.emergency_numbers}
            icon={Phone}
          />
          <CollapsibleContent className="space-y-3 pt-1">
            {!fields.length && (
              <p className="text-sm text-muted-foreground">
                No emergency numbers listed.
              </p>
            )}
            {errors.emergency_numbers?.root?.message && (
              <p role="alert" className="text-sm text-critical">
                {errors.emergency_numbers.root.message}
              </p>
            )}
            {fields.map((field, i) => {
              const rowErrors = errors.emergency_numbers?.[i];
              const labelId = `help-em-${i}-label`;
              const numberId = `help-em-${i}-number`;
              return (
                <fieldset
                  key={field.id}
                  className="space-y-3 rounded-xl border border-border bg-card p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <legend className="text-sm font-semibold text-foreground">
                      Emergency number {i + 1}
                    </legend>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => remove(i)}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      Remove number {i + 1}
                    </Button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor={labelId}>Label</Label>
                      <Input
                        id={labelId}
                        maxLength={100}
                        aria-invalid={Boolean(rowErrors?.label)}
                        aria-describedby={
                          rowErrors?.label ? `${labelId}-error` : undefined
                        }
                        {...form.register(`emergency_numbers.${i}.label`)}
                      />
                      {rowErrors?.label && (
                        <p
                          id={`${labelId}-error`}
                          role="alert"
                          className="text-sm text-critical"
                        >
                          {rowErrors.label.message ?? 'Enter a label.'}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor={numberId}>Phone number</Label>
                      <Input
                        id={numberId}
                        type="tel"
                        maxLength={50}
                        aria-invalid={Boolean(rowErrors?.number)}
                        aria-describedby={
                          rowErrors?.number ? `${numberId}-error` : undefined
                        }
                        {...form.register(`emergency_numbers.${i}.number`)}
                      />
                      {rowErrors?.number && (
                        <p
                          id={`${numberId}-error`}
                          role="alert"
                          className="text-sm text-critical"
                        >
                          {rowErrors.number.message ?? 'Enter a phone number.'}
                        </p>
                      )}
                    </div>
                  </div>
                </fieldset>
              );
            })}
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => {
                setOpenSections((current) => ({
                  ...current,
                  emergency_numbers: true,
                }));
                append({ label: '', number: '' });
              }}
            >
              <Plus className="size-3.5" aria-hidden="true" />
              Add emergency number
            </Button>
          </CollapsibleContent>
        </Collapsible>

        <Places
          form={form}
          name="medical_points"
          title="Medical points"
          open={openSections.medical_points}
          onOpenChange={(open) =>
            setOpenSections((current) => ({
              ...current,
              medical_points: open,
            }))
          }
        />

        <Places
          form={form}
          name="exits"
          title="Exits"
          open={openSections.exits}
          onOpenChange={(open) =>
            setOpenSections((current) => ({ ...current, exits: open }))
          }
        />
      </fieldset>

      <WriteError error={save.error} />

      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3',
          isDirty
            ? 'border-primary/35 bg-surface-inset'
            : 'border-border bg-card/60',
        )}
      >
        <p className="text-xs text-muted-foreground">
          {isDirty
            ? 'Unsaved public help information changes.'
            : 'Public help information is up to date.'}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!isDirty || save.isPending}
            onClick={() => {
              form.reset(help);
              save.reset();
            }}
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Discard help changes
          </Button>
          <Button
            type="submit"
            disabled={!isDirty}
            pending={save.isPending}
            pendingText="Saving help information…"
          >
            Save help information
          </Button>
        </div>
      </div>
    </form>
  );
}
