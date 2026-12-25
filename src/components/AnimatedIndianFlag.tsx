import { useEffect, useRef } from 'react';

interface AnimatedIndianFlagProps {
  /** Logical display width in CSS pixels; height automatically follows official 3:2 ratio. */
  width?: number;
  className?: string;
  showPole?: boolean;
  /** Respect admin animation intensity preference. */
  intensity?: 'subtle' | 'balanced' | 'vivid';
  /** If false, draws a dignified static 3:2 flag. */
  animate?: boolean;
}

/**
 * Respectful, mathematically proportioned (3:2) animated Indian National Flag.
 * Draws Saffron (#FF9933), White (#FFFFFF), and India Green (#138808) equal bands
 * with a centered 24-spoke Navy Blue (#000080) Ashoka Chakra rendered directly onto
 * an offscreen cloth buffer, then displaces vertical strips smoothly with realistic
 * sinusoidal depth lighting and shadows. Honors prefers-reduced-motion.
 */
export function AnimatedIndianFlag({
  width = 360,
  className = '',
  showPole = true,
  intensity = 'balanced',
  animate = true,
}: AnimatedIndianFlagProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const polePad = showPole ? 26 : 6;
    const wavePadY = 26;
    const flagW = width;
    const flagH = Math.round((flagW * 2) / 3); // Official 3:2 proportion
    const canvasW = flagW + polePad + 16;
    const canvasH = flagH + wavePadY * 2 + (showPole ? 26 : 0);

    canvas.width = Math.round(canvasW * dpr);
    canvas.height = Math.round(canvasH * dpr);
    canvas.style.width = `${canvasW}px`;
    canvas.style.height = `${canvasH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pre-render the flat, geometrically exact 3:2 flag cloth onto an offscreen canvas
    const off = document.createElement('canvas');
    off.width = flagW * 2;
    off.height = flagH * 2;
    const octx = off.getContext('2d');
    if (!octx) return;
    octx.scale(2, 2);

    const bandH = flagH / 3;
    // Top band: Saffron
    octx.fillStyle = '#FF9933';
    octx.fillRect(0, 0, flagW, bandH);
    // Middle band: White
    octx.fillStyle = '#FFFFFF';
    octx.fillRect(0, bandH, flagW, bandH);
    // Bottom band: India Green
    octx.fillStyle = '#138808';
    octx.fillRect(0, bandH * 2, flagW, bandH + 0.5);

    // Subtle hoist fabric hem stitching
    octx.fillStyle = 'rgba(0,0,0,0.08)';
    octx.fillRect(0, 0, 3, flagH);

    // Centered Navy Blue Ashoka Chakra — 24 symmetrical spokes (15 deg apart)
    const cx = flagW / 2;
    const cy = flagH / 2;
    const outerR = bandH * 0.42; // Dignified proportion (~84% of white band height)
    const innerR = outerR * 0.875;
    const hubR = outerR * 0.165;

    octx.save();
    octx.translate(cx, cy);
    octx.strokeStyle = '#000080';
    octx.fillStyle = '#000080';

    // Outer rim ring
    octx.beginPath();
    octx.arc(0, 0, outerR, 0, Math.PI * 2);
    octx.lineWidth = Math.max(2, outerR * 0.115);
    octx.stroke();

    // Inner hub circle
    octx.beginPath();
    octx.arc(0, 0, hubR, 0, Math.PI * 2);
    octx.fill();

    // 24 symmetrical tapered spokes + 24 rim beads
    for (let i = 0; i < 24; i++) {
      const angle = (i * Math.PI * 2) / 24;
      octx.save();
      octx.rotate(angle);
      octx.beginPath();
      octx.moveTo(-hubR * 0.24, -hubR * 0.8);
      octx.lineTo(-hubR * 0.36, -innerR * 0.52);
      octx.lineTo(0, -innerR * 0.99);
      octx.lineTo(hubR * 0.36, -innerR * 0.52);
      octx.lineTo(hubR * 0.24, -hubR * 0.8);
      octx.closePath();
      octx.fill();
      octx.restore();

      const beadAngle = angle + Math.PI / 24;
      const bx = Math.cos(beadAngle) * (innerR * 0.985);
      const by = Math.sin(beadAngle) * (innerR * 0.985);
      octx.beginPath();
      octx.arc(bx, by, Math.max(1, outerR * 0.048), 0, Math.PI * 2);
      octx.fill();
    }
    octx.restore();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const shouldAnimate = animate && !prefersReduced;
    const ampScale = intensity === 'subtle' ? 0.55 : intensity === 'vivid' ? 1.25 : 0.9;
    const speed = intensity === 'subtle' ? 1.45 : intensity === 'vivid' ? 2.45 : 1.9;

    const drawPole = () => {
      if (!showPole) return;
      const px = polePad - 6;
      const grad = ctx.createLinearGradient(px - 3, 0, px + 3, 0);
      grad.addColorStop(0, '#475569');
      grad.addColorStop(0.4, '#E2E8F0');
      grad.addColorStop(0.75, '#64748B');
      grad.addColorStop(1, '#334155');
      ctx.fillStyle = grad;
      ctx.fillRect(px - 2.5, wavePadY - 12, 5, flagH + 46);

      // Gold finial sphere at top of flagpole
      const fg = ctx.createRadialGradient(px - 1.5, wavePadY - 15, 1, px, wavePadY - 13, 6.5);
      fg.addColorStop(0, '#FEF08A');
      fg.addColorStop(0.55, '#EAB308');
      fg.addColorStop(1, '#854D0E');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(px, wavePadY - 13, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Subtle cord ties
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(px + 2, wavePadY + 4, 4, 2);
      ctx.fillRect(px + 2, wavePadY + flagH - 6, 4, 2);
    };

    const drawFrame = (timeSec: number) => {
      ctx.clearRect(0, 0, canvasW, canvasH);
      drawPole();

      const sliceW = 2;
      const startX = polePad;

      for (let x = 0; x < flagW; x += sliceW) {
        const progress = x / flagW; // 0 at pole, 1 at free edge
        const envelope = Math.pow(progress, 1.15);

        const primaryWave = shouldAnimate
          ? Math.sin(progress * 5.2 - timeSec * speed) * 11 * ampScale * envelope
          : 0;
        const secondaryWave = shouldAnimate
          ? Math.sin(progress * 10.4 - timeSec * speed * 1.45 + 0.8) * 2.6 * ampScale * envelope
          : 0;
        const yOffset = primaryWave + secondaryWave;

        // Lighting slope derived from wave derivative for realistic fabric folds
        const slope = shouldAnimate
          ? Math.cos(progress * 5.2 - timeSec * speed) * 0.14 * ampScale * envelope
          : 0;

        // Slight perspective scale along free edge
        const verticalScale = 1 - (shouldAnimate ? Math.abs(Math.sin(progress * 2.6 - timeSec * speed)) * 0.015 * envelope : 0);
        const destH = flagH * verticalScale;
        const destY = wavePadY + yOffset + (flagH - destH) / 2;

        ctx.drawImage(
          off,
          x * 2,
          0,
          sliceW * 2,
          flagH * 2,
          startX + x,
          destY,
          sliceW + 0.35,
          destH
        );

        // Soft fold lighting overlay
        if (slope > 0.005) {
          ctx.fillStyle = `rgba(255,255,255,${Math.min(0.24, slope * 1.35)})`;
          ctx.fillRect(startX + x, destY, sliceW + 0.35, destH);
        } else if (slope < -0.005) {
          ctx.fillStyle = `rgba(8,11,22,${Math.min(0.22, Math.abs(slope) * 1.3)})`;
          ctx.fillRect(startX + x, destY, sliceW + 0.35, destH);
        }
      }

      // Soft ambient drop glow behind the flag (without distorting the flag)
      ctx.save();
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = 'rgba(0,0,0,0)';
      ctx.restore();
    };

    let rafId = 0;
    const start = performance.now();

    if (!shouldAnimate) {
      drawFrame(0);
      return;
    }

    const tick = (now: number) => {
      drawFrame((now - start) / 1000);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [width, showPole, intensity, animate]);

  return (
    <div
      className={`inline-flex items-center justify-center select-none ${className}`}
      role="img"
      aria-label="Animated Indian National Flag in official 3:2 tricolor proportions with 24-spoke Ashoka Chakra"
    >
      <canvas ref={canvasRef} className="max-w-full h-auto block drop-shadow-[0_18px_35px_rgba(8,11,22,0.38)]" />
    </div>
  );
}
