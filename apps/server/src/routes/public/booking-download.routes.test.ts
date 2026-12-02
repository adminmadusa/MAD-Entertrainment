import { describe, expect, it, vi } from 'vitest';

import { BOOKING_DOWNLOAD_ROUTES, getBookingDownloadPath } from '@mad/shared';

import { downloadBookingPDF, generateDownloadToken } from '../../controllers/public/booking.controller';
import { optionalAuth } from '../../middleware/auth.middleware';
import apiRouter from '../index';
import bookingRouter from './booking.routes';

vi.hoisted(() => {
  vi.stubEnv('MONGODB_URI', 'mongodb://127.0.0.1:27017/booking_download_route_test');
  vi.stubEnv('JWT_SECRET', 'user-fixture-secret-at-least-32-characters');
  vi.stubEnv('JWT_ADMIN_SECRET', 'admin-fixture-secret-at-least-32-characters');
  vi.stubEnv('JWT_SESSION_SECRET', 'session-fixture-secret-at-least-32-characters');
});

describe('mounted booking download contract', () => {
  it.each([
    ['token', 'post', '/bookings/MAD-2026-ABCDE/download-token', generateDownloadToken],
    ['pdf', 'get', '/bookings/MAD-2026-ABCDE/download', downloadBookingPDF],
  ] as const)('preserves the %s HTTP method, path, and handler chain', (operation, method, url, handler) => {
    const contract = BOOKING_DOWNLOAD_ROUTES[operation];
    const mount = apiRouter.stack.find((layer) => layer.handle === bookingRouter);
    const route = bookingRouter.stack.find((layer) => layer.route?.path === contract.path);

    expect(contract.method).toBe(method);
    expect(getBookingDownloadPath(operation, 'MAD-2026-ABCDE')).toBe(url);
    const match = mount?.regexp.exec(url);
    expect(match?.[0]).toBe('/bookings');
    expect(route?.regexp.test(url.slice('/bookings'.length))).toBe(true);
    expect(route?.route.methods).toEqual({ [method]: true });
    expect(route?.route.stack.map((layer) => layer.handle)).toEqual([
      optionalAuth,
      expect.any(Function),
      handler,
    ]);

    const next = vi.fn();
    route?.route.stack[1].handle({ params: { bookingId: 'invalid-reference' } }, {}, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
  });
});
