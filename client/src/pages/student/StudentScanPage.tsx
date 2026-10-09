import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, CheckCircle2, Loader2, RefreshCw, ScanLine } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ApiRequestError } from '@/lib/api';
import { liveAttendanceApi } from '@/lib/attendanceApi';
import type { ScanResult } from '@/types/attendance';

type ErrorTone = 'error' | 'warning' | 'info';

type Phase =
  | { kind: 'idle' }
  | { kind: 'starting' }
  | { kind: 'scanning' }
  | { kind: 'submitting' }
  | { kind: 'success'; result: ScanResult }
  | { kind: 'camera-error'; message: string }
  | { kind: 'scan-error'; title: string; message: string; tone: ErrorTone; canResubmit: boolean };

const SCAN_ERROR_TITLES: Record<string, { title: string; tone: ErrorTone }> = {
  INVALID_QR: { title: 'Invalid QR code', tone: 'error' },
  QR_EXPIRED: { title: 'QR code expired', tone: 'warning' },
  SESSION_CLOSED: { title: 'Session closed', tone: 'error' },
  SESSION_EXPIRED: { title: 'Session expired', tone: 'error' },
  ALREADY_MARKED: { title: 'Already marked', tone: 'info' },
  ACADEMIC_MAPPING_INCOMPLETE: { title: 'Academic information incomplete', tone: 'warning' },
  NOT_ELIGIBLE: { title: 'Not eligible for this class', tone: 'error' },
  CLASS_UNAVAILABLE: { title: 'Class unavailable', tone: 'error' },
};

function cameraErrorMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera permission is required to scan attendance QR.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No camera was found on this device. Use a phone or a device with a camera.';
    case 'NotReadableError':
    case 'AbortError':
      return 'The camera could not be started. It may be in use by another app — close it and try again.';
    default:
      return 'The camera could not be started. Please try again.';
  }
}

// Minimal typing for the browser's native QR detector (Chrome/Edge/Android, Safari 17+).
interface NativeBarcodeDetector {
  detect(source: CanvasImageSource): Promise<Array<{ rawValue: string }>>;
}
type BarcodeDetectorConstructor = {
  new (options: { formats: string[] }): NativeBarcodeDetector;
  getSupportedFormats?: () => Promise<string[]>;
};

const SCAN_INTERVAL_MS = 200;
// Frames are scaled down before decoding: faster, and large codes still read well.
const MAX_DECODE_WIDTH = 800;

