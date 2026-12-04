import mongoose, { type PipelineStage } from 'mongoose';

import { BookingStatus, PaymentStatus, RefundStatus, fromMinorUnits, toMinorUnits } from '@mad/shared';
import type { BookingRevenueByCurrency } from '@mad/types';

import { Booking } from '../../../models/booking.schema';
import { Payment } from '../../../models/payment.schema';
import { Refund } from '../../../models/refund.schema';
import { Ticket } from '../../../models/ticket.schema';
import type { BookingsSummaryResponse } from '../../../types/admin/booking.types';
import { CacheService } from '../../cache.service';

function currencyOrNull(path: string) {
  return {
    $let: {
      vars: { code: { $toUpper: { $trim: { input: { $ifNull: [path, ''] } } } } },
      in: { $cond: [{ $regexMatch: { input: '$$code', regex: '^[A-Z]{3}$' } }, '$$code', null] },
    },
  };
}

const bookingLookup: PipelineStage.Lookup = {
  $lookup: { from: 'bookings', localField: 'bookingId', foreignField: '_id', as: 'booking' },
};

type CurrencyTotal = { _id: string | null; amount: number };

function summarizeRevenue(payments: CurrencyTotal[], refunds: CurrencyTotal[]) {
  const currencies = new Map<string, BookingRevenueByCurrency>();
  const add = ({ _id, amount }: CurrencyTotal, field: 'grossRevenue' | 'refundAmount') => {
    if (!_id) return;
    const total = currencies.get(_id) ?? { currency: _id, grossRevenue: 0, refundAmount: 0, netRevenue: 0 };
    total[field] = fromMinorUnits(toMinorUnits(amount));
    total.netRevenue = fromMinorUnits(toMinorUnits(total.grossRevenue) - toMinorUnits(total.refundAmount));
    currencies.set(_id, total);
  };

  payments.forEach(total => add(total, 'grossRevenue'));
  refunds.forEach(total => add(total, 'refundAmount'));
  const revenueByCurrency = [...currencies.values()].sort((a, b) => a.currency.localeCompare(b.currency));
  const hasUnclassifiedRevenue = [...payments, ...refunds].some(total => !total._id && total.amount !== 0);
  const singleCurrency = !hasUnclassifiedRevenue && revenueByCurrency.length === 1 ? revenueByCurrency[0] : undefined;

  return {
    revenueByCurrency,
    hasUnclassifiedRevenue,
    grossRevenue: singleCurrency?.grossRevenue ?? 0,
    refundAmount: singleCurrency?.refundAmount ?? 0,
    netRevenue: singleCurrency?.netRevenue ?? 0,
    revenue: singleCurrency?.netRevenue ?? 0,
  };
}

/**
 * Fetch booking summary stats, optionally filtered by event ID.
 */
export const getBookingsSummary = async (
  eventId?: string
): Promise<BookingsSummaryResponse & { grossRevenue: number; refundAmount: number; netRevenue: number }> => {
  const cacheKey = eventId ? `bookings:summary:v2:event:${eventId}` : 'bookings:summary:v2:global';
  const cached = await CacheService.get(cacheKey);
  if (cached) {
    return cached as any;
  }

  const matchStage: any = {};
  if (eventId) {
    matchStage.eventId = new mongoose.Types.ObjectId(eventId);
  }

  const bookingAgg = await Booking.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: null,
        totalBookings: { $sum: 1 },
        totalTickets: { $sum: '$totalTickets' },
        confirmed: {
          $sum: {
            $cond: [{ $eq: ['$status', BookingStatus.CONFIRMED] }, 1, 0],
          },
        },
        pending: {
          $sum: {
            $cond: [
              {
                $in: [
                  '$status',
                  [BookingStatus.PENDING, BookingStatus.AWAITING_PAYMENT, BookingStatus.EXPIRING],
                ],
              },
              1,
              0,
            ],
          },
        },
        cancelled: {
          $sum: {
            $cond: [
              {
                $in: [
                  '$status',
                  [BookingStatus.CANCELLED, BookingStatus.REFUNDED, BookingStatus.FAILED, BookingStatus.EXPIRED],
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);

  const bookingStats = bookingAgg[0] || {
    totalBookings: 0,
    totalTickets: 0,
    confirmed: 0,
    pending: 0,
    cancelled: 0,
  };

  const eventFilter: PipelineStage.Match[] = eventId
    ? [{ $match: { 'booking.eventId': new mongoose.Types.ObjectId(eventId) } }]
    : [];
  const [payments, refunds] = await Promise.all([
    Payment.aggregate<CurrencyTotal>([
      {
        $match: {
          $or: [
            { status: { $in: [PaymentStatus.PAID, PaymentStatus.PARTIALLY_REFUNDED, PaymentStatus.REFUNDED] } },
            { status: PaymentStatus.CANCELLED, paidAt: { $type: 'date' } },
          ],
        },
      },
      bookingLookup,
      { $unwind: { path: '$booking', preserveNullAndEmptyArrays: true } },
      ...eventFilter,
      {
        $group: {
          _id: { $ifNull: [currencyOrNull('$currency'), currencyOrNull('$booking.currency')] },
          amount: { $sum: '$amount' },
        },
      },
    ]),
    Refund.aggregate<CurrencyTotal>([
      { $match: { status: RefundStatus.COMPLETED } },
      bookingLookup,
      { $unwind: { path: '$booking', preserveNullAndEmptyArrays: true } },
      ...eventFilter,
      { $lookup: { from: 'payments', localField: 'paymentId', foreignField: '_id', as: 'payment' } },
      { $unwind: { path: '$payment', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          // Legacy refunds could inherit the schema's USD default instead of the original payment currency.
          _id: { $ifNull: [currencyOrNull('$payment.currency'), currencyOrNull('$booking.currency')] },
          amount: { $sum: '$amount' },
        },
      },
    ]),
  ]);
  const revenue = summarizeRevenue(payments, refunds);

  const ticketMatchStage: any = { scannedAt: { $ne: null } };
  if (eventId) {
    ticketMatchStage.eventId = new mongoose.Types.ObjectId(eventId);
  }

  const ticketAgg = await Ticket.aggregate([
    { $match: ticketMatchStage },
    {
      $group: {
        _id: null,
        checkedIn: { $sum: '$admits' },
      },
    },
  ]);

  const checkedIn = ticketAgg[0]?.checkedIn || 0;

  const result = {
    totalBookings: bookingStats.totalBookings,
    totalTickets: bookingStats.totalTickets,
    ...revenue,
    confirmed: bookingStats.confirmed,
    pending: bookingStats.pending,
    cancelled: bookingStats.cancelled,
    checkedIn,
  };

  await CacheService.set(cacheKey, result, 60);

  return result;
};
