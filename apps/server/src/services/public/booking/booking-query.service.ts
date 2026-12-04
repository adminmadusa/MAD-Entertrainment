import { Types } from 'mongoose';

import { BookingStatus } from '@mad/shared';

import { AppError } from '../../../middleware/error.middleware';
import { Booking, type IBooking } from '../../../models/booking.schema';
import { Refund } from '../../../models/refund.schema';
import { Ticket, type ITicket } from '../../../models/ticket.schema';
import type { TicketAvailability } from '@mad/types';
import { UserModel } from '../../../models/user.schema';
import type { BookingQueryResult, MyBookingsResult, BookingAccessContext } from './booking.types';

const visibleRefundStatuses = ['requested', 'processing', 'completed'] as const;

async function getTicketAvailability(bookings: IBooking[], tickets: ITicket[]) {
  const refunds = bookings.some(booking => booking.paymentId)
    ? await Refund.find({
        bookingId: { $in: bookings.filter(booking => booking.paymentId).map(booking => booking._id) },
        status: { $in: visibleRefundStatuses },
        cancelTickets: true,
      }).select('bookingId status amount currency').lean()
    : [];

  const ticketsByBooking = new Map<string, ITicket[]>();
  for (const ticket of tickets) {
    const id = String(ticket.bookingId);
    const existing = ticketsByBooking.get(id) ?? [];
    existing.push(ticket);
    ticketsByBooking.set(id, existing);
  }

  const ticketAvailabilityMap: Record<string, TicketAvailability> = {};
  const ticketsReadyMap: Record<string, boolean> = {};
  for (const booking of bookings) {
    const id = String(booking._id);
    const issued = ticketsByBooking.get(id) ?? [];
    const active = issued.filter(ticket => ticket.status !== 'voided');
    const cancelledTickets = issued.filter(ticket => ticket.status === 'voided').map(ticket => ({
      ticketId: ticket.ticketId,
      tierName: ticket.tierName,
      seatId: ticket.seatId,
    }));
    ticketAvailabilityMap[id] = {
      activeCount: active.length,
      cancelledTickets,
      refunds: refunds.flatMap(refund =>
        String(refund.bookingId) === id && refund.status !== 'failed'
          ? [{ status: refund.status, amount: refund.amount, currency: booking.currency || refund.currency }]
          : []
      ),
    };
    const issuedAdmissions = issued.reduce((count, ticket) => count + (ticket.admits || 1), 0);
    ticketsReadyMap[id] = issuedAdmissions > 0 && issuedAdmissions >= booking.totalTickets;
  }
  return { ticketAvailabilityMap, ticketsReadyMap };
}

export class BookingQueryService {
  static async getBookingByReference(bookingId: string): Promise<BookingQueryResult> {
    const query = Types.ObjectId.isValid(bookingId) ? { _id: bookingId } : { bookingId };
    const booking = await Booking.findOne(query)
      .populate('eventId')
      .populate('paymentId');

    if (!booking) {
      throw AppError.notFound('Booking not found');
    }

    const issued = await Ticket.find({ bookingId: booking._id, status: { $in: ['active', 'voided'] } });
    const { ticketAvailabilityMap, ticketsReadyMap } = await getTicketAvailability([booking], issued);
    const id = String(booking._id);
    return {
      booking,
      tickets: issued.filter(ticket => ticket.status !== 'voided'),
      ticketsReady: ticketsReadyMap[id] ?? false,
      ticketAvailability: ticketAvailabilityMap[id],
    };
  }

  static async getMyBookings(
    auth: BookingAccessContext | string
  ): Promise<MyBookingsResult> {
    const userId = typeof auth === 'string' ? auth : auth.userId;
    const sessionId = typeof auth === 'string' ? undefined : auth.sessionId;

    let bookings: IBooking[] = [];

    if (userId) {
      const user = await UserModel.findById(userId);
      if (!user) {
        throw AppError.notFound('User not found');
      }

      bookings = await Booking.find({
        $or: [
          { userId: user._id },
          { guestEmail: user.email.trim().toLowerCase(), status: BookingStatus.CONFIRMED },
        ],
      })
        .populate('eventId')
        .sort({ createdAt: -1 });
    } else if (sessionId) {
      bookings = await Booking.find({
        sessionId,
        status: BookingStatus.CONFIRMED,
      })
        .populate('eventId')
        .sort({ createdAt: -1 });
    } else {
      throw AppError.unauthorized('Authentication or guest session required');
    }

    const bookingIds = bookings.map((b) => b._id);
    const issued = await Ticket.find({ bookingId: { $in: bookingIds }, status: { $in: ['active', 'voided'] } });
    const tickets = issued.filter(ticket => ticket.status !== 'voided');
    const { ticketAvailabilityMap, ticketsReadyMap } = await getTicketAvailability(bookings, issued);

    Object.defineProperty(ticketsReadyMap, 'get', {
      value: function (key: string) {
        return (this as any)[key];
      },
      enumerable: false,
      writable: true,
      configurable: true,
    });

    return { bookings, tickets, ticketsReadyMap, ticketAvailabilityMap };
  }
}
