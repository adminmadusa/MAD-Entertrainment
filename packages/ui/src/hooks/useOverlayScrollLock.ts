'use client';

import { useEffect } from 'react';

let locks = 0;
let restoreScroll: (() => void) | undefined;

export function useOverlayScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;

    if (locks === 0) {
      const { body } = document;
      const { scrollX, scrollY } = window;
      const { position, top, left, width, overflow } = body.style;
      Object.assign(body.style, {
        position: 'fixed',
        top: `-${scrollY}px`,
        left: `-${scrollX}px`,
        width: '100%',
        overflow: 'hidden',
      });

      restoreScroll = () => {
        Object.assign(body.style, { position, top, left, width, overflow });
        if (scrollX || scrollY) window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' });
      };
    }
    locks += 1;

    return () => {
      locks -= 1;
      if (locks === 0) {
        restoreScroll?.();
        restoreScroll = undefined;
      }
    };
  }, [active]);
}
