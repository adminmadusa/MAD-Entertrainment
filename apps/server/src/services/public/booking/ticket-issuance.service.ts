import type { ClientSession } from 'mongoose';

import { BookingMode } from '@mad/shared';

import { Booking, type IBooking } from '../../../models/booking.schema';
import type { IEvent } from '../../../models/event.schema';
import { Ticket, type ITicket } from '../../../models/ticket.schema';

export async function issueBookingTickets(
  booking: IBooking,
  event: Pick<IEvent, 'bookingMode' | 'ticketTiers'>,
  { session, onIssued }: { session?: ClientSession; onIssued?: (ticket: ITicket | null) => void } = {}
): Promise<void> {
  const ticketLines = booking.tickets.map((line) => {
    const tier = event.ticketTiers?.find((tier) => tier.tier === line.tier);
    return { line, admissions: line.quantity * (tier?.groupSize || 1) };
  });
  const totalTickets = ticketLines.reduce((total, { admissions }) => total + admissions, 0);
  const writeOptions = session ? { session } : {};

  if (booking.totalTickets !== totalTickets) {
    booking.totalTickets = totalTickets;
    if (typeof Booking.updateOne === 'function') {
      await Booking.updateOne({ _id: booking._id }, { $set: { totalTickets } }, writeOptions);
    }
  }

  let ticketNumber = 1;
  for (const { line, admissions } of ticketLines) {
    const seats = event.bookingMode === BookingMode.SEAT_BASED ? line.seats : undefined;
    const ticketCount = seats ? seats.length : admissions;

    for (let index = 0; index < ticketCount; index++) {
      const ticketId = `TKT-${booking.bookingId}-${String(ticketNumber).padStart(3, '0')}`;
      const seat = seats?.[index];
      const ticket = await Ticket.findOneAndUpdate(
        { ticketId },
        {
          $setOnInsert: {
            bookingId: booking._id,
            eventId: booking.eventId,
            tierName: line.tierName,
            tier: line.tier,
            admits: 1,
            ...(seat && { seatId: seat.seatId, row: seat.row, seatNumber: seat.number, section: seat.section }),
            qrCode: ticketId,
            qrCodeImage: `/api/public/tickets/${ticketId}/qr`,
            assignmentStatus: 'unassigned',
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true, ...writeOptions }
      );
      onIssued?.(ticket);
      ticketNumber++;
    }
  }
}
