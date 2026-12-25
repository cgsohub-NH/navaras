import { useEffect, useRef } from 'react';

interface IndianFlagBackdropProps {
  /** 'site' for full immersive Indian Flag environment; 'admin' for subtle executive backdrop. */
  variant?: 'site' | 'admin';
  /** Respect admin appearance toggle for flowing wave motion. */
  animate?: boolean;
  /** Respect admin animation intensity preference. */
  intensity?: 'subtle' | 'balanced' | 'vivid';
}

/**
 * Full-screen realistic flowing Indian National Flag background rendered on HTML5 Canvas.
 * Renders mathematically exact horizontal bands of Saffron (#FF9933), luminous White (#FFFFFF),
 * and India Green (#138808), with a sharp, symmetrical 24-spoke Navy Blue (#000080) Ashoka
 * Chakra centered in the white band.
 *
 * Adds layered traveling silk waves, wave-derivative sunlit sheen and crease shadows, subtle
 * khadi weave texture, and gentle scroll-linked phase response for depth.
 * Honors prefers-reduced-motion and pauses automatically when the browser tab is hidden.
 */
export function IndianFlagBackdrop({
  variant = 'site',
  animate = true,
  intensity = 'balanced',
}: IndianFlagBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isAdmin = variant === 'admin';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const shouldAnimate = animate && !prefersReduced;

    const ampFactor = isAdmin
      ? 0.5
      : intensity === 'subtle'
      ? 0.68
      : intensity === 'vivid'
      ? 1.25
      : 1.0;
    const speedFactor = isAdmin
      ? 0.58
      : intensity === 'subtle'
      ? 0.72
      : intensity === 'vivid'
      ? 1.15
      : 0.92;

    const off = document.createElement('canvas');
    const octx = off.getContext('2d');
    if (!octx) return;

    let viewW = 0;
    let viewH = 0;
    let bleedY = 0;
    let clothW = 0;
    let clothH = 0;
    let scrollPhase = 0;

    const buildFlagBuffer = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      viewW = Math.max(320, window.innerWidth);
      viewH = Math.max(320, window.innerHeight);

      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      bleedY = Math.round(Math.max(52, viewH * 0.085));
      clothW = viewW;
      clothH = viewH + bleedY * 2;

      const scale = Math.min(dpr, 1.5);
      off.width = Math.round(clothW * scale);
      off.height = Math.round(clothH * scale);
      octx.setTransform(scale, 0, 0, scale, 0, 0);

      const bandH = viewH / 3;

      // Top band: Deep Saffron (#FF9933) with natural silk tonal depth
      const saffronGrad = octx.createLinearGradient(0, 0, clothW, bleedY + bandH);
      saffronGrad.addColorStop(0, '#F58518');
      saffronGrad.addColorStop(0.45, '#FF9933');
      saffronGrad.addColorStop(0.8, '#FFA64D');
      saffronGrad.addColorStop(1, '#F98E24');
      octx.fillStyle = saffronGrad;
      octx.fillRect(0, 0, clothW, bleedY + bandH + 1);

      // Middle band: Luminous White (#FFFFFF)
      const whiteGrad = octx.createLinearGradient(0, bleedY + bandH, clothW, bleedY + bandH * 2);
      whiteGrad.addColorStop(0, '#F9FAFC');
      whiteGrad.addColorStop(0.5, '#FFFFFF');
      whiteGrad.addColorStop(1, '#F4F8F5');
      octx.fillStyle = whiteGrad;
      octx.fillRect(0, bleedY + bandH, clothW, bandH + 1);

      // Bottom band: India Green (#138808) with rich depth
      const greenGrad = octx.createLinearGradient(0, bleedY + bandH * 2, clothW, clothH);
      greenGrad.addColorStop(0, '#16960B');
      greenGrad.addColorStop(0.48, '#138808');
      greenGrad.addColorStop(1, '#0C6604');
      octx.fillStyle = greenGrad;
      octx.fillRect(0, bleedY + bandH * 2, clothW, clothH - (bleedY + bandH * 2) + 2);

      // Subtle silk/khadi cross-weave threads
      octx.fillStyle = 'rgba(255,255,255,0.048)';
      for (let y = 0; y < clothH; y += 5) {
        octx.fillRect(0, y, clothW, 1);
      }
      octx.fillStyle = 'rgba(8,11,22,0.024)';
      for (let x = 0; x < clothW; x += 7) {
        octx.fillRect(x, 0, 1, clothH);
      }

      // Subtle soft golden bloom behind the center white band for visual poise
      const halo = octx.createRadialGradient(
        clothW / 2,
        bleedY + viewH / 2,
        10,
        clothW / 2,
        bleedY + viewH / 2,
        Math.max(clothW * 0.34, 240)
      );
      halo.addColorStop(0, 'rgba(255,255,255,0.55)');
      halo.addColorStop(1, 'rgba(255,255,255,0)');
      octx.fillStyle = halo;
      octx.fillRect(0, bleedY + bandH, clothW, bandH);

      // Centered Navy Blue (#000080) Ashoka Chakra — razor-sharp 24 tapered spokes + rim beads
      const cx = clothW / 2;
      const cy = bleedY + viewH / 2;
      const outerR = Math.max(58, Math.min(bandH * 0.44, viewW * 0.2));
      const innerR = outerR * 0.87;
      const hubR = outerR * 0.155;

      octx.save();
      octx.translate(cx, cy);
      octx.strokeStyle = '#000080';
      octx.fillStyle = '#000080';

      // Crisp outer rim
      octx.beginPath();
      octx.arc(0, 0, outerR, 0, Math.PI * 2);
      octx.lineWidth = Math.max(5.5, outerR * 0.115);
      octx.stroke();

      // Delicate inner ring hairline
      octx.save();
      octx.globalAlpha = 0.38;
      octx.beginPath();
      octx.arc(0, 0, innerR * 0.96, 0, Math.PI * 2);
      octx.lineWidth = Math.max(1, outerR * 0.015);
      octx.stroke();
      octx.restore();

      // Central hub
      octx.beginPath();
      octx.arc(0, 0, hubR, 0, Math.PI * 2);
      octx.fill();

      // 24 symmetrical tapered spokes + 24 rim beads
      for (let i = 0; i < 24; i++) {
        const angle = (i * Math.PI * 2) / 24;
        octx.save();
        octx.rotate(angle);
        octx.beginPath();
        octx.moveTo(-hubR * 0.22, -hubR * 0.86);
        octx.lineTo(-hubR * 0.35, -innerR * 0.56);
        octx.lineTo(0, -innerR * 0.99);
        octx.lineTo(hubR * 0.35, -innerR * 0.56);
        octx.lineTo(hubR * 0.22, -hubR * 0.86);
        octx.closePath();
        octx.fill();
        octx.restore();

        const beadAngle = angle + Math.PI / 24;
        const bx = Math.cos(beadAngle) * (innerR * 0.975);
        const by = Math.sin(beadAngle) * (innerR * 0.975);
        octx.beginPath();
        octx.arc(bx, by, Math.max(1.9, outerR * 0.042), 0, Math.PI * 2);
        octx.fill();
      }
      octx.restore();
    };

    const drawFrame = (t: number) => {
      const sliceW = viewW > 1200 ? 4 : 3;
      const maxWave = Math.min(36, viewH * 0.044) * ampFactor;
      const offScaleX = off.width / clothW;
      const offH = off.height;
      const phaseOffset = shouldAnimate ? scrollPhase * 0.00055 : 0;

      // Edge-safe base fills
      ctx.fillStyle = '#FF9933';
      ctx.fillRect(0, 0, viewW, viewH * 0.5);
      ctx.fillStyle = '#138808';
      ctx.fillRect(0, viewH * 0.5, viewW, viewH * 0.5);

      for (let x = 0; x < viewW; x += sliceW) {
        const u = x / viewW;
        const breeze = 0.5 + 0.5 * Math.sin(u * Math.PI);

        const w1 = shouldAnimate
          ? Math.sin(u * 6.28318 * 1.15 - (t * 0.92 * speedFactor + phaseOffset))
          : Math.sin(u * 6.28318 * 1.15 - 0.85);
        const w2 = shouldAnimate
          ? Math.sin(u * 6.28318 * 2.32 - (t * 1.44 * speedFactor + phaseOffset * 1.3) + 1.15)
          : Math.sin(u * 6.28318 * 2.32 + 0.35);
        const w3 = shouldAnimate
          ? Math.sin(u * 6.28318 * 0.65 - t * 0.52 * speedFactor + 2.4)
          : 0;

        const dy = (w1 * 0.62 + w2 * 0.22 + w3 * 0.16) * maxWave * breeze;

        const d1 = shouldAnimate
          ? Math.cos(u * 6.28318 * 1.15 - (t * 0.92 * speedFactor + phaseOffset))
          : Math.cos(u * 6.28318 * 1.15 - 0.85);
        const d2 = shouldAnimate
          ? Math.cos(u * 6.28318 * 2.32 - (t * 1.44 * speedFactor + phaseOffset * 1.3) + 1.15)
          : Math.cos(u * 6.28318 * 2.32 + 0.35);
        const slope = (d1 * 0.72 + d2 * 0.28) * ampFactor;

        ctx.drawImage(
          off,
          x * offScaleX,
          0,
          (sliceW + 0.5) * offScaleX,
          offH,
          x,
          -bleedY + dy,
          sliceW + 0.6,
          clothH
        );

        // Directional silk sheen on crests & soft fold shadows in troughs
        if (slope > 0.04) {
          ctx.fillStyle = `rgba(255,255,255,${Math.min(0.28, slope * 0.23)})`;
          ctx.fillRect(x, 0, sliceW + 0.6, viewH);
        } else if (slope < -0.04) {
          ctx.fillStyle = `rgba(8,11,22,${Math.min(0.24, Math.abs(slope) * 0.19)})`;
          ctx.fillRect(x, 0, sliceW + 0.6, viewH);
        }
      }

      // Sweeping diagonal sunlight sheen across the flowing cloth
      if (shouldAnimate) {
        const sweep = ((t * 0.042 * speedFactor) % 1.9) - 0.45;
        const gx = sweep * viewW;
        const sunGrad = ctx.createLinearGradient(gx - viewW * 0.28, 0, gx + viewW * 0.28, viewH);
        sunGrad.addColorStop(0, 'rgba(255,255,255,0)');
        sunGrad.addColorStop(0.5, isAdmin ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.105)');
        sunGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, viewW, viewH);
      }
    };

    buildFlagBuffer();

    let rafId = 0;
    let running = shouldAnimate;
    const startTime = performance.now();

    const tick = (now: number) => {
      if (!running) return;
      drawFrame((now - startTime) / 1000);
      rafId = requestAnimationFrame(tick);
    };

    if (!shouldAnimate) {
      drawFrame(0);
    } else {
      rafId = requestAnimationFrame(tick);
    }

    const onResize = () => {
      buildFlagBuffer();
      if (!running) drawFrame(0);
    };

    const onScroll = () => {
      scrollPhase = window.scrollY || 0;
    };

    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        if (rafId) cancelAnimationFrame(rafId);
      } else if (shouldAnimate) {
        running = true;
        rafId = requestAnimationFrame(tick);
      }
    };

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [variant, animate, intensity, isAdmin]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none bg-[#080B16]"
    >
      <canvas ref={canvasRef} className="w-full h-full block" />

      {/* Measured contrast veil keeps navigation, text, and glass cards ultra-readable */}
      {isAdmin ? (
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(8,11,22,0.85) 0%, rgba(8,11,22,0.76) 50%, rgba(8,11,22,0.88) 100%)',
          }}
        />
      ) : (
        <>
          <div
            className="absolute inset-0 dark:hidden"
            style={{
              background:
                'linear-gradient(180deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.02) 50%, rgba(255,255,255,0.14) 100%)',
            }}
          />
          <div
            className="absolute inset-0 hidden dark:block"
            style={{
              background:
                'linear-gradient(180deg, rgba(8,11,22,0.42) 0%, rgba(8,11,22,0.28) 50%, rgba(8,11,22,0.46) 100%)',
            }}
          />
        </>
      )}
    </div>
  );
}
