"use client";

import { useEffect, useRef } from "react";

/**
 * Desktop-only glow that eases after the cursor + spark bursts on click.
 * Everything is pointer-events:none and respects reduced-motion.
 */
export default function CursorFX() {
  const glowRef = useRef<HTMLDivElement>(null);
  const sparksRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const glow = glowRef.current;
    const sparkLayer = sparksRef.current;
    if (!glow || !sparkLayer || !fine) return;

    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 3;
    let x = targetX;
    let y = targetY;
    let raf = 0;
    let visible = false;

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        visible = true;
        glow.style.opacity = "1";
      }
    };

    const colors = ["#d9ff3f", "#ff5c9a", "#7c5cff", "#5ce1ff", "#ffffff"];

    const onDown = (e: PointerEvent) => {
      if (reduced) return;
      const count = 9;
      for (let i = 0; i < count; i++) {
        const spark = document.createElement("span");
        spark.className = "click-spark";
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.6;
        const dist = 26 + Math.random() * 46;
        spark.style.left = `${e.clientX}px`;
        spark.style.top = `${e.clientY}px`;
        spark.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
        spark.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
        spark.style.background = colors[i % colors.length];
        spark.style.animationDelay = `${Math.random() * 40}ms`;
        spark.addEventListener("animationend", () => spark.remove(), {
          once: true,
        });
        sparkLayer.appendChild(spark);
        window.setTimeout(() => spark.remove(), 900);
      }
    };

    const tick = () => {
      x += (targetX - x) * 0.12;
      y += (targetY - y) * 0.12;
      glow.style.transform = `translate3d(${x - 260}px, ${y - 260}px, 0)`;
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    raf = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      <div ref={glowRef} className="cursor-glow" aria-hidden="true" />
      <div ref={sparksRef} className="spark-layer" aria-hidden="true" />
    </>
  );
}
