"use client";
import { useEffect, useRef, type ReactNode } from "react";

type Tag = "div" | "section" | "li" | "figure" | "article";

/** Ajoute la classe is-in quand le bloc arrive à l'écran ; ses enfants [data-a] s'animent alors en cascade. */
export function Stage({
  children,
  className = "",
  as: T = "div",
  glow = false,
  style,
}: {
  children: ReactNode;
  className?: string;
  as?: Tag;
  glow?: boolean;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      el.classList.add("is-in");
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.classList.add("is-in");
          io.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  function onMove(e: React.PointerEvent<HTMLElement>) {
    const el = ref.current;
    if (!el || e.pointerType === "touch") return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  }

  return (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    <T ref={ref as any} className={`ab ${className}`} style={style} onPointerMove={glow ? onMove : undefined}>
      {glow && <span aria-hidden className="ab-glow pointer-events-none absolute inset-0 rounded-[inherit]" />}
      {children}
    </T>
  );
}

/** Titre dont les mots montent un à un. */
export function Words({ text, start = 0, step = 70 }: { text: string; start?: number; step?: number }) {
  const words = text.split(" ");
  return (
    <>
      <span className="sr-only">{text}</span>
      {words.map((w, k) => (
        <span key={k} aria-hidden>
          <span className="ab-word-wrap">
            <span className="ab-word" style={{ "--d": start + k * step } as React.CSSProperties}>
              {w}
            </span>
          </span>
          {k < words.length - 1 ? " " : ""}
        </span>
      ))}
    </>
  );
}

/** Trait de la frise qui se remplit au fil du défilement. */
export function TimelineFill() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const list = el?.parentElement;
    if (!el || !list) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = list.getBoundingClientRect();
      const anchor = window.innerHeight * 0.6;
      const p = Math.min(1, Math.max(0, (anchor - r.top) / r.height));
      el.style.setProperty("--p", p.toFixed(4));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <span ref={ref} aria-hidden className="ab-line pointer-events-none absolute -left-[2px] top-0 h-full w-[2px] rounded-full">
      <span className="ab-line-dot absolute -left-[5px] h-3 w-3 rounded-full bg-spark" />
    </span>
  );
}
