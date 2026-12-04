import { TicketTier } from '@mad/shared';
import type { TicketOverride, TicketTierConfig } from '@mad/types';

import type { AdminEvent } from '@/lib/api/admin/event.service';

export type EventTicketOverrideValues = Record<string, Omit<TicketOverride, 'tier'>>;

export interface TicketTierInput {
  name: string;
  price: number | '';
  capacity: number | '';
  existing?: Pick<TicketTierConfig, 'tier' | 'name' | 'slug'>;
}

export const defaultTier = (): TicketTierInput => ({
  name: TicketTier.GENERAL,
  price: '',
  capacity: '',
});

export function getTierSelection(tier: Pick<TicketTierConfig, 'slug' | 'tier'>): string {
  return tier.slug || tier.tier;
}

export function getTicketTierLabel(input: TicketTierInput): string {
  return input.existing && getTierSelection(input.existing) === input.name ? input.existing.name : input.name;
}

export function getInitialTiers(event: Partial<AdminEvent>): TicketTierInput[] {
  return event.ticketTiers?.length ? event.ticketTiers.map((tier) => ({
    name: getTierSelection(tier),
    price: tier.price,
    capacity: tier.totalCapacity ?? '',
    existing: { tier: tier.tier, name: tier.name, slug: tier.slug },
  })) : [defaultTier()];
}

export function getInitialTicketOverrides(event?: Partial<AdminEvent>): EventTicketOverrideValues {
  return Object.fromEntries((event?.ticketOverrides ?? []).map(({ tier, ...override }) => [tier, override]));
}

export function getTicketOverrides(overrides: EventTicketOverrideValues): TicketOverride[] {
  return Object.keys(overrides).sort().flatMap((tier) => {
    const fields = overrides[tier];
    const values = Object.entries(fields).sort(([left], [right]) => left.localeCompare(right))
      .filter(([, value]) => value !== undefined);
    return values.length ? [{ tier, ...Object.fromEntries(values) }] : [];
  });
}

export function hasProfileTicketChanges({ selectedProfileId, overrides, initialValues }: {
  selectedProfileId: string;
  overrides: EventTicketOverrideValues;
  initialValues?: Partial<AdminEvent>;
}): boolean {
  return initialValues?.ticketProfileId !== selectedProfileId ||
    JSON.stringify(getTicketOverrides(overrides)) !==
    JSON.stringify(getTicketOverrides(getInitialTicketOverrides(initialValues)));
}

export function hasCustomTicketChanges(tiers: TicketTierInput[], initialValues?: Partial<AdminEvent>): boolean {
  return !initialValues || !!initialValues.ticketProfileId ||
    JSON.stringify(tiers) !== JSON.stringify(getInitialTiers(initialValues));
}

export function buildTicketTier(input: TicketTierInput) {
  const slug = input.name === 'early-bird' ? TicketTier.EARLY_BIRD : input.name;
  const tier = Object.values(TicketTier).find((value) => value === slug) ?? TicketTier.CUSTOM;
  return {
    ...(input.existing && input.name === getTierSelection(input.existing)
      ? input.existing
      : { tier, slug, name: input.name, discount: 0, taxPercent: 0 }),
    price: input.price,
    totalCapacity: input.capacity,
  };
}
