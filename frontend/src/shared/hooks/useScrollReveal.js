import { useEffect, useRef } from "react";

export default function useScrollReveal({
  threshold = 0.12,
  rootMargin = "0px 0px -8% 0px",
} = {}) {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;

    if (!container) return undefined;

    const reduceMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (reduceMotion || !("IntersectionObserver" in window)) {
      container.querySelectorAll("[data-reveal]").forEach((item) => {
        item.classList.add("is-revealed");
      });

      return undefined;
    }

    const observed = new Set();

    const observer = new IntersectionObserver(
      (entries, currentObserver) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;

          entry.target.classList.add("is-revealed");
          currentObserver.unobserve(entry.target);
          observed.delete(entry.target);
        });
      },
      { threshold, rootMargin }
    );

    const observeItems = () => {
      container
        .querySelectorAll("[data-reveal]:not(.is-revealed)")
        .forEach((item) => {
          if (observed.has(item)) return;

          observed.add(item);
          observer.observe(item);
        });
    };

    observeItems();

    const mutationObserver = new MutationObserver(observeItems);
    mutationObserver.observe(container, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      mutationObserver.disconnect();
    };
  }, [threshold, rootMargin]);

  return containerRef;
}
