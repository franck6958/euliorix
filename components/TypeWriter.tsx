"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Texte qui s'écrit lettre par lettre, suivi du curseur orange.
 * L'écriture démarre quand le texte entre à l'écran. Une copie invisible du texte
 * complet réserve la place (pas de saut de mise en page) et le texte reste lisible
 * par les lecteurs d'écran et les moteurs de recherche.
 */
export function TypeWriter({ text, speed = 55, delay = 250 }: { text: string; speed?: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [count, setCount] = useState(0);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setCount(text.length);
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    const start = () => {
      setTyping(true);
      let i = 0;
      const step = () => {
        i += 1;
        setCount(i);
        if (i < text.length) timer = setTimeout(step, speed + Math.random() * speed * 0.6);
        else setTyping(false);
      };
      timer = setTimeout(step, delay);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          io.disconnect();
          start();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clearTimeout(timer);
    };
  }, [text, speed, delay]);

  return (
    <span ref={ref} className="typewriter">
      <span className="sr-only">{text}</span>
      <span className="typewriter-ghost" aria-hidden>
        {text}
        <span className="cursor" />
      </span>
      <span className="typewriter-live" aria-hidden>
        {text.slice(0, count)}
        <span className={`cursor${typing ? " is-typing" : ""}`} />
      </span>
    </span>
  );
}
