"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * Mesure la largeur réelle d'un conteneur via ResizeObserver (avec repli resize fenêtre).
 * Permet aux graphiques SVG et courbes horaires de s'adapter dynamiquement
 * au redimensionnement du menu latéral, au mode réduit et à toutes les résolutions.
 */
export function useElementWidth<T extends HTMLElement = HTMLDivElement>(): [
  RefObject<T | null>,
  number,
] {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let rafId: number | null = null;
    const measure = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        const next = Math.round(el.clientWidth || el.getBoundingClientRect().width);
        if (next > 0) {
          setWidth((prev) => (prev === next ? prev : next));
        }
      });
    };

    measure();

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        ro.disconnect();
      };
    }

    window.addEventListener("resize", measure);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", measure);
    };
  }, []);

  return [ref, width];
}
