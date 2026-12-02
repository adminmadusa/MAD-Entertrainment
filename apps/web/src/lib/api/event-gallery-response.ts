import type { PublicEventGalleryResponse } from '@mad/types';

export type PublicEventGalleryData = Pick<PublicEventGalleryResponse, 'items'> & {
  settings: PublicEventGalleryResponse['settings'] | null;
};

export function normalizeEventGallery(payload?: Partial<PublicEventGalleryResponse> | null): PublicEventGalleryData {
  return {
    settings: payload?.settings ?? null,
    items: payload?.items ?? payload?.gallery ?? [],
  };
}
