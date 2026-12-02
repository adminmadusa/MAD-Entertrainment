import { describe, expect, it } from 'vitest';

import { apiClient } from './client';

describe('customer HTTP defaults', () => {
  it('retains the effective URL, timeout, JSON headers, cookies, and XSRF settings', async () => {
    await apiClient.get('/bookings', {
      adapter: async (config) => {
        expect(config).toMatchObject({
          baseURL: '/api',
          timeout: 30_000,
          withCredentials: true,
          withXSRFToken: true,
          xsrfCookieName: 'XSRF-TOKEN',
          xsrfHeaderName: 'X-XSRF-TOKEN',
        });
        expect(config.headers.get('Accept')).toBe('application/json');
        expect(config.headers.get('Content-Type')).toBe('application/json');
        return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
      },
    });
  });
});
