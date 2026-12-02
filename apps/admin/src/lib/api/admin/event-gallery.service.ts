import type { AdminEventGalleryResponse, EventGalleryItem, EventGallerySettings, MediaType } from '@mad/types';

import { adminApiClient } from '../client';

export interface GalleryItemPayload {
  mediaType?: MediaType;
  url: string;
  publicId: string;
  assetProvider?: string;
  thumbnail?: string;
}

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
  items: GalleryItemPayload[]
): Promise<EventGalleryItem[]> => {
  const { data } = await adminApiClient.post<{ data: EventGalleryItem[] }>(
    `/admin/events/${eventId}/gallery/items`,
    { items }
  );
  return data.data;
};

export const adminUpdateGallerySettings = async (
  eventId: string,
  payload: { published?: boolean }
): Promise<EventGallerySettings> => {
  const { data } = await adminApiClient.patch<{ data: EventGallerySettings }>(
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
