import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { BottomNavigationSpacer, shouldShowBottomNav } from './BottomNavigation';

const route = vi.hoisted(() => ({ pathname: '/' }));
vi.mock('next/navigation', () => ({ usePathname: () => route.pathname }));

describe('Bottom navigation on the homepage', () => {
  it('renders the same spacer for the internal and public home path', () => {
    route.pathname = '/index';
    const preRendered = renderToString(<BottomNavigationSpacer />);
    route.pathname = '/';
    expect(preRendered).toContain('safe-area-inset-bottom');
    expect(renderToString(<BottomNavigationSpacer />)).toBe(preRendered);
  });

  it.each(['/events/gig', '/checkout/booking-123', '/login'])('hides bottom navigation on %s', (pathname) => {
    expect(shouldShowBottomNav(pathname)).toBe(false);
  });
});
