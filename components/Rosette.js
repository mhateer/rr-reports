'use client';
import { useEffect, useRef } from 'react';

// Guilloche engraving, the line work used on stamp paper and banknotes.
// Each band: [inner radius, inner wave, outer radius, outer wave, petals, twist, strands, colour]
const G = '#0B7A57', V = '#4B4FC4', R = '#C2376B', O = '#C07F00', D = '#0B4A38';
export const DESIGNS = [
  { name: 'Rosette', bands: [[.10, .02, .40, .06, 8, 12, 20, R], [.40, .05, .72, .07, 12, 18, 22, G], [.74, .03, .97, .03, 24, 36, 14, V]] },
  { name: 'Star', bands: [[.05, .02, .52, .16, 6, 9, 22, V], [.46, .12, .82, .10, 6, 18, 22, O], [.84, .02, .97, .03, 36, 24, 12, D]] },
  { name: 'Flower', bands: [[.08, .03, .34, .08, 5, 10, 18, O], [.22, .10, .78, .17, 10, 15, 26, R], [.78, .06, .95, .05, 20, 40, 14, G]] },
  { name: 'Seal', bands: [[.18, .01, .46, .02, 16, 32, 16, G], [.50, .02, .66, .02, 32, 24, 14, D], [.62, .09, .90, .08, 16, 8, 26, V]] },
];
const N = 560;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

function radius(b, a, k) {
  const wave = Math.sin(b[4] * a);
  const lo = b[0] + b[1] * wave; const hi = b[2] + b[3] * wave;
  return (lo + hi) / 2 + ((hi - lo) / 2) * Math.cos(b[5] * a + k);
}
function build(from, to, t) {
  return from.bands.map((A, i) => {
    const B = to.bands[i];
    const strands = Math.round(A[6] + (B[6] - A[6]) * t);
    const path = new Path2D();
    for (let s = 0; s < strands; s++) {
      const k = (s / strands) * Math.PI * 2;
      for (let j = 0; j <= N; j++) {
        const a = (j / N) * Math.PI * 2;
        const r = t === 0 ? radius(A, a, k) : t === 1 ? radius(B, a, k) : radius(A, a, k) * (1 - t) + radius(B, a, k) * t;
        if (j) path.lineTo(r * Math.cos(a), r * Math.sin(a)); else path.moveTo(r * Math.cos(a), r * Math.sin(a));
      }
    }
    const ca = rgb(A[7]); const cb = rgb(B[7]);
    return { path, color: `rgb(${ca.map((v, c) => Math.round(v + (cb[c] - v) * t)).join(',')})` };
  });
}

export default function Rosette({ design, still = false }) {
  const ref = useRef(null);
  const go = useRef(() => {});
  useEffect(() => {
    const canvas = ref.current; const ctx = canvas.getContext('2d');
    const calm = still || matchMedia('(prefers-reduced-motion: reduce)').matches;
    let from = DESIGNS[design]; let to = from; let t = 1; let shapes = build(from, to, 1);
    let spin = 0; let last = 0; let frame = 0; let size = 0;

    function draw() {
      const half = size / 2;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, size, size);
      shapes.forEach(({ path, color }, i) => {
        ctx.setTransform(half, 0, 0, half, half, half);
        ctx.rotate(spin * (i % 2 ? -1 : 1) * (1 - i * 0.2));
        ctx.lineWidth = Math.max(0.0021, 1.1 / half); ctx.strokeStyle = color; ctx.globalAlpha = 0.72;
        ctx.stroke(path);
      });
    }
    function tick(now) {
      frame = requestAnimationFrame(tick);
      if (now - last < 32) return; // about 30 frames a second is enough and saves battery
      const dt = Math.min(now - last, 100); last = now;
      spin += dt * 0.00004;
      if (t < 1) { t = Math.min(1, t + dt / 1600); shapes = build(from, to, t * t * (3 - 2 * t)); }
      draw();
    }
    go.current = (next) => {
      if (DESIGNS[next] === to) return;
      from = to; to = DESIGNS[next]; t = calm ? 1 : 0; shapes = build(from, to, t); draw();
    };
    const fit = new ResizeObserver(([e]) => {
      size = Math.min(1800, Math.round(e.contentRect.width * Math.min(2, devicePixelRatio || 1)));
      canvas.width = size; canvas.height = size; draw();
    });
    fit.observe(canvas);
    if (!calm) frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); fit.disconnect(); };
  }, [still]); // eslint-disable-line
  useEffect(() => { go.current(design); }, [design]);
  return <canvas ref={ref} className="rosette" aria-hidden="true" />;
}
