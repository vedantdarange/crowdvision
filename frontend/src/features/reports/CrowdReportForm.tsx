import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ChevronRight,
  ImagePlus,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { Report } from '@contract/types';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { formatDensity } from '@/lib/format';
import { formatReportError, useSubmitCrowdReport } from './api';
import { downscaleCrowdImage } from './imageDownscale';
import { LocationStatusBox } from './ReportStatusBadge';
import { useGeolocation } from './useGeolocation';

interface PreparedPhoto {
  fileName: string;
  blob: Blob;
  width: number;
  height: number;
  previewUrl: string;
}

const PRIVACY_NOTICE =
  'Your photo is not stored; the count, location and note are kept for up to 30 days.';

function OrientationCue({
  locationReady,
  photoReady,
  downscaling,
}: {
  locationReady: boolean;
  photoReady: boolean;
  downscaling: boolean;
}) {
  const reviewReady = locationReady && photoReady;
  const activeIndex = !locationReady ? 0 : !photoReady ? 1 : 2;
  const steps = [
    {
      label: 'Location',
      done: locationReady,
      status: locationReady ? 'Ready' : 'Needed',
    },
    {
      label: 'Photo',
      done: photoReady,
      status: downscaling ? 'Optimizing' : photoReady ? 'Ready' : 'Needed',
    },
    {
      label: 'Review',
      done: reviewReady,
      status: reviewReady ? 'Ready' : 'Pending',
    },
  ] as const;

  return (
    <nav aria-label="Crowd report steps">
      <ol className="cv-inset grid grid-cols-3 gap-2 p-2.5 text-xs sm:text-sm">
        {steps.map((step, index) => {
          const isCurrent = index === activeIndex;
          return (
            <li
              key={step.label}
              aria-current={isCurrent ? 'step' : undefined}
              data-complete={step.done ? 'true' : 'false'}
              className={`flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 ${
                step.done
                  ? 'border-safe/35 bg-safe-bg/70 text-foreground'
                  : isCurrent
                    ? 'border-primary/40 bg-card text-foreground'
                    : 'border-border/70 bg-card/60 text-muted-foreground'
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                {step.done ? (
                  <CheckCircle2
                    className="size-4 shrink-0 text-safe"
                    aria-hidden="true"
                  />
                ) : (
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-current text-[11px] font-semibold tabular-nums">
                    {index + 1}
                  </span>
                )}
                <span className="truncate font-semibold">{step.label}</span>
              </span>
              <span className="hidden items-center gap-1 text-[11px] font-medium opacity-85 sm:inline-flex">
                <span>{step.status}</span>
                {index < steps.length - 1 && (
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function CrowdReportPage() {
  const geo = useGeolocation({ autoRequest: true, timeoutMs: 10000 });
  const submitMutation = useSubmitCrowdReport();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activePreviewUrlRef = useRef<string | null>(null);

  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [downscaling, setDownscaling] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState<Report | null>(null);

  function clearPhotoReference() {
    if (activePreviewUrlRef.current) {
      URL.revokeObjectURL(activePreviewUrlRef.current);
      activePreviewUrlRef.current = null;
    }
    setPhoto(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  useEffect(() => {
    return () => {
      if (activePreviewUrlRef.current) {
        URL.revokeObjectURL(activePreviewUrlRef.current);
        activePreviewUrlRef.current = null;
      }
    };
  }, []);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setPhotoError(null);
    submitMutation.reset();

    if (!file) {
      clearPhotoReference();
      return;
    }

    setDownscaling(true);
    try {
      const result = await downscaleCrowdImage(file, {
        maxSide: 1280,
        quality: 0.8,
      });
      if (activePreviewUrlRef.current) {
        URL.revokeObjectURL(activePreviewUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(result.blob);
      activePreviewUrlRef.current = nextUrl;
      setPhoto({
        fileName: file.name || 'crowd-photo.jpg',
        blob: result.blob,
        width: result.width,
        height: result.height,
        previewUrl: nextUrl,
      });
    } catch (error) {
      clearPhotoReference();
      setPhotoError(
        error instanceof Error
          ? error.message
          : 'Could not prepare the selected photo.',
      );
    } finally {
      setDownscaling(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!geo.coords || !photo || downscaling || submitMutation.isPending) {
      return;
    }

    try {
      const report = await submitMutation.mutateAsync({
        image: photo.blob,
        lat: geo.coords.lat,
        lng: geo.coords.lng,
        note,
      });
      // Drop image blob & preview object URL immediately once upload finishes.
      clearPhotoReference();
      setNote('');
      setPhotoError(null);
      setSubmitted(report);
    } catch {
      // Error UI reads submitMutation.error directly.
    }
  }

  function handleResetForAnother() {
    setSubmitted(null);
    submitMutation.reset();
    clearPhotoReference();
    setPhotoError(null);
    setNote('');
  }

  const submitError = submitMutation.error
    ? formatReportError(submitMutation.error, 'CROWD')
    : null;
  const locationReady = Boolean(geo.coords);
  const photoReady = Boolean(photo) && !downscaling;
  const photoSizeKb = photo
    ? Math.max(1, Math.round(photo.blob.size / 1024))
    : 0;

  return (
    <section className="mx-auto max-w-2xl space-y-5 p-4 pb-12">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-3xl font-semibold">Report a crowd</h1>
          <div className="flex items-center gap-3 text-sm">
            <Link
              className="inline-flex min-h-11 items-center underline underline-offset-4"
              to="/report/sos"
            >
              Send SOS instead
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
          Take or select a crowd photo to share an automated headcount hint with
          safety teams.
        </p>
      </header>

      {submitted ? (
        <div role="status" className="cv-panel space-y-4 p-5 sm:p-6">
          <div className="flex items-center gap-2 text-lg font-semibold">
            <CheckCircle2
              className="size-5.5 shrink-0 text-safe"
              aria-hidden="true"
            />
            <span>Crowd report submitted (#{submitted.id})</span>
          </div>
          <p className="text-base font-medium">
            {submitted.zone_name && submitted.density_hint !== null
              ? `${submitted.count ?? 0} people counted, about ${formatDensity(submitted.density_hint)} per m² in ${submitted.zone_name}`
              : `${submitted.count ?? 0} people counted — outside a monitored zone`}
          </p>
          <Alert variant="info">
            <ShieldCheck aria-hidden="true" />
            <AlertDescription>{PRIVACY_NOTICE}</AlertDescription>
          </Alert>
          <div className="flex flex-wrap gap-3">
            <Button asChild className="min-h-11">
              <Link to="/my-reports">View My reports</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={handleResetForAnother}
            >
              Submit another crowd photo
            </Button>
          </div>
        </div>
      ) : (
        <>
          <OrientationCue
            locationReady={locationReady}
            photoReady={photoReady}
            downscaling={downscaling}
          />

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <LocationStatusBox
              heading="Current location"
              geo={geo}
              reasonText="Location matches your photo to the right venue zone so responders see accurate density hints."
            />

            <div className="cv-panel space-y-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label
                  htmlFor="crowd-photo-input"
                  className="text-base font-semibold"
                >
                  Crowd photo (camera or gallery)
                </Label>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <ImagePlus className="size-3.5" aria-hidden="true" />
                  JPEG or PNG · max 1280 px
                </span>
              </div>

              <div className="cv-inset space-y-2 border-dashed p-3.5 transition-colors hover:border-ring/60">
                <input
                  ref={fileInputRef}
                  id="crowd-photo-input"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => void handleFileChange(e)}
                  className="block min-h-11 w-full cursor-pointer rounded-lg text-sm text-foreground file:mr-3 file:min-h-10 file:cursor-pointer file:rounded-full file:border file:border-border file:bg-card file:px-4 file:py-1.5 file:text-xs file:font-semibold file:text-foreground hover:file:bg-muted"
                />
                <p className="text-xs text-muted-foreground">
                  Photos are compressed on your device to JPEG (longest side up
                  to 1280 px) before upload.
                </p>
              </div>

              <Alert variant="info">
                <ShieldCheck aria-hidden="true" />
                <AlertDescription>{PRIVACY_NOTICE}</AlertDescription>
              </Alert>

              {downscaling && (
                <div role="status" className="cv-inset space-y-2 p-3">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <Loader2
                      className="size-4 shrink-0 animate-spin text-primary"
                      aria-hidden="true"
                    />
                    <span>Optimizing photo on device...</span>
                  </div>
                  <Progress aria-label="Optimizing photo on device" />
                </div>
              )}

              {photoError && (
                <Alert variant="critical" role="alert">
                  <AlertCircle aria-hidden="true" />
                  <div className="flex-1 space-y-2">
                    <AlertTitle>Could not prepare photo</AlertTitle>
                    <AlertDescription>
                      {photoError} Try taking another photo or selecting a JPEG
                      or PNG image.
                    </AlertDescription>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <RotateCcw className="size-3.5" aria-hidden="true" />
                      Try another photo
                    </Button>
                  </div>
                </Alert>
              )}

              {photo && (
                <div className="cv-inset space-y-3 p-3.5">
                  <img
                    src={photo.previewUrl}
                    alt="Selected crowd photo preview"
                    className="max-h-72 w-full rounded-xl bg-card object-contain"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5">
                      <p className="font-semibold text-foreground">
                        {photo.fileName}
                      </p>
                      <p className="tabular-nums text-muted-foreground">
                        {photo.width} × {photo.height} px · {photoSizeKb} KB
                        JPEG
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <RotateCcw className="size-3.5" aria-hidden="true" />
                        Retake photo
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={clearPhotoReference}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                        Remove photo
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="cv-panel space-y-2 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="crowd-note" className="text-base font-semibold">
                  Optional note
                </Label>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {note.length} / 1000
                </span>
              </div>
              <Textarea
                id="crowd-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={1000}
                rows={3}
                placeholder="E.g. queue slowing near east gate steps"
              />
            </div>

            <div className="cv-panel space-y-3 p-4 sm:p-5">
              <h2 className="text-base font-semibold text-foreground">
                Review &amp; submit
              </h2>
              <dl className="cv-inset grid gap-2 p-3 text-xs sm:text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <dt className="font-medium text-muted-foreground">
                    Location
                  </dt>
                  <dd className="font-medium text-foreground">
                    {geo.coords
                      ? `Ready (±${geo.coords.accuracy} m)`
                      : 'Capture GPS location first'}
                  </dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <dt className="font-medium text-muted-foreground">Photo</dt>
                  <dd className="font-medium text-foreground">
                    {photo
                      ? `${photo.fileName} · ${photo.width} × ${photo.height} px (${photoSizeKb} KB)`
                      : downscaling
                        ? 'Optimizing photo on device...'
                        : 'Select a photo above'}
                  </dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <dt className="font-medium text-muted-foreground">Note</dt>
                  <dd className="font-medium text-foreground">
                    {note.trim()
                      ? `${note.trim().length} characters`
                      : 'None (optional)'}
                  </dd>
                </div>
              </dl>

              {submitMutation.isPending && (
                <div role="status" className="cv-inset space-y-2 p-3">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <Loader2
                      className="size-4 shrink-0 animate-spin text-primary"
                      aria-hidden="true"
                    />
                    <span>Uploading &amp; counting crowd...</span>
                  </div>
                  <Progress aria-label="Uploading and counting crowd" />
                </div>
              )}

              {submitError && (
                <Alert variant="critical" role="alert">
                  <AlertCircle aria-hidden="true" />
                  <AlertDescription>{submitError}</AlertDescription>
                </Alert>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="submit"
                  size="lg"
                  className="w-full sm:w-auto"
                  disabled={!geo.coords || !photo || downscaling}
                  pending={submitMutation.isPending}
                  pendingText="Uploading & counting crowd..."
                >
                  <Camera className="size-4" aria-hidden="true" />
                  Submit crowd report
                </Button>
                {(!geo.coords || !photo) && !downscaling && (
                  <p className="text-xs text-muted-foreground">
                    {!geo.coords && !photo
                      ? 'Capture GPS location and select a crowd photo to enable submission.'
                      : !geo.coords
                        ? 'Capture your GPS location first to enable submission.'
                        : 'Select a crowd photo to enable submission.'}
                  </p>
                )}
              </div>
            </div>
          </form>
        </>
      )}
    </section>
  );
}
