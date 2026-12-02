/**
 * Dev-only test harness for the monitor hooks.
 * Route: /police/monitor-dev (hidden in production builds).
 * Exercises useWebcam, useVideoFile, useFrameStreamer, DetectionOverlay, and MonitorHud
 * against the mock server's synthetic frame:result.
 */
import { useCallback, useState } from 'react';
import {
  Camera,
  Film,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Square,
  TriangleAlert,
} from 'lucide-react';
import { useConfig } from '@/features/zones/api';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useWebcam } from './useWebcam';
import { useVideoFile } from './useVideoFile';
import { useFrameStreamer } from './useFrameStreamer';
import { DetectionOverlay } from './DetectionOverlay';
import { MonitorHud } from './MonitorHud';

type Mode = 'webcam' | 'video' | null;

export function MonitorDev() {
  const [mode, setMode] = useState<Mode>(null);
  const [sourceId, setSourceId] = useState(1);
  const [streaming, setStreaming] = useState(false);
  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null);

  const { data: config } = useConfig();

  const webcam = useWebcam('user');
  const videoFile = useVideoFile();

  const attachVideoRef = useCallback(
    (node: HTMLVideoElement | null) => {
      if (mode === 'webcam') {
        webcam.videoRef.current = node;
      } else if (mode === 'video') {
        videoFile.videoRef.current = node;
      }
      setVideoEl(node);
    },
    [mode, webcam.videoRef, videoFile.videoRef],
  );

  const streamer = useFrameStreamer({
    video: videoEl,
    sourceId,
    enabled: streaming,
    isWebcam: mode === 'webcam',
    config,
    resetRequested: videoFile.loopRestarted,
    onResetConsumed: videoFile.clearLoopRestart,
  });

  const activeVideoRef =
    mode === 'webcam' ? webcam.videoRef : videoFile.videoRef;

  return (
    <section className="mx-auto max-w-4xl space-y-5 p-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold">Monitor Dev Harness</h1>
        <p className="text-sm text-muted-foreground">
          Dev-only page. Exercise camera and video hooks with the mock server.
        </p>
      </header>

      <div className="cv-panel space-y-4 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-28 space-y-1.5">
            <Label htmlFor="source-id">Source ID</Label>
            <Input
              id="source-id"
              type="number"
              min={1}
              value={sourceId}
              onChange={(e) => setSourceId(Math.max(1, Number(e.target.value)))}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={mode === 'webcam' ? 'default' : 'outline'}
              onClick={() => {
                setStreaming(false);
                videoFile.unload();
                setMode('webcam');
                webcam.start();
              }}
            >
              <Camera aria-hidden="true" />
              Webcam
            </Button>
            <Button
              type="button"
              variant={mode === 'video' ? 'default' : 'outline'}
              onClick={() => {
                setStreaming(false);
                webcam.stop();
                setMode('video');
              }}
            >
              <Film aria-hidden="true" />
              Video File
            </Button>
            {mode && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setStreaming(false);
                  streamer.stop();
                  webcam.stop();
                  videoFile.unload();
                  setMode(null);
                }}
              >
                <RotateCcw aria-hidden="true" />
                Reset
              </Button>
            )}
          </div>
        </div>

        {webcam.errorMessage && (
          <Alert variant="critical" role="alert">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{webcam.errorMessage}</AlertDescription>
          </Alert>
        )}
        {streamer.state === 'in-use' && (
          <Alert variant="warning" role="alert">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>
              This source is already being streamed elsewhere
            </AlertDescription>
          </Alert>
        )}

        {mode === 'video' && (
          <div className="cv-inset flex flex-wrap items-center gap-3 p-3">
            <Label htmlFor="video-file-input">Select video</Label>
            <input
              id="video-file-input"
              type="file"
              accept="video/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) videoFile.loadFile(file);
              }}
              className="text-sm file:mr-3 file:min-h-11 file:rounded-md file:border file:border-border file:bg-card file:px-3 file:py-2 file:text-sm file:font-medium"
            />
            {videoFile.loaded && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={videoFile.playing ? videoFile.pause : videoFile.play}
                >
                  {videoFile.playing ? (
                    <>
                      <Pause aria-hidden="true" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play aria-hidden="true" />
                      Play
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-pressed={videoFile.loop}
                  onClick={videoFile.toggleLoop}
                >
                  <Repeat aria-hidden="true" />
                  Loop: {videoFile.loop ? 'ON' : 'OFF'}
                </Button>
              </>
            )}
          </div>
        )}

        {mode && (
          <div
            key={mode}
            className="relative mx-auto w-full max-w-[640px] overflow-hidden rounded-xl border border-border bg-black"
          >
            <video
              ref={attachVideoRef}
              autoPlay
              playsInline
              muted
              className="aspect-video w-full object-contain"
            />
            <DetectionOverlay
              videoRef={activeVideoRef}
              lastResult={streamer.lastResult}
              resultTimestamp={streamer.lastResultAt}
            />
          </div>
        )}

        {mode && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => setStreaming(true)}
              disabled={streaming || streamer.state === 'in-use'}
            >
              <Play aria-hidden="true" />
              Start Streaming
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setStreaming(false);
                streamer.stop();
              }}
              disabled={!streaming}
            >
              <Square aria-hidden="true" />
              Stop Streaming
            </Button>
          </div>
        )}
      </div>

      <MonitorHud
        lastResult={streamer.lastResult}
        fps={streamer.fps}
        latencyMs={streamer.latencyMs}
        drops={streamer.drops}
      />

      <details className="cv-inset p-3 text-xs">
        <summary className="cursor-pointer font-medium">Debug state</summary>
        <pre className="mt-2 overflow-auto rounded bg-card p-2">
          {JSON.stringify(
            {
              mode,
              sourceId,
              streaming,
              streamerState: streamer.state,
              webcamActive: webcam.active,
              videoLoaded: videoFile.loaded,
              videoPlaying: videoFile.playing,
              loop: videoFile.loop,
              loopRestarted: videoFile.loopRestarted,
            },
            null,
            2,
          )}
        </pre>
      </details>
    </section>
  );
}
