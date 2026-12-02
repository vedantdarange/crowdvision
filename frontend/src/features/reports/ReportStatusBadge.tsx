import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Flame,
  HeartPulse,
  HelpCircle,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Siren,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import type { ReportKind, ReportStatus, SosType } from '@contract/types';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { GeolocationState } from './useGeolocation';

export const SOS_OPTIONS: ReadonlyArray<{
  value: SosType;
  label: string;
  hint: string;
  Icon: LucideIcon;
}> = [
  {
    value: 'CRUSH_RISK',
    label: 'Crush risk',
    hint: 'Dangerous crowd pressure or bottleneck',
    Icon: AlertTriangle,
  },
  {
    value: 'MEDICAL',
    label: 'Medical',
    hint: 'Injury, fainting, or urgent medical help',
    Icon: HeartPulse,
  },
  {
    value: 'FIRE',
    label: 'Fire',
    hint: 'Smoke, fire, or electrical hazard',
    Icon: Flame,
  },
  {
    value: 'LOST_CHILD',
    label: 'Lost child',
    hint: 'Missing child or separated vulnerable person',
    Icon: Search,
  },
  {
    value: 'OTHER',
    label: 'Other',
    hint: 'Other urgent safety concern',
    Icon: HelpCircle,
  },
];

export function sosTypeLabel(sosType: SosType | null | undefined): string {
  const match = SOS_OPTIONS.find((item) => item.value === sosType);
  return match?.label ?? 'SOS';
}

export function sosTypeIcon(sosType: SosType | null | undefined): LucideIcon {
  const match = SOS_OPTIONS.find((item) => item.value === sosType);
  return match?.Icon ?? Siren;
}

const STATUS_META: Record<
  ReportStatus,
  { label: string; Icon: LucideIcon; className: string }
> = {
  PENDING: {
    label: 'Pending',
    Icon: Clock,
    className: 'border border-warning/35 bg-warning-bg text-warning',
  },
  VERIFIED: {
    label: 'Verified',
    Icon: CheckCircle2,
    className: 'border border-safe/35 bg-safe-bg text-safe',
  },
  DISMISSED: {
    label: 'Dismissed',
    Icon: XCircle,
    className: 'border border-border bg-muted text-muted-foreground',
  },
};

export function ReportStatusChip({ status }: { status: ReportStatus }) {
  const { label, Icon, className } = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${className}`}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function ReportKindBadge({
  kind,
  sosType,
}: {
  kind: ReportKind;
  sosType: SosType | null;
}) {
  if (kind === 'SOS') {
    const Icon = sosTypeIcon(sosType);
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-critical/40 bg-critical-bg px-2.5 py-1 text-xs font-bold tracking-wide text-critical uppercase">
        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
        <span>SOS · {sosTypeLabel(sosType)}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
      <Camera className="size-3.5 shrink-0" aria-hidden="true" />
      <span>Crowd photo</span>
    </span>
  );
}

export function LocationStatusBox({
  geo,
  reasonText,
  heading,
}: {
  geo: GeolocationState;
  reasonText: string;
  heading?: string;
}) {
  const ready = geo.status === 'ready' && geo.coords;
  const locating = geo.status === 'locating';

  return (
    <div className="cv-panel space-y-3 p-4 sm:p-5">
      {heading && (
        <h2 className="text-base font-semibold text-foreground">{heading}</h2>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold text-foreground">
          {locating ? (
            <Loader2
              className="size-4.5 shrink-0 animate-spin text-primary"
              aria-hidden="true"
            />
          ) : ready ? (
            <MapPin
              className="size-4.5 shrink-0 text-safe"
              aria-hidden="true"
            />
          ) : (
            <MapPin
              className="size-4.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          )}
          <span className="text-sm sm:text-base">
            {ready && geo.coords
              ? `Location ready · accuracy ±${geo.coords.accuracy} m`
              : locating
                ? 'Capturing high-accuracy GPS location (up to 10 s)...'
                : 'Location required'}
          </span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={geo.retry}
          disabled={locating}
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          Retry location
        </Button>
      </div>
      {ready && geo.coords && geo.coords.accuracy > 100 && (
        <p className="text-xs text-muted-foreground" role="status">
          Accuracy radius is over 100 m — if indoors, step near an open area and
          retry if needed.
        </p>
      )}
      {geo.error && (
        <Alert variant="warning" role="alert">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{geo.error}</AlertDescription>
        </Alert>
      )}
      <p className="text-xs text-muted-foreground">{reasonText}</p>
    </div>
  );
}
