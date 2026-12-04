import type { ClientSession } from 'mongoose';
import { isFullRefund } from '@mad/shared';

import { AppError } from '../../../middleware/error.middleware';
import type { IBooking } from '../../../models/booking.schema';
import type { IPayment } from '../../../models/payment.schema';
import { Ticket } from '../../../models/ticket.schema';

export async function validateSelectedRefund(
  booking: IBooking,
  payment: IPayment,
  refund: { cancelTickets?: boolean; ticketIds?: ReadonlyArray<unknown>; amount: number },
  existingAmount: number,
  session: ClientSession | undefined,
  lockForApproval = false,
) {
  if (!refund.cancelTickets || !refund.ticketIds?.length) return;
  if (lockForApproval && !session) throw new AppError('Selected-ticket refunds require a database transaction', 503);

  const ids = [...new Set(refund.ticketIds.map(String))];
  const active = { bookingId: booking._id, status: 'active' };
  const selected = await Ticket.countDocuments({ ...active, _id: { $in: ids } }).session(session || null);
  if (selected !== ids.length) throw AppError.badRequest('One or more selected tickets are no longer active');

  const allSelected = selected === await Ticket.countDocuments(active).session(session || null);
  const fullRefund = isFullRefund(existingAmount, refund.amount, payment.amount);
  if (fullRefund && !allSelected) throw AppError.badRequest('A full refund must include all remaining tickets');
  if (allSelected && !fullRefund) throw AppError.badRequest('Use Cancel Entire Booking to cancel all remaining tickets');

  if (lockForApproval) {
    booking.bookingVersion += 1;
    await booking.save({ session });
  }
}
