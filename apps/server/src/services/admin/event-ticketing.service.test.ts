import { TicketTier } from '@mad/shared';
import { describe, expect, it, vi } from 'vitest';

import type { IEvent } from '../../models/event.schema';
import { TicketProfile, type ITicketProfile } from '../../models/ticket-profile.schema';
import { applyEventTicketingUpdate } from './event-ticketing.service';

vi.mock('../../config/env', () => ({ getEnv: () => ({ NODE_ENV: 'test' }) }));
vi.mock('../../models/ticket-profile.schema', () => ({ TicketProfile: { findById: vi.fn() } }));
vi.mock('../cache.service', () => ({ CacheService: {} }));
vi.mock('../../utils/audit', () => ({ auditLog: vi.fn() }));

const tier = {
  tier: TicketTier.VIP, slug: 'vip-pass', name: 'VIP Pass', price: 35, totalCapacity: 100,
  soldCount: 20, isActive: false, isDeleted: false, minPerBooking: 2, groupSize: 2, discount: 5,
  availabilityWindow: { startDate: new Date('2027-01-01'), endDate: new Date('2027-02-01') },
};

function storedEvent(values: Partial<IEvent> = {}): IEvent {
  const event = { title: 'Old title', ticketTiers: [tier], ...values };
  return { ...event, toObject: () => event } as IEvent;
}

describe('admin event ticketing update', () => {
  it('preserves stored ticket settings and sold count for a price edit', async () => {
    const data = { ticketTiers: [{
      tier: tier.tier, slug: tier.slug, name: tier.name, price: 0, totalCapacity: tier.totalCapacity,
    }] } as Partial<IEvent>;

    await applyEventTicketingUpdate(storedEvent(), data);

    expect(data.ticketTiers).toEqual([{ ...tier, price: 0, isFree: true }]);
    expect(data.totalCapacity).toBe(100);
  });

  it('does not resolve or replace profile ticketing for a description edit', async () => {
    const existing = storedEvent({ ticketProfileId: 'profile' as unknown as IEvent['ticketProfileId'] });
    const data = { description: 'Updated description' };

    await applyEventTicketingUpdate(existing, data);

    expect(TicketProfile.findById).not.toHaveBeenCalled();
    expect(data).toEqual({ description: 'Updated description' });
  });

  it('only changes template names on a title edit and resolves explicit override removal', async () => {
    const existing = storedEvent({
      ticketProfileId: 'profile' as unknown as IEvent['ticketProfileId'],
      ticketOverrides: [{ tier: TicketTier.VIP, price: 35 }],
    });
    vi.mocked(TicketProfile.findById).mockResolvedValue({
      groups: [{ slug: 'passes', name: 'Passes', tickets: [{ ...tier, name: '{eventName} Pass', price: 45 }] }],
    } as ITicketProfile);

    const rename: Partial<IEvent> = { title: 'New $& title' };
    await applyEventTicketingUpdate(existing, rename);
    expect(rename.ticketTiers).toEqual([{ ...tier, name: 'New $& title Pass' }]);
    expect(rename).not.toHaveProperty('ticketOverrides');

    const reset: Partial<IEvent> = { ticketOverrides: [] };
    await applyEventTicketingUpdate(existing, reset);
    expect(reset.ticketTiers?.[0]).toMatchObject({ price: 45, soldCount: 20 });
    expect(reset.ticketOverrides).toEqual([]);
  });
});
