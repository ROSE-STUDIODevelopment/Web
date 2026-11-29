import { useEffect, useRef } from 'react';

interface Petal {
  x: number;
  y: number;
  scale: number;
  speedY: number;
  speedX: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  rotation: number;
  rotSpeed: number;
  opacity: number;
  spriteIdx: number;
}

const PETAL_TINTS = [
  'rgba(220, 38, 38, 0.72)',
  'rgba(185, 28, 28, 0.65)',
  'rgba(239, 68, 68, 0.55)',
  'rgba(153, 27, 27, 0.70)',
];

const SPRITE_SIZE = 28;
const SPRITE_HALF = SPRITE_SIZE / 2;

function buildPetalSprites(): HTMLCanvasElement[] {
  return PETAL_TINTS.map((tint) => {
    const offscreen = document.createElement('canvas');
    offscreen.width = SPRITE_SIZE;
    offscreen.height = SPRITE_SIZE;
    const octx = offscreen.getContext('2d');
    if (octx) {
      octx.translate(SPRITE_HALF, SPRITE_HALF);
      octx.fillStyle = tint;
      const s = 11;
      octx.beginPath();
      octx.moveTo(0, -s * 0.6);
      octx.bezierCurveTo(s * 0.7, -s * 0.5, s * 0.8, s * 0.35, 0, s * 0.7);
      octx.bezierCurveTo(-s * 0.8, s * 0.35, -s * 0.7, -s * 0.5, 0, -s * 0.6);
      octx.closePath();
      octx.fill();
    }
    return offscreen;
  });
}

function createPetal(width: number, height: number, randomY: boolean): Petal {
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -24 - Math.random() * 60,
    scale: 0.65 + Math.random() * 0.65,
    speedY: 28 + Math.random() * 38, // px per second
    speedX: -10 + Math.random() * 20, // px per second
    swayAmp: 12 + Math.random() * 22,
    swayFreq: 0.7 + Math.random() * 1.1,
    phase: Math.random() * Math.PI * 2,
    rotation: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 1.1,
    opacity: 0.16 + Math.random() * 0.24,
    spriteIdx: Math.floor(Math.random() * PETAL_TINTS.length),
  };
}

export function PetalCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mediaQuery.matches) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const sprites = buildPetalSprites();
    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const petalCount = width < 768 ? 12 : 20;
    const petals: Petal[] = Array.from({ length: petalCount }, () => createPetal(width, height, true));

    let lastTime = performance.now();
    let elapsed = 0;

    const render = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!document.hidden && dt > 0) {
        elapsed += dt;
        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < petals.length; i += 1) {
          const p = petals[i];
          p.y += p.speedY * dt;
          p.x += p.speedX * dt + Math.sin(elapsed * p.swayFreq + p.phase) * p.swayAmp * dt;
          p.rotation += p.rotSpeed * dt;

          if (p.y > height + 30 || p.x < -40 || p.x > width + 40) {
            petals[i] = createPetal(width, height, false);
          }

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.globalAlpha = p.opacity;
          const drawDim = SPRITE_SIZE * p.scale;
          ctx.drawImage(sprites[p.spriteIdx], -drawDim / 2, -drawDim / 2, drawDim, drawDim);
          ctx.restore();
        }
      }
      animId = window.requestAnimationFrame(render);
    };

    const handleVisibilityChange = () => {
      lastTime = performance.now();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    animId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="rose-petal-canvas"
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-10"
    />
  );
}
