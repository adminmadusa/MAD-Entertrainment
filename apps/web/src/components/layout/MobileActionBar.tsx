'use client';

import type { ReactNode } from 'react';

import { useFixedSurfaceInset } from '@/components/layout/use-fixed-surface-inset';

export function MobileActionBar({ children, inSheet = false, hideAt = 'lg', aboveNavigation = false }: { children: ReactNode; inSheet?: boolean; hideAt?: 'md' | 'lg'; aboveNavigation?: boolean }) {
  const ref = useFixedSurfaceInset('action', !inSheet);
  const breakpoint = hideAt === 'md' ? 'md:hidden' : 'lg:hidden';

  const position = aboveNavigation ? 'bottom-[var(--web-navigation-height,4rem)]' : 'bottom-0';

  return (
    <div
      ref={ref}
      className={`border-t border-border bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ${breakpoint} ${
        inSheet ? 'shrink-0' : `fixed inset-x-0 z-popover shadow-lg ${position}`
      }`}
    >
      <div className="container-mad flex flex-wrap items-center justify-between gap-3 px-0">
        {children}
      </div>
    </div>
  );
}
