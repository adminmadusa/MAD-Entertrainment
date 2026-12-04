import { resolveEventTicketName } from '@mad/shared';

import { AppError } from '../../middleware/error.middleware';
import type { IEvent } from '../../models/event.schema';
import { TicketProfile } from '../../models/ticket-profile.schema';
import { resolveEventTickets } from './ticket-profile.service';

export async function applyEventTicketingUpdate(existing: IEvent, data: Partial<IEvent>): Promise<void> {
  const profileId = data.ticketProfileId === undefined ? existing.ticketProfileId : data.ticketProfileId;
  const profileChanged = String(profileId ?? '') !== String(existing.ticketProfileId ?? '');
  const ticketingChanged = profileChanged || data.ticketOverrides !== undefined || data.ticketTiers !== undefined;
  const titleChanged = data.title !== undefined && data.title !== existing.title;
  if (profileId && (ticketingChanged || titleChanged)) {
    const profile = await TicketProfile.findById(String(profileId));
    if ((!profile || profile.isDeleted) && ticketingChanged) {
      throw AppError.badRequest('The selected ticket profile is unavailable.');
    }
    if (profile && !profile.isDeleted && ticketingChanged) {
      const overrides = data.ticketOverrides ?? (profileChanged ? [] : existing.ticketOverrides);
      const resolvedTiers = resolveEventTickets(
        data.title || existing.title, profile, overrides || [], existing.ticketTiers || []
      );
      data.ticketTiers = resolvedTiers;
      data.totalCapacity = resolvedTiers.reduce((acc, tier) => acc + (tier.isActive ? tier.totalCapacity : 0), 0);
      if (profileChanged) data.ticketOverrides = overrides ?? [];
    } else if (profile && !profile.isDeleted) {
      const names = new Map(profile.groups.flatMap((group) => group.tickets.flatMap((ticket) => {
        const name = resolveEventTicketName(ticket.name, data.title!);
        return name === ticket.name ? [] : [[ticket.tier, name] as const];
      })));
      const storedTiers: IEvent['ticketTiers'] = existing.toObject().ticketTiers;
      if (storedTiers.some((tier) => names.has(tier.tier) && names.get(tier.tier) !== tier.name)) {
        data.ticketTiers = storedTiers.map((tier) => ({ ...tier, name: names.get(tier.tier) ?? tier.name }));
      }
    }
  } else if (!profileId) {
    if (data.ticketProfileId === null) data.ticketOverrides = [];
    if (data.ticketTiers !== undefined) {
      const storedTiers: IEvent['ticketTiers'] = existing.toObject?.().ticketTiers ?? existing.ticketTiers ?? [];
      const unusedTiers = new Set(storedTiers);
      data.ticketTiers = data.ticketTiers.map((tier) => {
        const candidates = [...unusedTiers].filter((stored) => stored.tier === tier.tier);
        const stored = candidates.find((candidate) => candidate.slug === tier.slug)
          ?? (candidates.length === 1 ? candidates[0] : undefined);
        if (!stored) return tier;
        unusedTiers.delete(stored);
        return {
          ...stored,
          ...tier,
          soldCount: stored.soldCount,
          ...(tier.price === stored.price ? {} : { isFree: tier.price === 0 }),
        };
      });
      if ([...unusedTiers].some((tier) => tier.soldCount > 0)) {
        throw AppError.badRequest('Cannot remove or replace a ticket tier with sold tickets.');
      }
      if (data.totalCapacity === undefined) {
        data.totalCapacity = data.ticketTiers.reduce((sum, tier) => sum + tier.totalCapacity, 0);
      }
    }
  }

  if (data.ticketTiers) {
    const remainingTiers = new Set(data.ticketTiers.map((tier) => tier.tier));
    if (existing.ticketTiers?.some((tier) => tier.soldCount > 0 && !remainingTiers.has(tier.tier))) {
      throw AppError.badRequest('Cannot remove or replace a ticket tier with sold tickets.');
    }
    for (const tier of data.ticketTiers) {
      const soldCount = tier.soldCount ?? 0;
      if (tier.totalCapacity < soldCount) {
        throw AppError.badRequest(
          `Cannot reduce capacity for tier "${tier.name}" below its sold count. Sold: ${soldCount}, Requested: ${tier.totalCapacity}`
        );
      }
    }
  }

}
