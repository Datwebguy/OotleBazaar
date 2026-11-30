"use client";
import { useEffect, useRef } from "react";
import { Database, FileText, FlaskConical, Languages, Accessibility, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const ICON: Record<string, typeof Database> = {
  "data-services": Database,
  "document-services": FileText,
  "software-testing": FlaskConical,
  translation: Languages,
  "web-audits": Accessibility,
};

const PALETTES = [
  ["#22d3ee", "#1e3a8a", "#0b1220"],
  ["#2dd4bf", "#0f766e", "#06141a"],
  ["#38bdf8", "#312e81", "#0a0f1f"],
  ["#67e8f9", "#155e75", "#071318"],
  ["#5eead4", "#1d4ed8", "#070d1c"],
];

function seed(str: string) {
  let h = 2166136261;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return Math.abs(h);
}

/** Deterministic abstract artwork for a listing (no stock images). */
export function ServiceArt({ id, category, className, iconSize = 40 }: { id: string; category: string; className?: string; iconSize?: number }) {
  const s = seed(id);
  const [a, b, c] = PALETTES[s % PALETTES.length];
  const x1 = 20 + (s % 60), y1 = 15 + ((s >> 3) % 60), x2 = 30 + ((s >> 6) % 60), y2 = 40 + ((s >> 9) % 50);
  const Icon = ICON[category] ?? Sparkles;
  return (
    <div className={cn("art grid place-items-center", className)}
      style={{ background: `radial-gradient(circle at ${x1}% ${y1}%, ${a}cc, transparent 45%), radial-gradient(circle at ${x2}% ${y2}%, ${b}, transparent 60%), ${c}` }}>
      <div aria-hidden className="absolute inset-0 opacity-40"
        style={{ backgroundImage: "radial-gradient(rgba(255,255,255,.55) 1px, transparent 1.4px)", backgroundSize: "7px 7px", maskImage: `radial-gradient(circle at ${x1}% ${y1}%, black, transparent 70%)` }} />
      <Icon className="relative z-[2] text-white/90 drop-shadow-[0_0_18px_rgba(34,211,238,0.8)]" style={{ width: iconSize, height: iconSize }} strokeWidth={1.5} />
    </div>
  );
}

/** Animated dithered pixel field: two figures (buyer and provider) exchanging a signal. */
export function DitherField({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext("2d")!;
    let raf = 0;
    const cell = 7;
    const resize = () => {
      const r = cv.getBoundingClientRect();
      cv.width = Math.floor(r.width / cell);
      cv.height = Math.floor(r.height / cell);
    };
    resize();
    window.addEventListener("resize", resize);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const figure = (x: number, y: number, cx: number, cy: number, w: number, h: number) => {
      const dx = (x - cx) / w, dy = (y - cy) / h;
      const head = Math.hypot(dx, (dy + 0.62) * 1.25) < 0.22;
      const body = dy > -0.38 && dy < 0.9 && Math.abs(dx) < 0.32 + Math.max(0, dy) * 0.12;
      return head || body;
    };
    const draw = (t: number) => {
      const W = cv.width, H = cv.height;
      const img = ctx.createImageData(W, H);
      const time = reduce ? 0 : t / 1000;
      const pulse = (Math.sin(time * 1.6) + 1) / 2;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4;
          const left = figure(x, y, W * 0.3, H * 0.52, W * 0.22, H * 0.42);
          const right = figure(x, y, W * 0.72, H * 0.5, W * 0.22, H * 0.42);
          const beamY = H * 0.46 + Math.sin(x / 6 + time * 3) * 2;
          const beam = x > W * 0.38 && x < W * 0.64 && Math.abs(y - beamY) < 1.2 && ((x + Math.floor(time * 30)) % 6 < 3);
          const noise = Math.random();
          let v = 0, r = 0, g = 0, b = 0;
          if (left) { v = 0.55 + noise * 0.45; r = 150; g = 235; b = 225; }
          else if (right) { v = 0.45 + noise * 0.5; r = 60; g = 140; b = 255; }
          else if (beam) { v = 0.6 + pulse * 0.4; r = 34; g = 211; b = 238; }
          else if (noise > 0.985) { v = 0.25; r = 120; g = 160; b = 220; }
          if (v && noise < v) { img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = Math.floor(200 * v); }
        }
      }
      ctx.putImageData(img, 0, 0);
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, []);
  return <canvas ref={ref} className={cn("h-full w-full [image-rendering:pixelated] blur-[0.4px]", className)} aria-hidden />;
}
