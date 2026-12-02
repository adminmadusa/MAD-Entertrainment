import { act, renderHook } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useEventBookingIntent } from './use-event-booking-intent';

const route = vi.hoisted(() => ({ params: new URLSearchParams(), router: { replace: vi.fn() } }));
vi.mock('next/navigation', () => ({
  useRouter: () => route.router,
  useSearchParams: () => route.params,
}));

describe('Event booking intent', () => {
  beforeEach(() => {
    route.params = new URLSearchParams();
    route.router.replace.mockClear();
  });

  it('consumes return-to-booking once and preserves other query parameters', () => {
    route.params = new URLSearchParams('modal=booking&ref=listing');
    const { result, rerender } = renderHook(() => useEventBookingIntent('event-a', true), {
      wrapper: ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>,
    });
    expect(result.current.isBookingOpen).toBe(true);
    expect(route.router.replace).toHaveBeenCalledExactlyOnceWith('/events/event-a?ref=listing', { scroll: false });

    act(() => result.current.onBookingOpenChange(false));
    route.params = new URLSearchParams('modal=booking&ref=listing');
    rerender();
    expect(result.current.isBookingOpen).toBe(false);
    expect(route.router.replace).toHaveBeenCalledTimes(1);
  });

  it('retains a click across rerenders and clears it on a different event', () => {
    const { result, rerender } = renderHook(
      (slug) => useEventBookingIntent(slug, true),
      { initialProps: 'event-a' },
    );
    act(() => result.current.onBookingOpenChange(true));
    rerender('event-a');
    expect(result.current.isBookingOpen).toBe(true);
    rerender('event-b');
    rerender('event-a');
    expect(result.current.isBookingOpen).toBe(false);
  });
});
