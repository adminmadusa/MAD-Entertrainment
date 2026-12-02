import { Types } from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AdminEventGallerySettingsPatchResponse } from '@mad/types';

import { EventGallerySettings } from '../../models/event-gallery-settings.schema';
import { Event } from '../../models/event.schema';
import { AdminEventGalleryService } from './event-gallery.service';

vi.mock('./media-cleanup.service', () => ({ safeDeleteImages: vi.fn() }));
vi.mock('../../utils/logger', () => ({ logger: {} }));

describe('Admin Gallery settings PATCH contract', () => {
  afterEach(() => vi.restoreAllMocks());

  it('serializes the updated Mongoose settings with the existing wire keys', async () => {
    const settingsId = new Types.ObjectId();
    const eventId = new Types.ObjectId();
    const timestamp = new Date('2026-07-10T16:00:00.000Z');
    const settings = EventGallerySettings.hydrate({
      _id: settingsId,
      eventId,
      published: true,
      createdAt: timestamp,
      updatedAt: timestamp,
      __v: 0,
    });

    vi.spyOn(settings, 'save').mockResolvedValue(settings);
    vi.spyOn(EventGallerySettings, 'findOne').mockResolvedValue(settings);
    const eventQuery = Event.findById(eventId);
    vi.spyOn(eventQuery, 'lean').mockResolvedValue({
      _id: eventId,
      status: 'published',
      startDate: new Date('2026-07-10T12:00:00.000Z'),
      endDate: timestamp,
    });
    vi.spyOn(Event, 'findById').mockReturnValue(eventQuery);

    const result = await AdminEventGalleryService.updateSettings(
      eventId.toHexString(), { published: false }, new Types.ObjectId().toHexString()
    );
    const expected: AdminEventGallerySettingsPatchResponse = {
      _id: settingsId.toHexString(),
      eventId: eventId.toHexString(),
      published: false,
      highlights: [],
      createdAt: timestamp.toISOString(),
      updatedAt: timestamp.toISOString(),
      __v: 0,
    };
    expect(JSON.parse(JSON.stringify(result))).toEqual(expected);
  });
});
