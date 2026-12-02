import { useCallback, useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  AlertCircle,
  BellRing,
  Gauge,
  LifeBuoy,
  RotateCcw,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import type { Settings } from '@contract/types';
import { FormSectionSkeleton } from '@/components/PageSkeletons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { HelpEditor, type HelpEditorMeta } from './HelpEditor';
import { ManagementPage, WriteError } from './ManagementLayout';
import { useSaveSettings, useSettings } from './managementApi';
import {
  bounds,
  numericSchema,
  thresholdIssue,
  thresholdsValid,
  wholeNumber,
} from './settingsSchema';

type Numeric = Omit<Settings, 'help_info'>;
type NumericKey = keyof Numeric;
type Spec = [NumericKey, string, string, string];
type GroupKey = 'Detection' | 'Alerting' | 'Defaults';

interface Subgroup {
  title: string;
  description: string;
  fields: Spec[];
}

interface SectionConfig {
  id: string;
  key: GroupKey;
  title: string;
  description: string;
  icon: typeof SlidersHorizontal;
  subgroups: Subgroup[];
}

const settingsSchema = numericSchema.refine(thresholdsValid, thresholdIssue);

const SECTIONS: SectionConfig[] = [
  {
    id: 'settings-section-detection',
    key: 'Detection',
    title: 'Detection',
    description:
      'Control person-detector sensitivity, temporal smoothing, and frame capture bandwidth.',
    icon: SlidersHorizontal,
    subgroups: [
      {
        title: 'Model & smoothing',
        description: 'Tune detector confidence and frame-window stabilization.',
        fields: [
          [
            'detect_conf',
            'Detection confidence',
            'ratio',
            'Count a person only when detector confidence reaches this value.',
          ],
          [
            'smoothing_window',
            'Smoothing window',
            'frames',
            'Take the median count over this many recent frames.',
          ],
        ],
      },
      {
        title: 'Capture & staleness',
        description: 'Set capture rate, image dimensions, and source timeout.',
        fields: [
          [
            'target_fps',
            'Capture rate',
            'frames/s',
            'Limit how many frames each source sends per second.',
          ],
          [
            'frame_width',
            'Frame width',
            'px',
            'Resize each captured frame to this width before sending it.',
          ],
          [
            'jpeg_quality',
            'JPEG quality',
            'ratio',
            'Higher quality preserves more detail and sends larger images.',
          ],
          [
            'stale_after_s',
            'Feed timeout',
            's',
            'Mark a source offline after this long without a frame.',
          ],
        ],
      },
    ],
  },
  {
    id: 'settings-section-alerting',
    key: 'Alerting',
    title: 'Alerting',
    description:
      'Prevent transient spikes from flapping alerts and configure responder reminder intervals.',
    icon: BellRing,
    subgroups: [
      {
        title: 'Trigger & clear hysteresis',
        description:
          'Require sustained readings before escalating or clearing.',
        fields: [
          [
            'debounce_s',
            'Rise delay',
            's',
            'Wait this long above a threshold before raising the level.',
          ],
          [
            'clear_s',
            'Clear delay',
            's',
            'Wait this long below the clearing threshold before lowering the level.',
          ],
          [
            'hysteresis_ratio',
            'Hysteresis',
            'ratio',
            'The level can step down once the reading falls below this fraction of its threshold.',
          ],
        ],
      },
      {
        title: 'Escalation & re-raise',
        description: 'Manage notification spacing and post-resolution checks.',
        fields: [
          [
            'cooldown_s',
            'Warning cooldown',
            's',
            'Wait this long between warning notifications for one zone.',
          ],
          [
            'escalation_s',
            'Critical reminder interval',
            's',
            'Repeat notifications at this interval while a critical alert awaits acknowledgement.',
          ],
          [
            'reraise_after_s',
            'Re-raise delay',
            's',
            'After resolution, a zone still over its limit raises a new alert after this delay (default 60 s).',
          ],
        ],
      },
    ],
  },
  {
    id: 'settings-section-defaults',
    key: 'Defaults',
    title: 'Defaults',
    description:
      'Baseline Fruin crowd-density limits pre-filled when creating new zones.',
    icon: Gauge,
    subgroups: [
      {
        title: 'Default zone thresholds',
        description: 'Warning density must remain below critical density.',
        fields: [
          [
            'default_warning_density',
            'Default warning density',
            'people/m²',
            'New zones enter warning at this density unless their threshold is customized.',
          ],
          [
            'default_critical_density',
            'Default critical density',
            'people/m²',
            'New zones enter critical at this density unless their threshold is customized.',
          ],
        ],
      },
    ],
  },
];

const ALL_NUMERIC_KEYS: NumericKey[] = SECTIONS.flatMap((section) =>
  section.subgroups.flatMap((subgroup) => subgroup.fields.map(([key]) => key)),
);

export function numericDiff(
  original: Numeric,
  values: Numeric,
): Partial<Numeric> {
  const patch: Partial<Numeric> = {};
  for (const key of ALL_NUMERIC_KEYS) {
    if (values[key] !== original[key]) patch[key] = values[key];
  }
  return patch;
}

type SectionMetaMap = Record<
  GroupKey,
  { dirtyCount: number; errorCount: number }
>;

const EMPTY_NUMERIC_META: SectionMetaMap = {
  Detection: { dirtyCount: 0, errorCount: 0 },
  Alerting: { dirtyCount: 0, errorCount: 0 },
  Defaults: { dirtyCount: 0, errorCount: 0 },
};

function scrollToSection(id: string) {
  if (typeof document === 'undefined') return;
  const target = document.getElementById(id);
  if (!target) return;
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  if (typeof target.scrollIntoView === 'function') {
    target.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  }
  const heading = target.querySelector<HTMLElement>('h2');
  if (heading) {
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
  }
}

function NumericEditor({
  settings,
  onMetaChange,
}: {
  settings: Settings;
  onMetaChange: (meta: SectionMetaMap) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { defaultValues, isDirty, dirtyFields, errors },
  } = useForm<Numeric>({
    defaultValues: settings,
    resolver: zodResolver(settingsSchema),
  });
  const save = useSaveSettings();

  const sectionCounts = SECTIONS.map((section) => {
    let dirtyCount = 0;
    let errorCount = 0;
    for (const subgroup of section.subgroups) {
      for (const [key] of subgroup.fields) {
        if (dirtyFields[key]) dirtyCount += 1;
        if (errors[key]) errorCount += 1;
      }
    }
    return [dirtyCount, errorCount] as const;
  });
  const [dDirty, dErr] = sectionCounts[0]!;
  const [aDirty, aErr] = sectionCounts[1]!;
  const [defDirty, defErr] = sectionCounts[2]!;

  useEffect(() => {
    onMetaChange({
      Detection: { dirtyCount: dDirty, errorCount: dErr },
      Alerting: { dirtyCount: aDirty, errorCount: aErr },
      Defaults: { dirtyCount: defDirty, errorCount: defErr },
    });
  }, [dDirty, dErr, aDirty, aErr, defDirty, defErr, onMetaChange]);

  const totalDirtyCount = ALL_NUMERIC_KEYS.filter((key) =>
    Boolean(dirtyFields[key]),
  ).length;

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={handleSubmit((values) => {
        const patch = numericDiff(defaultValues as Numeric, values);
        if (Object.keys(patch).length) {
          save.mutate(patch, { onSuccess: (data) => reset(data) });
        }
      })}
    >
      <fieldset disabled={save.isPending} className="space-y-5">
        {SECTIONS.map((section) => {
          const Icon = section.icon;
          return (
            <section
              key={section.key}
              id={section.id}
              className="glass space-y-4 scroll-mt-6"
            >
              <div className="space-y-1">
                <h2
                  tabIndex={-1}
                  className="flex items-center gap-2 outline-none"
                >
                  <Icon
                    className="size-5 text-muted-foreground"
                    aria-hidden="true"
                  />
                  {section.title}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {section.description}
                </p>
              </div>

              <div className="space-y-4">
                {section.subgroups.map((subgroup) => (
                  <div
                    key={subgroup.title}
                    className="space-y-3 rounded-2xl border border-border bg-surface-inset p-4"
                  >
                    <div>
                      <h3 className="font-heading text-base font-semibold text-foreground">
                        {subgroup.title}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {subgroup.description}
                      </p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {subgroup.fields.map(([key, label, unit, hint]) => {
                        const [min, max] = bounds[key];
                        const inputId = `setting-${key}`;
                        const hintId = `${key}-hint`;
                        const errorId = `${key}-error`;
                        const fieldError = errors[key];
                        return (
                          <div key={key} className="space-y-1.5">
                            <Label htmlFor={inputId}>
                              {label} ({unit})
                            </Label>
                            <Input
                              id={inputId}
                              aria-invalid={Boolean(fieldError)}
                              aria-describedby={
                                fieldError ? `${hintId} ${errorId}` : hintId
                              }
                              type="number"
                              required
                              min={min}
                              max={max}
                              step={wholeNumber(key) ? 1 : 'any'}
                              {...register(key, { valueAsNumber: true })}
                            />
                            <p
                              id={hintId}
                              className="text-xs text-muted-foreground"
                            >
                              {min}–{max} {unit}. {hint}
                            </p>
                            {fieldError && (
                              <p
                                id={errorId}
                                role="alert"
                                className="text-sm text-critical"
                              >
                                {fieldError.message}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </fieldset>

      <WriteError error={save.error} />

      <div
        data-slot="dirty-save-bar"
        className={cn(
          'sticky bottom-20 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 shadow-lg transition-colors lg:bottom-4',
          isDirty
            ? 'border-primary/35 bg-popover/95 text-popover-foreground backdrop-blur-md'
            : 'border-border bg-card/90 text-muted-foreground',
        )}
      >
        <div className="flex items-center gap-2 text-sm">
          {isDirty ? (
            <>
              <span
                className="inline-block size-2 rounded-full bg-warning"
                aria-hidden="true"
              />
              <span>
                <strong className="tabular-nums">{totalDirtyCount}</strong>{' '}
                unsaved threshold or capture{' '}
                {totalDirtyCount === 1 ? 'setting' : 'settings'}
              </span>
            </>
          ) : (
            <span>All threshold and capture settings saved.</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!isDirty || save.isPending}
            onClick={() => {
              reset(settings);
              save.reset();
            }}
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Discard
          </Button>
          <Button
            type="submit"
            disabled={!isDirty}
            pending={save.isPending}
            pendingText="Saving settings…"
          >
            <Save className="size-4" aria-hidden="true" />
            Save settings
          </Button>
        </div>
      </div>
    </form>
  );
}

function Editors() {
  const { data } = useSettings();
  const [numericMeta, setNumericMeta] =
    useState<SectionMetaMap>(EMPTY_NUMERIC_META);
  const [helpMeta, setHelpMeta] = useState<HelpEditorMeta>({
    isDirty: false,
    errorCount: 0,
  });

  const handleNumericMeta = useCallback((next: SectionMetaMap) => {
    setNumericMeta((prev) =>
      prev.Detection.dirtyCount === next.Detection.dirtyCount &&
      prev.Detection.errorCount === next.Detection.errorCount &&
      prev.Alerting.dirtyCount === next.Alerting.dirtyCount &&
      prev.Alerting.errorCount === next.Alerting.errorCount &&
      prev.Defaults.dirtyCount === next.Defaults.dirtyCount &&
      prev.Defaults.errorCount === next.Defaults.errorCount
        ? prev
        : next,
    );
  }, []);

  const handleHelpMeta = useCallback((next: HelpEditorMeta) => {
    setHelpMeta((prev) =>
      prev.isDirty === next.isDirty && prev.errorCount === next.errorCount
        ? prev
        : next,
    );
  }, []);

  const navItems = [
    ...SECTIONS.map((s) => ({
      id: s.id,
      label: s.title,
      icon: s.icon,
      dirty: numericMeta[s.key].dirtyCount > 0,
      dirtyCount: numericMeta[s.key].dirtyCount,
      errorCount: numericMeta[s.key].errorCount,
    })),
    {
      id: 'settings-section-help',
      label: 'Public help information',
      icon: LifeBuoy,
      dirty: helpMeta.isDirty,
      dirtyCount: helpMeta.isDirty ? 1 : 0,
      errorCount: helpMeta.errorCount,
    },
  ];

  return (
    <>
      <nav
        aria-label="Settings sections"
        className="glass flex flex-wrap items-center gap-2 p-3"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Button
              key={item.id}
              type="button"
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={() => scrollToSection(item.id)}
            >
              <Icon className="size-3.5" aria-hidden="true" />
              <span>{item.label}</span>
              {item.dirty && (
                <span className="rounded-full border border-warning/40 bg-warning-bg px-2 py-0.5 text-xs font-semibold text-warning">
                  Unsaved
                </span>
              )}
              {item.errorCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-critical/40 bg-critical-bg px-2 py-0.5 text-xs font-semibold text-critical">
                  <AlertCircle className="size-3" aria-hidden="true" />
                  {item.errorCount}
                </span>
              )}
            </Button>
          );
        })}
      </nav>
      <NumericEditor settings={data} onMetaChange={handleNumericMeta} />
      <HelpEditor
        id="settings-section-help"
        help={data.help_info}
        onMetaChange={handleHelpMeta}
      />
    </>
  );
}

export function Component() {
  return (
    <ManagementPage
      title="Settings"
      description="Configure detector sensitivity, alert hysteresis, default zone thresholds, and public help contacts."
      fallback={<FormSectionSkeleton sections={3} />}
    >
      <Editors />
    </ManagementPage>
  );
}
