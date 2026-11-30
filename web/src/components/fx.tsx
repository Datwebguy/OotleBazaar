"use client";
import { motion, useInView, useMotionValue, useSpring, useTransform, animate } from "motion/react";
import { ReactNode, useEffect, useRef, useState, MouseEvent } from "react";
import { cn } from "@/lib/utils";

/** Fade + rise when scrolled into view. */
export function Reveal({ children, delay = 0, className, y = 18 }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}

/** Staggered children reveal. */
export function Stagger({ children, className, gap = 0.07 }: { children: ReactNode; className?: string; gap?: number }) {
  return (
    <motion.div className={className} initial="hidden" whileInView="show" viewport={{ once: true, margin: "-40px" }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: gap } } }}>
      {children}
    </motion.div>
  );
}
export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } } }}>
      {children}
    </motion.div>
  );
}

/** Soft animated aurora behind hero sections. */
export function Aurora({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div className="absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(34,211,238,0.28),transparent)] blur-3xl animate-aurora" />
      <div className="absolute top-10 -left-40 h-[420px] w-[620px] rounded-full bg-[radial-gradient(closest-side,rgba(45,212,191,0.22),transparent)] blur-3xl animate-aurora [animation-delay:-6s]" />
      <div className="absolute top-20 -right-40 h-[420px] w-[620px] rounded-full bg-[radial-gradient(closest-side,rgba(56,189,248,0.20),transparent)] blur-3xl animate-aurora [animation-delay:-12s]" />
      <div className="absolute inset-0 grid-bg" />
    </div>
  );
}

/** Card with a cursor-following spotlight and lift on hover. */
export function SpotlightCard({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: -400, y: -400 });
  const onMove = (e: MouseEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (r) setPos({ x: e.clientX - r.left, y: e.clientY - r.top });
  };
  return (
    <motion.div ref={ref} onMouseMove={onMove} onMouseLeave={() => setPos({ x: -400, y: -400 })} whileHover={{ y: -4 }} transition={{ type: "spring", stiffness: 300, damping: 24 }}
      className={cn("group relative overflow-hidden rounded-xl border border-border bg-card/70 backdrop-blur-sm transition-colors hover:border-primary/40", className)}>
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: `radial-gradient(360px circle at ${pos.x}px ${pos.y}px, rgba(34,211,238,0.12), transparent 60%)` }} />
      <div className="relative h-full">{children}</div>
    </motion.div>
  );
}

/** Animated number that counts up when visible. */
export function Counter({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const mv = useMotionValue(0);
  const spring = useSpring(mv, { stiffness: 80, damping: 20 });
  const rounded = useTransform(spring, (v) => Math.round(v).toLocaleString());
  useEffect(() => { if (inView) mv.set(value); }, [inView, value, mv]);
  return <motion.span ref={ref} className={className}>{rounded}</motion.span>;
}

/** Infinite horizontal marquee. */
export function Marquee({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]", className)}>
      <div className="flex w-max animate-marquee gap-3 hover:[animation-play-state:paused]">
        {children}
        {children}
      </div>
    </div>
  );
}

/** Typewriter-style line reveal for terminal mockups. */
export function TypeLines({ lines, className }: { lines: string[]; className?: string }) {
  const [n, setN] = useState(0);
  const ref = useRef<HTMLPreElement>(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => {
    if (!inView) return;
    const c = animate(0, lines.length, { duration: lines.length * 0.45, ease: "linear", onUpdate: (v) => setN(Math.floor(v)) });
    return () => c.stop();
  }, [inView, lines.length]);
  return (
    <pre ref={ref} className={cn("mono text-[12.5px] leading-6", className)}>
      {lines.slice(0, Math.max(n, 1)).map((l, i) => (
        <motion.div key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className={l.startsWith("→") ? "text-teal" : l.startsWith("$") ? "text-primary" : "text-muted-foreground"}>{l}</motion.div>
      ))}
      <span className="inline-block h-4 w-2 translate-y-0.5 bg-primary/80 animate-pulse" />
    </pre>
  );
}

export { motion };
