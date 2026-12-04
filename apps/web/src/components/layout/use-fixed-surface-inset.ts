'use client';

import { useEffect, useRef } from 'react';

type Surface = 'action' | 'consent' | 'navigation' | 'navigation-header' | 'checkout-header';

export function useFixedSurfaceInset<T extends HTMLElement = HTMLDivElement>(surface: Surface, active = true) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || !active) return;

    const property = `--web-${surface}-height`;
    const root = document.documentElement;
    const update = () => root.style.setProperty(property, `${element.offsetHeight}px`);
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update);
    update();
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      root.style.removeProperty(property);
    };
  }, [active, surface]);

  return ref;
}
