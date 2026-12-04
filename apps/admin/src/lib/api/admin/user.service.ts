import type { UsersResponse, UserDetailResponse, UserToggleActiveResponse } from '@mad/types';

import { adminApiClient } from '@/lib/api/client';

export async function adminGetUsers(params: {
  page: number;
  limit: number;
  search?: string;
  type: 'registered' | 'guest';
  sortField?: string;
  sortOrder?: 'asc' | 'desc';
}): Promise<UsersResponse['data']> {
  const { page, limit, search, type, sortField, sortOrder } = params;
  let url = `/admin/users?page=${page}&limit=${limit}&type=${type}`;
  if (search?.trim()) {
    url += `&search=${encodeURIComponent(search.trim())}`;
  }
  if (sortField) {
    url += `&sortField=${sortField}`;
  }
  if (sortOrder) {
    url += `&sortOrder=${sortOrder}`;
  }

  const { data } = await adminApiClient.get<UsersResponse>(url);
  return data.data;
}

export async function adminGetRegisteredDetail(id: string): Promise<UserDetailResponse['data']> {
  const { data } = await adminApiClient.get<UserDetailResponse>(`/admin/users/${id}`);
  return data.data;
}

export async function adminGetGuestDetail(email: string): Promise<UserDetailResponse['data']> {
  const { data } = await adminApiClient.get<UserDetailResponse>(`/admin/users/guest/${encodeURIComponent(email)}`);
  return data.data;
}

export async function adminToggleUserActive(id: string): Promise<UserToggleActiveResponse['data']> {
  const { data } = await adminApiClient.patch<UserToggleActiveResponse>(`/admin/users/${id}/toggle-active`);
  return data.data;
}
