import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BookingMode, EventStatus } from '@mad/shared';

import { Event, type IEvent } from '../../models/event.schema';
import { Ticket } from '../../models/ticket.schema';
import { createEventSchema, updateEventSchema } from '../../validations/event.validation';
import { createEvent, updateEvent } from './event.service';

vi.mock('../../config/env', () => ({ getEnv: () => ({ NODE_ENV: 'test' }) }));
vi.mock('../../utils/audit', () => ({ auditLog: vi.fn() }));
vi.mock('../cache.service', () => ({ CacheService: { delPattern: vi.fn() } }));
vi.mock('./media-cleanup.service', () => ({ safeDeleteImages: vi.fn() }));
vi.mock('../../models/ticket.schema', () => ({ Ticket: { find: vi.fn() } }));
vi.mock('../../models/event.schema', () => ({
  Event: Object.assign(vi.fn(function (this: IEvent, data: Partial<IEvent>) {
    Object.assign(this, data);
    this.save = vi.fn().mockResolvedValue(this);
  }), { findOne: vi.fn(), findById: vi.fn(), findOneAndUpdate: vi.fn() }),
}));

const id = '60c72b2f9b1d8e25b8d29b01';
const event = {
  title: 'USD checkout',
  slug: 'usd-checkout',
  description: 'Pricing test fixture',
  status: EventStatus.PUBLISHED,
  category: 'concert',
  bookingMode: BookingMode.GENERAL_ADMISSION,
  bannerImage: { url: 'https://example.com/banner.jpg', publicId: 'banner' },
  venue: 'Main Hall',
  startDate: '2027-08-01T18:00:00.000Z',
  totalCapacity: 100,
};

describe('admin event pricing API and persistence', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(Event.findOne).mockResolvedValue(null);
    const stored = { ...event, ticketTiers: [], eventVersion: 1 };
    vi.mocked(Event.findById).mockResolvedValue(stored);
    vi.mocked(Event.findOneAndUpdate).mockResolvedValue({ ...stored, toObject: () => stored });
    vi.mocked(Ticket.find).mockReturnValue({ lean: vi.fn().mockResolvedValue([]) } as ReturnType<typeof Ticket.find>);
  });

  it('accepts and passes fractional pricing fields to the new Event document', async () => {
    const pricing = { taxPercentage: 8.25, convenienceFee: 2.35 };
    const { body } = createEventSchema.parse({ body: { ...event, ...pricing } });
    expect(body).toMatchObject(pricing);
    expect(await createEvent(body as unknown as Parameters<typeof createEvent>[0])).toMatchObject(pricing);
  });

  it('persists explicit zero in a versioned edit, and clears a fee only for null', async () => {
    const parse = (values: object) => updateEventSchema.parse({ params: { id }, body: { eventVersion: 1, ...values } }).body;
    await updateEvent(id, parse({ taxPercentage: 0, convenienceFee: 0 }) as Parameters<typeof updateEvent>[1]);
    expect(Event.findOneAndUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ eventVersion: 1 }),
      { $set: { taxPercentage: 0, convenienceFee: 0 }, $inc: { eventVersion: 1 } },
      { new: true },
    );
    await updateEvent(id, parse({ convenienceFee: null }) as Parameters<typeof updateEvent>[1]);
    expect(Event.findOneAndUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ eventVersion: 1 }),
      { $set: {}, $unset: { convenienceFee: 1 }, $inc: { eventVersion: 1 } },
      { new: true },
    );
  });
});
