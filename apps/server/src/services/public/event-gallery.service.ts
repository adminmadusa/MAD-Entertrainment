import mongoose from 'mongoose';

import { MediaVisibility } from '@mad/shared';
import type { PublicEventGalleryResponse } from '@mad/types';

import { AppError } from '../../middleware/error.middleware';
import { EventGallerySettings } from '../../models/event-gallery-settings.schema';
import { EventGallery } from '../../models/event-gallery.schema';
import { Event, getPublicEventFilter } from '../../models/event.schema';

export class PublicEventGalleryService {
  /**
   * Retrieves public media from a published gallery for a visible event.
   */
  static async getGallery(eventIdOrSlug: string): Promise<PublicEventGalleryResponse> {
    const identifier = mongoose.Types.ObjectId.isValid(eventIdOrSlug)
      ? { _id: eventIdOrSlug }
      : { slug: eventIdOrSlug };

    const event = await Event.findOne({ ...getPublicEventFilter(), ...identifier })
      .select('_id title')
      .lean();
    if (!event) throw AppError.notFound('Event');

    const settings = await EventGallerySettings.findOne({ eventId: event._id }).lean();
    if (!settings || !settings.published) {
      throw AppError.notFound('Gallery is not published');
    }

    const gallery = await EventGallery.find({
      eventId: event._id,
      visibility: MediaVisibility.PUBLIC
    })
      .sort({ isCover: -1, sortOrder: 1, createdAt: 1 })
      .lean();

    const mappedItems = gallery.map(item => ({
      id: item._id.toString(),
      mediaType: item.mediaType,
      url: item.url,
      thumbnail: item.thumbnail,
      caption: item.caption,
      isCover: item.isCover,
      sortOrder: item.sortOrder
    }));

    return {
      event: {
        id: event._id.toString(),
        title: event.title
      },
      settings: {
        heading: settings.heading,
        thankYouMessage: settings.thankYouMessage,
        published: settings.published
      },
      items: mappedItems,
      gallery: mappedItems
    };
  }
}
