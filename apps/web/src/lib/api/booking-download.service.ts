import { apiClient } from './client';
import { getGuestSessionHeaders } from './public.service';

export async function getBookingDownloadUrl(bookingId: string, sessionToken?: string): Promise<string> {
  const bookingPath = `/bookings/${encodeURIComponent(bookingId)}`;
  const { data } = await apiClient.post<{ data: { downloadToken: string } }>(
    `${bookingPath}/download-token`,
    {},
    { headers: getGuestSessionHeaders(sessionToken) }
  );
  const token = data?.data?.downloadToken;
  if (!token) {
    throw new Error('Failed to generate download token');
  }

  return `${apiClient.defaults.baseURL || ''}${bookingPath}/download?token=${encodeURIComponent(token)}`;
}
