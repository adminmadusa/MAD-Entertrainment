import type { Types } from 'mongoose';
import { BookingStatus } from '@mad/shared';
import { Booking } from '../../models/booking.schema';

export async function getConfirmedBookingInventory(eventId: Types.ObjectId) {
  const [inventory] = await Booking.aggregate<{
    total: number;
    voided?: { _id: string; count: number }[];
  }>([
    { $match: { eventId, status: BookingStatus.CONFIRMED } },
    {
      $lookup: {
        from: 'tickets',
        localField: '_id',
        foreignField: 'bookingId',
        pipeline: [
          { $match: { status: 'voided' } },
          { $project: { tier: 1, admits: 1 } },
        ],
        as: 'voided',
      },
    },
    {
      $facet: {
        ordered: [{ $group: { _id: null, total: { $sum: '$totalTickets' } } }],
        voided: [
          { $unwind: '$voided' },
          { $group: { _id: '$voided.tier', count: { $sum: { $ifNull: ['$voided.admits', 1] } } } },
        ],
      },
    },
    { $project: { total: { $arrayElemAt: ['$ordered.total', 0] }, voided: 1 } },
  ]);

  const voided = inventory?.voided ?? [];
  const voidedByTier = new Map(voided.map(tier => [tier._id, tier.count]));
  const released = voided.reduce((sum, tier) => sum + tier.count, 0);
  return { soldTotal: Math.max(0, (inventory?.total ?? 0) - released), voidedByTier };
}