async function createNativeDetector(): Promise<NativeBarcodeDetector | null> {
  const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
  if (!Detector) return null;
  try {
    const formats = (await Detector.getSupportedFormats?.()) ?? ['qr_code'];
    return formats.includes('qr_code') ? new Detector({ formats: ['qr_code'] }) : null;
  } catch {
    return null;
  }
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC', // the session date is stored as the institute's calendar date at UTC midnight
  });
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export default function StudentScanPage() {
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [hint, setHint] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | undefined>(undefined);
  const mountedRef = useRef(true);
  // The last token sent to the server: the same QR is never submitted twice
  // by the scanner (only by an explicit "Try again" after a network failure).
  const lastTokenRef = useRef<string | null>(null);
  const handlingRef = useRef(false);

  const stopCamera = useCallback(() => {
    window.clearTimeout(scanTimerRef.current);
    scanTimerRef.current = undefined;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  // Always release the camera when leaving the page.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopCamera();
    };
  }, [stopCamera]);

  const submit = useCallback(async (token: string) => {
    setPhase({ kind: 'submitting' });
    try {
      const result = await liveAttendanceApi.scan(token);
      if (mountedRef.current) setPhase({ kind: 'success', result });
    } catch (error) {
      if (!mountedRef.current) return;
      if (error instanceof ApiRequestError && error.isNetworkError) {
        setPhase({
          kind: 'scan-error',
          title: 'Network error',
          message: 'Could not reach the SmartAttend server. Your attendance has not been recorded yet.',
          tone: 'error',
          canResubmit: true,
        });
        return;
      }
      const known = error instanceof ApiRequestError ? SCAN_ERROR_TITLES[error.code] : undefined;
      setPhase({
        kind: 'scan-error',
        title: known?.title ?? 'Attendance not recorded',
        message:
          known && error instanceof ApiRequestError ? error.message : 'Something went wrong. Please try again.',
        tone: known?.tone ?? 'error',
        canResubmit: !known,
      });
    } finally {
      handlingRef.current = false;
    }
  }, []);

  const handleDecoded = useCallback(
    (text: string) => {
      if (handlingRef.current) return;
      if (text === lastTokenRef.current) {
        setHint('This code was already scanned. Wait for the next code on your teacher’s screen.');
        return;
      }
      handlingRef.current = true;
      lastTokenRef.current = text;
      setHint(null);
      stopCamera();
      void submit(text);
    },
    [stopCamera, submit],
  );

  const startScanner = async () => {
    setHint(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setPhase({
        kind: 'camera-error',
        message: window.isSecureContext
          ? 'This browser does not support camera access. Try a recent version of Chrome, Safari or Firefox.'
          : 'Camera access needs a secure (HTTPS) connection. Open SmartAttend over HTTPS to scan attendance.',
      });
      return;
    }

    setPhase({ kind: 'starting' });
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
    } catch (error) {
      if (mountedRef.current) setPhase({ kind: 'camera-error', message: cameraErrorMessage(error) });
      return;
    }

    if (!mountedRef.current || !videoRef.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    streamRef.current = stream;
    setPhase({ kind: 'scanning' });
    const video = videoRef.current;
    try {
      video.srcObject = stream;
      await video.play();
      // The browser's own detector when it has one, otherwise jsQR (loaded on
      // demand so it stays out of every other page's bundle). Every frame
      // the native detector misses is also given to jsQR.
      const [native, { default: jsQR }] = await Promise.all([createNativeDetector(), import('jsqr')]);
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { willReadFrequently: true });

      const scanFrame = async () => {
        if (streamRef.current !== stream) return; // stopped or replaced
        let text: string | null = null;
        if (video.readyState >= 2 && video.videoWidth > 0) {
          if (native) {
            try {
              text = (await native.detect(video))[0]?.rawValue ?? null;
            } catch {
              text = null;
            }
          }
          if (!text && context) {
            const scale = Math.min(1, MAX_DECODE_WIDTH / video.videoWidth);
            canvas.width = Math.round(video.videoWidth * scale);
            canvas.height = Math.round(video.videoHeight * scale);
            context.drawImage(video, 0, 0, canvas.width, canvas.height);
            const image = context.getImageData(0, 0, canvas.width, canvas.height);
            text = jsQR(image.data, image.width, image.height, { inversionAttempts: 'attemptBoth' })?.data ?? null;
          }
        }
        if (streamRef.current !== stream) return;
        if (text) handleDecoded(text);
        if (streamRef.current === stream) scanTimerRef.current = window.setTimeout(() => void scanFrame(), SCAN_INTERVAL_MS);
      };
      void scanFrame();
    } catch (error) {
      stopCamera();
      if (mountedRef.current) setPhase({ kind: 'camera-error', message: cameraErrorMessage(error) });
    }
  };

  const stopScanner = () => {
    stopCamera();
    setHint(null);
    setPhase({ kind: 'idle' });
  };

  const reset = () => {
    setHint(null);
    setPhase({ kind: 'idle' });
  };

  const cameraActive = phase.kind === 'starting' || phase.kind === 'scanning';

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Scan Attendance</h1>
        <p className="mt-1 text-sm text-muted">
          Scan the QR code shown on your teacher’s screen to mark yourself present.
        </p>
      </div>

      <section className="flex flex-col gap-5 rounded-[--radius-card] border border-line bg-surface p-5 sm:p-6">
        {/* The video element stays mounted so the camera can attach to it; it is only shown while scanning. */}
        <div className={cameraActive ? 'flex flex-col gap-4' : 'hidden'}>
          <div className="relative mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-[--radius-card] bg-navy">
            <video ref={videoRef} muted playsInline className="size-full object-cover" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-[14%]">
              <span className="absolute left-0 top-0 size-8 rounded-tl-lg border-l-4 border-t-4 border-gold" />
              <span className="absolute right-0 top-0 size-8 rounded-tr-lg border-r-4 border-t-4 border-gold" />
              <span className="absolute bottom-0 left-0 size-8 rounded-bl-lg border-b-4 border-l-4 border-gold" />
              <span className="absolute bottom-0 right-0 size-8 rounded-br-lg border-b-4 border-r-4 border-gold" />
            </div>
            {phase.kind === 'starting' && (
              <div className="absolute inset-0 flex items-center justify-center bg-navy/70 text-sm font-semibold text-white">
                <Loader2 aria-hidden="true" className="mr-2 size-4 animate-spin" />
                Starting camera…
              </div>
            )}
          </div>
          <p className="text-center text-sm text-muted" aria-live="polite">
            {hint ?? 'Point your camera at the QR code. It will be detected automatically.'}
          </p>
          <Button variant="secondary" onClick={stopScanner} fullWidth>
            <CameraOff aria-hidden="true" className="size-4" />
            Stop Scanner
          </Button>
        </div>

        {phase.kind === 'idle' && (
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-navy-50">
              <ScanLine aria-hidden="true" className="size-8 text-navy" />
            </span>
            <p className="max-w-xs text-sm text-muted">
              Your browser will ask for permission to use the camera. Nothing is recorded — the camera is only used
              to read the QR code.
            </p>
            <Button onClick={() => void startScanner()} fullWidth className="min-h-12 text-base">
              <Camera aria-hidden="true" className="size-5" />
              Start Scanner
            </Button>
          </div>
        )}

        {phase.kind === 'submitting' && (
          <div className="flex flex-col items-center gap-3 py-10 text-center" role="status">
            <Loader2 aria-hidden="true" className="size-8 animate-spin text-navy" />
            <p className="font-semibold text-ink">Verifying your attendance…</p>
            <p className="text-sm text-muted">Please keep this page open.</p>
          </div>
        )}

        {phase.kind === 'success' && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col items-center gap-2 text-center">
              <span className="flex size-16 items-center justify-center rounded-full bg-success-50">
                <CheckCircle2 aria-hidden="true" className="size-9 text-success" />
              </span>
              <h2 className="text-lg font-bold uppercase tracking-wide text-success">
                Attendance Marked Successfully
              </h2>
            </div>
            <dl className="divide-y divide-line rounded-[--radius-field] border border-line">
              {[
                ['Student', `${phase.result.student.name} (${phase.result.student.prn})`],
                ['Subject', `${phase.result.subject.name} (${phase.result.subject.code})`],
                ['Date', formatDate(phase.result.sessionDate)],
                ['Time', formatTime(phase.result.record.markedAt)],
              ].map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-4 px-4 py-2.5">
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className="text-right text-sm font-medium text-ink">{value}</dd>
                </div>
              ))}
              <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                <dt className="text-sm text-muted">Status</dt>
                <dd>
                  <span className="rounded-full bg-success-50 px-2.5 py-1 text-xs font-semibold text-success">
                    PRESENT
                  </span>
                </dd>
              </div>
            </dl>
            <Button variant="secondary" onClick={reset} fullWidth>
              Done
            </Button>
          </div>
        )}

        {phase.kind === 'camera-error' && (
          <div className="flex flex-col gap-4">
            <Alert tone="error" title="Camera unavailable">
              {phase.message}
            </Alert>
            <Button onClick={() => void startScanner()} fullWidth>
              <RefreshCw aria-hidden="true" className="size-4" />
              Try Again
            </Button>
          </div>
        )}

        {phase.kind === 'scan-error' && (
          <div className="flex flex-col gap-4">
            <Alert tone={phase.tone} title={phase.title}>
              {phase.message}
            </Alert>
            <div className="flex flex-col gap-2 sm:flex-row">
              {phase.canResubmit && lastTokenRef.current && (
                <Button
                  onClick={() => {
                    if (lastTokenRef.current && !handlingRef.current) {
                      handlingRef.current = true;
                      void submit(lastTokenRef.current);
                    }
                  }}
                  fullWidth
                >
                  <RefreshCw aria-hidden="true" className="size-4" />
                  Try Again
                </Button>
              )}
              <Button
                variant={phase.canResubmit ? 'secondary' : 'primary'}
                onClick={() => void startScanner()}
                fullWidth
              >
                <Camera aria-hidden="true" className="size-4" />
                Scan Again
              </Button>
            </div>
          </div>
        )}
      </section>

      <p className="text-center text-xs text-muted">
        Camera access requires HTTPS (or localhost during development). Codes change every few seconds, so scan
        the one currently on screen.
      </p>
    </div>
  );
}
