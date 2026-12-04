import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { shouldShowBottomNav } from './BottomNavigation';
import { BottomSurfaceSpacer } from './BottomSurfaceSpacer';

const route = vi.hoisted(() => ({ pathname: '/' }));
vi.mock('next/navigation', () => ({ usePathname: () => route.pathname }));

describe('Bottom navigation on the homepage', () => {
  it('renders the same spacer for the internal and public home path', () => {
    route.pathname = '/index';
    const preRendered = renderToString(<BottomSurfaceSpacer />);
    route.pathname = '/';
    expect(preRendered).toContain('safe-area-inset-bottom');
    expect(renderToString(<BottomSurfaceSpacer />)).toBe(preRendered);
  });

  it('reserves measured surface clearance on checkout without a navigation fallback', () => {
    route.pathname = '/checkout/booking-123';
    const spacer = renderToString(<BottomSurfaceSpacer />);
    expect(spacer).toContain('var(--web-bottom-inset)');
    expect(spacer).not.toContain('safe-area-inset-bottom');
  });

  it.each(['/events/gig', '/checkout/booking-123', '/login'])('hides bottom navigation on %s', (pathname) => {
    expect(shouldShowBottomNav(pathname)).toBe(false);
  });
});
