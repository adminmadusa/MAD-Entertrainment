import type { AdminEventGalleryResponse, AdminEventGallerySettingsPatchResponse, EventGalleryItem } from '@mad/types';
import type { AddGalleryItemsRequest, UpdateGallerySettingsInput } from '@mad/validations';

import { adminApiClient } from '../client';

export const adminGetGallery = async (
  eventId: string
): Promise<AdminEventGalleryResponse> => {
  const { data } = await adminApiClient.get<{ data: AdminEventGalleryResponse }>(
    `/admin/events/${eventId}/gallery`
  );
  return data.data;
};

export const adminAddGalleryItems = async (
  eventId: string,
  items: AddGalleryItemsRequest['items']
): Promise<EventGalleryItem[]> => {
  const { data } = await adminApiClient.post<{ data: EventGalleryItem[] }>(
    `/admin/events/${eventId}/gallery/items`,
    { items }
  );
  return data.data;
};

export async function adminUploadGalleryImage(file: File) {
  const formData = new FormData();
  formData.append('image', file);
  const sessionId = `session_${crypto.randomUUID().slice(0, 8)}`;
  const { data } = await adminApiClient.post<{ data: { url: string; publicId: string } }>(
    `/admin/uploads/image?folder=events&sessionId=${sessionId}`,
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 300000,
    }
  );
  return data?.data;
}

export const adminUpdateGallerySettings = async (
  eventId: string,
  payload: UpdateGallerySettingsInput
): Promise<AdminEventGallerySettingsPatchResponse> => {
  const { data } = await adminApiClient.patch<{ data: AdminEventGallerySettingsPatchResponse }>(
    `/admin/events/${eventId}/gallery/settings`,
    payload
  );
  return data.data;
};

export const adminDeleteGalleryItem = async (
  eventId: string,
  itemId: string
): Promise<{ success: true }> => {
  const { data } = await adminApiClient.delete<{ data: { success: true } }>(
    `/admin/events/${eventId}/gallery/items/${itemId}`
  );
  return data.data;
};

export const adminSetCoverGalleryItem = async (
  eventId: string,
  itemId: string
): Promise<{ success: true }> => {
  const { data } = await adminApiClient.patch<{ data: { success: true } }>(
    `/admin/events/${eventId}/gallery/items/${itemId}/cover`
  );
  return data.data;
};
