import { useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { cn } from '@/lib/cn';

interface QrCodeCanvasProps {
  value: string;
  /** Accessible description of what the code is for. */
  label: string;
  className?: string;
}

// Rendered at a fixed, high resolution and scaled down by CSS, so the code
// stays crisp on a projector as well as a laptop screen.
const RENDER_SIZE = 720;

/** Draws `value` as a QR code. Redraws whenever the value changes — the payload itself rotates, not just the picture. */
export function QrCodeCanvas({ value, label, className }: QrCodeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    QRCode.toCanvas(canvas, value, {
      width: RENDER_SIZE,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0b2a4a', light: '#ffffff' },
    })
      .then(() => {
        // toCanvas pins an inline pixel width/height; drop it so the CSS
        // classes keep the code fluid (otherwise it overflows a phone screen).
        canvas.style.removeProperty('width');
        canvas.style.removeProperty('height');
      })
      .catch(() => {
      // A payload this short always fits; nothing useful to show if drawing somehow fails.
    });
  }, [value]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={label}
      className={cn('aspect-square h-auto w-full rounded-[--radius-field] bg-white', className)}
    />
  );
}
