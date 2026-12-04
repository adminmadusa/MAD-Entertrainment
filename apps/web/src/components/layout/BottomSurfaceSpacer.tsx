'use client';

import { usePathname } from 'next/navigation';

import { shouldShowBottomNav } from './BottomNavigation';

export function BottomSurfaceSpacer() {
  const hasMobileNavigation = shouldShowBottomNav(usePathname());
  return (
    <div
      aria-hidden="true"
      className={
        hasMobileNavigation
          ? 'h-[max(var(--web-bottom-inset),calc(4rem+env(safe-area-inset-bottom)))] md:h-[var(--web-bottom-inset)]'
          : 'h-[var(--web-bottom-inset)]'
      }
    />
  );
}
