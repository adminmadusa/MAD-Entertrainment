import { beforeEach, describe, expect, it, vi } from 'vitest';

import { STORAGE_KEYS } from '@mad/shared';

import { getBookingDownloadUrl } from './booking-download.service';
import { apiClient } from './client';

describe('getBookingDownloadUrl', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('exchanges the guest bearer for a URL on the canonical PDF route', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: { data: { downloadToken: 'one-time' } } });

    await expect(getBookingDownloadUrl('MAD-2026-ABCDE', 'guest-token')).resolves.toBe(
      '/api/bookings/MAD-2026-ABCDE/download?token=one-time'
    );
    expect(post).toHaveBeenCalledWith('/bookings/MAD-2026-ABCDE/download-token', {}, {
      headers: { Authorization: 'Bearer guest-token' },
    });
  });

  it('lets the API client attach the signed-in bearer in preference to the guest bearer', async () => {
    localStorage.setItem(STORAGE_KEYS.USER_TOKEN, 'customer-token');
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: { data: { downloadToken: 'one-time' } } });

    await getBookingDownloadUrl('MAD-2026-ABCDE', 'old-guest-token');
    expect(post).toHaveBeenCalledWith('/bookings/MAD-2026-ABCDE/download-token', {}, { headers: {} });
  });

  it('continues to encode path and query values independently', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: { data: { downloadToken: 'token &+' } } });

    await expect(getBookingDownloadUrl('booking/id')).resolves.toBe(
      '/api/bookings/booking%2Fid/download?token=token%20%26%2B'
    );
    expect(post).toHaveBeenCalledWith('/bookings/booking%2Fid/download-token', {}, { headers: {} });
  });

  it('does not provide a download URL when authorization fails or the token is missing', async () => {
    const error = new Error('Forbidden');
    vi.spyOn(apiClient, 'post')
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce({ data: { data: {} } });

    await expect(getBookingDownloadUrl('MAD-2026-ABCDE')).rejects.toBe(error);
    await expect(getBookingDownloadUrl('MAD-2026-ABCDE')).rejects.toThrow('Failed to generate download token');
  });
});
