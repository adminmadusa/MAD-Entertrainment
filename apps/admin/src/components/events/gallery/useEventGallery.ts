import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { MAX_EVENT_GALLERY_ITEMS, MediaType } from '@mad/shared';
import type { AdminEventGalleryResponse, EventGalleryItem } from '@mad/types';
import type { AddGalleryItemsRequest } from '@mad/validations';

import {
  adminAddGalleryItems,
  adminDeleteGalleryItem,
  adminGetGallery,
  adminSetCoverGalleryItem,
  adminUpdateGallerySettings,
  adminUploadGalleryImage,
} from '@/lib/api/admin/event-gallery.service';
import { extractApiError } from '@/lib/api/client';

const emptyItems: EventGalleryItem[] = [];

export function useEventGallery(eventId: string, canPublish?: boolean) {
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<EventGalleryItem | null>(null);
  const galleryQueryKey = ['admin-gallery', eventId];
  const galleryQuery = useQuery({
    queryKey: galleryQueryKey,
    queryFn: () => adminGetGallery(eventId),
  });
  const items = galleryQuery.data?.items ?? emptyItems;
  const isPublished = galleryQuery.data?.settings.published ?? false;

  const refreshGallery = () => {
    setErrorMessage(null);
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: galleryQueryKey }),
      queryClient.invalidateQueries({ queryKey: ['admin-event', eventId] }),
    ]);
  };
  const showError = (error: unknown) => setErrorMessage(extractApiError(error).message);

  const { mutate: addItems, isPending: isAddingItems } = useMutation({
    mutationFn: (newItems: AddGalleryItemsRequest['items']) => adminAddGalleryItems(eventId, newItems),
    onSuccess: refreshGallery,
    onError: showError,
  });
  const { mutate: deleteItem, isPending: isDeleting } = useMutation({
    mutationFn: (itemId: string) => adminDeleteGalleryItem(eventId, itemId),
    onSuccess: () => {
      setItemToDelete(null);
      return refreshGallery();
    },
    onError: showError,
  });
  const { mutate: setCover, isPending: isSettingCover } = useMutation({
    mutationFn: (itemId: string) => adminSetCoverGalleryItem(eventId, itemId),
    onSuccess: refreshGallery,
    onError: showError,
  });
  const { mutate: updateSettings, isPending: isUpdating } = useMutation({
    mutationFn: (published: boolean) => adminUpdateGallerySettings(eventId, { published }),
    onSuccess: ({ _id: id, __v: _version, ...settings }) => {
      queryClient.setQueryData<AdminEventGalleryResponse>(galleryQueryKey, (gallery) =>
        gallery && { ...gallery, settings: { ...settings, id } }
      );
      return refreshGallery();
    },
    onError: showError,
  });

  const handleTogglePublish = () => {
    if (isUpdating) return;
    if (canPublish === false) {
      setErrorMessage('Galleries can only be published once the event is completed.');
      return;
    }
    updateSettings(!isPublished);
  };

  const handleSetCover = useCallback((item: EventGalleryItem) => {
    const itemId = item.id || item.publicId;
    if (!isSettingCover && itemId) setCover(itemId);
  }, [isSettingCover, setCover]);

  const handleConfirmDelete = () => {
    const itemId = itemToDelete?.id || itemToDelete?.publicId;
    if (itemId) deleteItem(itemId);
  };

  const handleUpload = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;

      const remainingSlots = Math.max(0, MAX_EVENT_GALLERY_ITEMS - items.length);
      if (remainingSlots <= 0) {
        setErrorMessage(`Event gallery has reached the maximum limit of ${MAX_EVENT_GALLERY_ITEMS} photos.`);
        return;
      }

      const filesToUpload = files.slice(0, remainingSlots);
      if (files.length > remainingSlots) {
        setErrorMessage(`Only ${remainingSlots} photo(s) could be uploaded to stay within the ${MAX_EVENT_GALLERY_ITEMS}-photo limit.`);
      } else {
        setErrorMessage(null);
      }

      setIsUploading(true);

      const uploadedAssets: AddGalleryItemsRequest['items'] = [];

      for (const file of filesToUpload) {
        try {
          const asset = await adminUploadGalleryImage(file);
          if (!asset?.url) throw new Error('Gallery upload returned no image URL');
          uploadedAssets.push({ url: asset.url, publicId: asset.publicId, mediaType: MediaType.IMAGE });
        } catch (error) {
          console.error('[EventGalleryWorkspace] Upload error:', error);
          setErrorMessage(extractApiError(error).message);
        }
      }

      setIsUploading(false);

      if (uploadedAssets.length > 0) {
        addItems(uploadedAssets);
      }
    },
    [addItems, items.length]
  );

  return {
    galleryQuery, items, isPublished, errorMessage, setErrorMessage, itemToDelete,
    isLoadingGallery: galleryQuery.isPending,
    hasLoadError: !galleryQuery.data && (galleryQuery.isError || galleryQuery.isPaused),
    isUploading: isUploading || isAddingItems,
    isUpdating, isMutating: isDeleting || isSettingCover, isDeleting,
    handleTogglePublish, handleSetCover, handleUpload, handleConfirmDelete,
    handleDeleteRequest: setItemToDelete,
    closeDeleteModal: () => setItemToDelete(null),
  };
}
