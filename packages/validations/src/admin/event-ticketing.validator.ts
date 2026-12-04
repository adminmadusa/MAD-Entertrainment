import { z } from 'zod';

import { TicketTier } from '@mad/shared';

export const eventTicketTierSchema = z.object({
  tier: z.nativeEnum(TicketTier),
  name: z.string(),
  slug: z.string().optional(),
  price: z.number().min(0),
  totalCapacity: z.number().int().min(1),
  groupSize: z.number().int().min(1).optional(),
  minPerBooking: z.number().int().min(1).optional(),
  maxPerBooking: z.number().int().min(1).optional(),
  description: z.string().optional(),
  discount: z.number().min(0).optional(),
  taxPercent: z.number().min(0).max(100).optional(),
  availabilityWindow: z.object({
    startDate: z.string().datetime(),
    endDate: z.string().datetime(),
  }).optional(),
  isActive: z.boolean().optional(),
});

export const eventTicketOverrideSchema = z.object({
  tier: z.string(),
  price: eventTicketTierSchema.shape.price.optional(),
  totalCapacity: eventTicketTierSchema.shape.totalCapacity.optional(),
  isActive: eventTicketTierSchema.shape.isActive,
  maxPerBooking: eventTicketTierSchema.shape.maxPerBooking,
  minPerBooking: eventTicketTierSchema.shape.minPerBooking,
});
