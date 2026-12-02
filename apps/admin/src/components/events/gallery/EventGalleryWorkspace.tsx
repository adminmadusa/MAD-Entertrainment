'use client';

import React from 'react';

import { MAX_EVENT_GALLERY_ITEMS } from '@mad/shared';
import { Alert, Button, ErrorState, Spinner } from '@mad/ui';

import { extractApiError } from '@/lib/api/client';

import { EventGalleryDeleteModal } from './EventGalleryDeleteModal';
import { EventGalleryGrid } from './EventGalleryGrid';
import { EventGalleryTopBar } from './EventGalleryTopBar';
import { useEventGallery } from './useEventGallery';

export interface EventGalleryWorkspaceProps {
  eventId: string;
  capabilities?: {
    canBook: boolean;
    canViewGallery: boolean;
    canUploadGallery: boolean;
    canPublishGallery: boolean;
  };
}

export const EventGalleryWorkspace = React.memo(function EventGalleryWorkspace({
  eventId,
  capabilities,
}: EventGalleryWorkspaceProps) {
  const {
    galleryQuery, items, isPublished, errorMessage, setErrorMessage,
    itemToDelete, isUploading, isUpdating, isMutating, isDeleting,
    handleTogglePublish, handleSetCover, handleDeleteRequest, handleConfirmDelete, closeDeleteModal, handleUpload,
  } = useEventGallery(eventId, capabilities?.canPublishGallery);

  if (!galleryQuery.data && (galleryQuery.isError || galleryQuery.isPaused)) {
    return (
      <ErrorState
        title={galleryQuery.isPaused ? 'Gallery is offline' : 'Could not load the gallery'}
        description={galleryQuery.isPaused ? 'Reconnect to load the gallery.' : extractApiError(galleryQuery.error).message}
        action={
          <Button
            variant="outline"
            className="min-h-11"
            onClick={() => void galleryQuery.refetch()}
            disabled={galleryQuery.isFetching || galleryQuery.isPaused}
          >
            Retry
          </Button>
        }
      />
    );
  }

  if (galleryQuery.isPending) {
    return (
      <div className="py-12 flex justify-center items-center">
        <Spinner size="lg" className="text-accent-purple" aria-label="Loading gallery" />
      </div>
    );
  }

  const canUpload = (capabilities ? capabilities.canUploadGallery : true) && items.length < MAX_EVENT_GALLERY_ITEMS;

  return (
    <div className="space-y-6">
      {errorMessage && (
        <Alert variant="danger" className="animate-in fade-in duration-300" role="alert">
          <div className="flex items-center justify-between">
            <span>{errorMessage}</span>
            <button
              onClick={() => setErrorMessage(null)}
              className="min-h-11 text-xs font-semibold underline ml-4 hover:opacity-80"
              type="button"
            >
              Dismiss
            </button>
          </div>
        </Alert>
      )}

      <EventGalleryTopBar
        itemCount={items.length}
        maxPhotos={MAX_EVENT_GALLERY_ITEMS}
        isPublished={isPublished}
        isUpdating={isUpdating}
        onTogglePublish={handleTogglePublish}
      />

      <div className="w-full">
        <EventGalleryGrid
          eventId={eventId}
          items={items}
          onUpload={handleUpload}
          onSetCover={handleSetCover}
          onDelete={handleDeleteRequest}
          isUploading={isUploading}
          isMutating={isMutating}
          canUpload={canUpload}
        />
      </div>

      {itemToDelete && (
        <EventGalleryDeleteModal
          item={itemToDelete}
          isDeleting={isDeleting}
          onClose={closeDeleteModal}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
});
