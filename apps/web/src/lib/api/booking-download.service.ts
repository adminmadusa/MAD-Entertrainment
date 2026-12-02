import { BOOKING_DOWNLOAD_ROUTES, getBookingDownloadPath } from '@mad/shared';

import { apiClient } from './client';
import { getGuestSessionHeaders } from './public.service';

export async function getBookingDownloadUrl(bookingId: string, sessionToken?: string): Promise<string> {
  const { data } = await apiClient[BOOKING_DOWNLOAD_ROUTES.token.method]<{ data: { downloadToken: string } }>(
    getBookingDownloadPath('token', bookingId),
    {},
    { headers: getGuestSessionHeaders(sessionToken) }
  );
  const token = data?.data?.downloadToken;
  if (!token) {
    throw new Error('Failed to generate download token');
  }

  return `${apiClient.defaults.baseURL || ''}${getBookingDownloadPath('pdf', bookingId)}?token=${encodeURIComponent(token)}`;
}
