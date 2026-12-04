import { describe, expect, it } from 'vitest';

import { buildEventFormPayload, normalizeInitialEventForm } from './event-form.utils';

const fields = { taxPercentage: 8.25, convenienceFee: 2.35 };
const draft = {
  ...normalizeInitialEventForm({ title: 'Concert', startDate: '2027-06-01T18:00:00.000Z' }),
  tiers: [{ name: 'general', price: 49.50, capacity: 100 }],
};

describe('event wizard pricing payload', () => {
  it('lets new custom tiers inherit event tax', () => {
    const created = buildEventFormPayload({ ...draft, ...fields });
    expect(created.ticketTiers?.[0]).not.toHaveProperty('taxPercent');
    expect(created).toMatchObject(fields);
  });

  it('distinguishes unchanged pricing, explicit zero, and restoring the defaults', () => {
    const unchanged = buildEventFormPayload({ ...draft, ...fields }, fields);
    expect(unchanged.taxPercentage).toBeUndefined();
    expect(unchanged.convenienceFee).toBeUndefined();

    const updated = buildEventFormPayload({ ...draft, taxPercentage: 0, convenienceFee: 0 }, fields);
    expect(updated).toMatchObject({ taxPercentage: 0, convenienceFee: 0 });
    expect(buildEventFormPayload(draft, fields)).toMatchObject({ taxPercentage: 0, convenienceFee: null });
  });
});
