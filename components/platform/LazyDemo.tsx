"use client";
// La démonstration (lourde, en bas de page) n'est téléchargée que lorsqu'on s'en approche.
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const ClientSpace = dynamic(() => import("./ClientSpace").then((m) => m.ClientSpace), { ssr: false });

export function LazyDemo() {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!box.current || near) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setNear(true); }, { rootMargin: "300px" });
    io.observe(box.current);
    return () => io.disconnect();
  }, [near]);
  return (
    <div ref={box} className="es-scene es-scene-demo p-3 sm:p-6">
      {near && <><div aria-hidden className="es-decor"><i /><i /><i /></div><div className="relative"><ClientSpace /></div></>}
    </div>
  );
}
