export const PUBLIC_BOOKING_ROUTE_PREFIX = '/bookings';

export const BOOKING_DOWNLOAD_ROUTES = {
  token: { method: 'post', path: '/:bookingId/download-token' },
  pdf: { method: 'get', path: '/:bookingId/download' },
} as const;

export function getBookingDownloadPath(
  operation: keyof typeof BOOKING_DOWNLOAD_ROUTES,
  bookingId: string
): string {
  const { path } = BOOKING_DOWNLOAD_ROUTES[operation];
  return `${PUBLIC_BOOKING_ROUTE_PREFIX}${path.replace(':bookingId', encodeURIComponent(bookingId))}`;
}
