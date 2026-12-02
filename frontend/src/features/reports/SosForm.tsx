import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { AlertCircle, CheckCircle2, PhoneCall, Siren } from 'lucide-react';
import type { Report, SosType } from '@contract/types';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatReportError, useSubmitSosReport } from './api';
import {
  LocationStatusBox,
  SOS_OPTIONS,
  sosTypeLabel,
} from './ReportStatusBadge';
import { useGeolocation } from './useGeolocation';

function Emergency112Notice() {
  return (
    <Alert variant="critical" role="note">
      <PhoneCall aria-hidden="true" />
      <AlertDescription className="font-semibold">
        In immediate danger, call{' '}
        <a href="tel:112" className="underline underline-offset-4">
          112
        </a>{' '}
        - this app is not a replacement for emergency services
      </AlertDescription>
    </Alert>
  );
}

export function SosReportPage() {
  const geo = useGeolocation({ autoRequest: true, timeoutMs: 10000 });
  const submitMutation = useSubmitSosReport();

  const [selectedType, setSelectedType] = useState<SosType | null>(null);
  const [note, setNote] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitted, setSubmitted] = useState<Report | null>(null);
  const sendButtonRef = useRef<HTMLButtonElement | null>(null);

  async function handleConfirmedSend() {
    if (!selectedType || !geo.coords || submitMutation.isPending) return;
    try {
      const report = await submitMutation.mutateAsync({
        sos_type: selectedType,
        lat: geo.coords.lat,
        lng: geo.coords.lng,
        note,
      });
      setConfirmOpen(false);
      setNote('');
      setSubmitted(report);
    } catch {
      setConfirmOpen(false);
    }
  }

  function handleReset() {
    setSubmitted(null);
    setSelectedType(null);
    setNote('');
    submitMutation.reset();
  }

  const submitError = submitMutation.error
    ? formatReportError(submitMutation.error, 'SOS')
    : null;
  const readyToSend = Boolean(selectedType && geo.coords);

  return (
    <section className="mx-auto max-w-2xl space-y-5 p-4 pb-12">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-3xl font-semibold">Send SOS</h1>
          <div className="flex items-center gap-3 text-sm">
            <Link
              className="inline-flex min-h-11 items-center underline underline-offset-4"
              to="/report/crowd"
            >
              Report crowd photo
            </Link>
            <Link
              className="inline-flex min-h-11 items-center underline underline-offset-4"
              to="/my-reports"
            >
              My reports
            </Link>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Alert on-site police responders immediately with the emergency type
          and your GPS location.
        </p>
      </header>

      <Emergency112Notice />

      {submitted ? (
        <div role="status" className="cv-panel space-y-4 p-5 sm:p-6">
          <div className="flex items-center gap-2 text-lg font-semibold">
            <CheckCircle2
              className="size-5.5 shrink-0 text-safe"
              aria-hidden="true"
            />
            <span>SOS report sent · Reference #{submitted.id}</span>
          </div>
          <p className="text-sm font-medium">
            Type: <strong>{sosTypeLabel(submitted.sos_type)}</strong> ·{' '}
            {submitted.zone_name ?? 'Outside monitored zones'}
          </p>
          <div className="cv-inset space-y-1 p-3.5 text-sm">
            <p className="font-semibold text-foreground">What happens next</p>
            <p className="text-muted-foreground">
              Police responders received your location in the live triage queue
              and will verify or dispatch help. Watch My reports for live review
              updates, and move to a safe open space if possible.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild className="min-h-11">
              <Link to="/my-reports">View My reports</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={handleReset}
            >
              Send another SOS
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <fieldset className="cv-panel space-y-3 p-4 sm:p-5">
            <legend className="px-1 text-base font-semibold text-foreground">
              Emergency type
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {SOS_OPTIONS.map(({ value, label, hint, Icon }) => {
                const selected = selectedType === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedType(value)}
                    className={`flex min-h-16 items-start gap-3 rounded-2xl border p-3.5 text-left transition ${
                      selected
                        ? 'border-critical bg-critical-bg/60 text-foreground ring-2 ring-critical/35'
                        : 'border-border bg-card text-foreground hover:bg-muted/70'
                    }`}
                  >
                    <Icon
                      className={`mt-0.5 size-5.5 shrink-0 ${
                        selected ? 'text-critical' : 'text-muted-foreground'
                      }`}
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="block text-base">{label}</strong>
                      <span
                        className={`block text-xs ${
                          selected
                            ? 'text-foreground/85'
                            : 'text-muted-foreground'
                        }`}
                      >
                        {hint}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <LocationStatusBox
            heading="Current location"
            geo={geo}
            reasonText="GPS coordinates help dispatch responders directly to where help is needed."
          />

          <div className="cv-panel space-y-2 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-foreground">
                Optional details
              </h2>
              <span className="text-xs tabular-nums text-muted-foreground">
                {note.length} / 1000
              </span>
            </div>
            <Label htmlFor="sos-note" className="text-xs text-muted-foreground">
              Landmark, number of people affected, or clothing/details
            </Label>
            <Textarea
              id="sos-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="Landmark, number of people affected, or clothing/details"
            />
          </div>

          {submitError && (
            <Alert variant="critical" role="alert">
              <AlertCircle aria-hidden="true" />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          )}

          {!readyToSend && (
            <div
              role="status"
              aria-live="polite"
              className="cv-inset space-y-2 p-3.5 text-sm"
            >
              <p className="font-semibold text-foreground">
                Complete before sending SOS:
              </p>
              <ul className="space-y-1.5">
                <li className="flex items-center gap-2">
                  {selectedType ? (
                    <CheckCircle2
                      className="size-4 shrink-0 text-safe"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertCircle
                      className="size-4 shrink-0 text-warning"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={
                      selectedType
                        ? 'text-muted-foreground line-through'
                        : 'font-medium text-foreground'
                    }
                  >
                    Select an emergency type
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  {geo.coords ? (
                    <CheckCircle2
                      className="size-4 shrink-0 text-safe"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertCircle
                      className="size-4 shrink-0 text-warning"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={
                      geo.coords
                        ? 'text-muted-foreground line-through'
                        : 'font-medium text-foreground'
                    }
                  >
                    Capture GPS location
                  </span>
                </li>
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button
              ref={sendButtonRef}
              type="button"
              variant="emergency"
              size="lg"
              className="w-full sm:w-auto"
              disabled={!readyToSend || submitMutation.isPending}
              onClick={() => {
                submitMutation.reset();
                setConfirmOpen(true);
              }}
            >
              <Siren className="size-4" aria-hidden="true" />
              Send SOS
            </Button>
          </div>
        </div>
      )}

      <Dialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!open && !submitMutation.isPending) setConfirmOpen(false);
        }}
      >
        <DialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const target = sendButtonRef.current;
            (target?.isConnected
              ? target
              : document.getElementById('main')
            )?.focus();
          }}
        >
          <DialogTitle>Confirm SOS request</DialogTitle>
          <DialogDescription>
            Send a{' '}
            <strong>{selectedType ? sosTypeLabel(selectedType) : 'SOS'}</strong>{' '}
            alert to venue safety responders
            {geo.coords ? ` (accuracy ±${geo.coords.accuracy} m)` : ''}?
          </DialogDescription>
          {note.trim() && (
            <p className="cv-inset p-2.5 text-sm">Note: {note.trim()}</p>
          )}
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={submitMutation.isPending}
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="emergency"
              className="min-h-11"
              pending={submitMutation.isPending}
              pendingText="Sending SOS..."
              onClick={() => void handleConfirmedSend()}
            >
              Confirm &amp; send SOS
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
