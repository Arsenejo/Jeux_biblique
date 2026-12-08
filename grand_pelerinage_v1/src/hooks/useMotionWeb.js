import { useEffect, useState } from "react";
import { motionAllowed } from "../services/progression.js";

/**
 * Moteur d'animations légères inspiré de motion-web (Des sites qui bougent) :
 * - Parallaxe douce réactive au pointeur (souris / tactile) via variables CSS (--mx, --my)
 * - Révélations progressives au scroll via IntersectionObserver ([data-motion-reveal])
 * - Compteurs animés avec easing cubique (respecte prefers-reduced-motion)
 */

export function usePointerParallax(containerRef, enabled = true) {
  useEffect(() => {
    if (!enabled || !motionAllowed()) return;
    const el = containerRef?.current;
    if (!el || typeof window === "undefined") return;

    let rafId = null;
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;

    const tick = () => {
      curX += (targetX - curX) * 0.08;
      curY += (targetY - curY) * 0.08;
      el.style.setProperty("--mx", curX.toFixed(4));
      el.style.setProperty("--my", curY.toFixed(4));
      if (Math.abs(targetX - curX) > 0.001 || Math.abs(targetY - curY) > 0.001) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    };

    const onPointerMove = (e) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      targetY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      schedule();
    };

    const onPointerLeave = () => {
      targetX = 0;
      targetY = 0;
      schedule();
    };

    el.addEventListener("pointermove", onPointerMove, { passive: true });
    el.addEventListener("pointerleave", onPointerLeave, { passive: true });
    return () => {
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerleave", onPointerLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [containerRef, enabled]);
}

export function useScrollReveal(containerRef) {
  useEffect(() => {
    const root = containerRef?.current;
    if (!root || typeof window === "undefined") return;
    const items = Array.from(root.querySelectorAll("[data-motion-reveal]"));
    if (items.length === 0) return;

    if (!motionAllowed() || typeof IntersectionObserver === "undefined") {
      items.forEach((node) => node.classList.add("is-revealed"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -24px 0px" }
    );

    items.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [containerRef]);
}

export function useAnimatedCounter(targetValue, durationMs = 900) {
  const target = Math.max(0, Number(targetValue) || 0);
  const [display, setDisplay] = useState(() => (motionAllowed() ? 0 : target));

  useEffect(() => {
    if (!motionAllowed() || typeof window === "undefined") {
      setDisplay(target);
      return;
    }
    let rafId = null;
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };
    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [target, durationMs]);

  return display;
}
