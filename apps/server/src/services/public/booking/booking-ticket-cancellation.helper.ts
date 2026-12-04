import { ClientSession, Types } from 'mongoose';
import { AdminRole, BookingStatus, ReservationStatus, SeatStatus } from '@mad/shared';
import { AppError } from '../../../middleware/error.middleware';
import { Booking } from '../../../models/booking.schema';
import { Event } from '../../../models/event.schema';
import { Refund } from '../../../models/refund.schema';
import { SeatLayout } from '../../../models/seat-layout.schema';
import { Ticket } from '../../../models/ticket.schema';
import { runInTransaction } from '../../../utils/transaction';
import { BookingSideEffectsService } from './booking-side-effects.service';
import { ReservationService } from '../../reservation.service';

export async function cancelSpecificTicketsHelper(
  bookingId: string | Types.ObjectId,
  ticketIds: string[],
  actor: { id: string; role: string },
  session: ClientSession,
  reason?: string,
  requireRemainingTickets = false,
) {
  const booking = await Booking.findById(bookingId).session(session || null);
  if (!booking) throw AppError.notFound('Booking not found');

  if (booking.status !== BookingStatus.CONFIRMED) {
    throw AppError.badRequest(`Booking is already in a terminal state: ${booking.status}`);
  }

  const selectedIds = new Set(ticketIds.map(id => String(id).toLowerCase()));
  if (!selectedIds.size) throw AppError.badRequest('Select at least one ticket');

  const selected = await Ticket.find({
    _id: { $in: [...selectedIds] },
    bookingId: booking._id,
    status: { $in: ['active', 'voided'] },
  }).session(session);

  if (selected.length !== selectedIds.size) {
    throw AppError.badRequest('One or more selected tickets are unavailable for this booking');
  }

  const ticketsToCancel = selected.filter(ticket => ticket.status === 'active');
  if (!ticketsToCancel.length) return { booking, postCommitPayload: null };

  if (requireRemainingTickets) {
    if (booking.paymentId && await Refund.exists({
      bookingId: booking._id,
      cancelTickets: true,
      status: 'processing',
      $or: [
        { 'ticketIds.0': { $exists: false } },
        { ticketIds: { $in: ticketsToCancel.map(ticket => ticket._id) } },
      ],
    }).session(session)) {
      throw AppError.conflict('A refund is processing for one or more selected tickets');
    }
    const activeCount = await Ticket.countDocuments({ bookingId: booking._id, status: 'active' }).session(session);
    if (ticketsToCancel.length === activeCount) {
      throw AppError.badRequest('Use Cancel Entire Booking to cancel all remaining tickets');
    }
  }

  if (actor?.role !== AdminRole.SUPER_ADMIN && ticketsToCancel.some(ticket => ticket.scannedAt != null)) {
    throw AppError.badRequest(
      'Cancellation blocked: Selected tickets are checked-in. Only super_admin can cancel checked-in tickets.'
    );
  }

  booking.bookingVersion += 1;
  await booking.save({ session });
  const releasedAdmissions = ticketsToCancel.reduce((sum, ticket) => sum + (ticket.admits || 1), 0);
  const seatIds = ticketsToCancel.flatMap(ticket => ticket.seatId ? [ticket.seatId] : []);

  // 1. Void tickets
  await Ticket.updateMany(
    { _id: { $in: ticketsToCancel.map((t) => t._id) } },
    { $set: { status: 'voided', updatedAt: new Date() } },
    { session }
  );

  // 2. Update Event statistics
  const event = await Event.findById(booking.eventId).session(session || null);
  if (event) {
    const decUpdate: Record<string, number> = {
      soldCount: -releasedAdmissions,
      eventVersion: 1,
    };

    for (const t of ticketsToCancel) {
      const tierIndex = event.ticketTiers.findIndex((tier) => tier.tier === t.tier);
      if (tierIndex !== -1) {
        const key = `ticketTiers.${tierIndex}.soldCount`;
        decUpdate[key] = (decUpdate[key] ?? 0) - (t.admits || 1);
      }
    }

    const nextSoldCount = Math.max(0, (event.soldCount || 0) - releasedAdmissions);
    const shouldBeSoldOut = event.totalCapacity > 0 && nextSoldCount >= event.totalCapacity;

    await Event.findOneAndUpdate(
      { _id: booking.eventId },
      { $inc: decUpdate, $set: { isSoldOut: shouldBeSoldOut } },
      { new: true, session }
    );
  }

  // 3. Release Seats
  if (event?.bookingMode === 'seat_based' && seatIds.length) {
    await ReservationService.transitionForBooking(booking._id, ReservationStatus.CANCELLED, {
      seatIds,
      reason: reason || 'Selected tickets cancelled',
      correlationId: booking.bookingId,
    }, session);
    await SeatLayout.updateOne(
      { eventId: event._id },
      {
        $set: { 'seats.$[seat].status': SeatStatus.AVAILABLE },
        $unset: {
          'seats.$[seat].lockedBy': '',
          'seats.$[seat].lockedAt': '',
          'seats.$[seat].bookedByBookingId': '',
          'seats.$[seat].reservationId': '',
        },
        $inc: { 'seats.$[seat].seatVersion': 1 },
      },
      {
        arrayFilters: [
          {
            'seat.seatId': { $in: seatIds },
            $or: [
              { 'seat.bookedByBookingId': booking._id.toString() },
              { 'seat.reservationId': { $in: booking.reservationIds || [] } },
            ],
          },
        ],
        session,
      }
    );
  }

  return {
    booking,
    postCommitPayload: {
      bookingId: booking._id.toString(),
      bookingRef: booking.bookingId,
      bookingStatus: booking.status,
      bookingVersion: booking.bookingVersion,
      eventId: booking.eventId.toString(),
      eventTitle: event?.title || 'MAD Event',
      eventVenue: event?.venue || '',
      eventStartDate: event?.startDate,
      guestEmail: booking.guestEmail,
      guestName: booking.guestName,
      bookingCreatedAt: booking.createdAt,
      reason: reason || 'Selected tickets cancelled',
      releasedSeatIds: seatIds,
      cancelledTicketIds: ticketsToCancel.map(ticket => ticket.ticketId),
      actorId: actor?.id,
      shouldSendCancellationEmail: false,
    },
  };
}

export async function getPreviouslyReleasedAdmissions(bookingId: Types.ObjectId, session?: ClientSession) {
  const previouslyVoided = await Ticket.find({ bookingId, status: 'voided' }).session(session || null);
  const releasedByTier = new Map<string, number>();
  let released = 0;
  for (const ticket of previouslyVoided) {
    const admissions = ticket.admits || 1;
    releasedByTier.set(ticket.tier, (releasedByTier.get(ticket.tier) ?? 0) + admissions);
    released += admissions;
  }
  return { released, releasedByTier };
}

export async function cancelSelectedTickets(
  bookingId: string,
  ticketIds: string[],
  actor: { id: string; role: string },
  reason?: string
) {
  const result = await runInTransaction((session) => {
    if (!session) throw new AppError('Ticket cancellation requires a database transaction', 503);
    return cancelSpecificTicketsHelper(bookingId, ticketIds, actor, session, reason, true);
  });
  if (result.postCommitPayload) {
    await BookingSideEffectsService.executeCancelBookingSideEffects(result.postCommitPayload);
  }
  return result.booking;
}
