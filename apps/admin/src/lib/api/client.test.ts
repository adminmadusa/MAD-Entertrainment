import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { STORAGE_KEYS } from '@mad/shared';

import { adminApiClient } from './client';

function unauthorized(config: InternalAxiosRequestConfig) {
  return new AxiosError('Unauthorized', AxiosError.ERR_BAD_REQUEST, config, undefined, {
    data: {}, status: 401, statusText: 'Unauthorized', headers: {}, config,
  });
}

describe('admin HTTP defaults and session', () => {
  beforeEach(() => {
    localStorage.setItem(STORAGE_KEYS.ADMIN_TOKEN, 'admin-fixture');
    localStorage.setItem(STORAGE_KEYS.ADMIN_DATA, '{}');
    localStorage.setItem(STORAGE_KEYS.USER_TOKEN, 'customer-fixture');
  });

  afterEach(() => {
    localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('retains the effective URL, timeout, JSON headers, and admin bearer', async () => {
    await adminApiClient.get('/admin/auth/me', {
      adapter: async (config) => {
        expect(config).toMatchObject({ baseURL: '/api', timeout: 30_000 });
        expect(config.headers.get('Accept')).toBe('application/json');
        expect(config.headers.get('Content-Type')).toBe('application/json');
        expect(config.headers.get('Authorization')).toBe('Bearer admin-fixture');
        expect(config.withCredentials).toBeUndefined();
        expect(config.withXSRFToken).toBeUndefined();
        return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
      },
    });
  });

  it('clears only the admin session after an API 401', async () => {
    window.history.replaceState(null, '', '/login');
    await expect(adminApiClient.get('/admin/auth/me', {
      adapter: async (config) => { throw unauthorized(config); },
    })).rejects.toMatchObject({ response: { status: 401 } });

    expect(localStorage.getItem(STORAGE_KEYS.ADMIN_TOKEN)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.ADMIN_DATA)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.USER_TOKEN)).toBe('customer-fixture');
  });

  it('keeps admin credentials off external requests and retains the session after an external 401', async () => {
    await expect(adminApiClient.get('https://example.test/external', {
      adapter: async (config) => {
        expect(config.headers.get('Authorization')).toBeUndefined();
        throw unauthorized(config);
      },
    })).rejects.toMatchObject({ response: { status: 401 } });

    expect(localStorage.getItem(STORAGE_KEYS.ADMIN_TOKEN)).toBe('admin-fixture');
  });
});
