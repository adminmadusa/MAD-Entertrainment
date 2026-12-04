import mongoose, { Types } from 'mongoose';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { AdminRole, BookingStatus, TicketTier } from '@mad/shared';

import { Booking } from '../../../models/booking.schema';
import { Event } from '../../../models/event.schema';
import { Ticket } from '../../../models/ticket.schema';
import { SeatConsistencyService } from '../../consistency/seat-consistency.service';
import { BookingLifecycleService } from './booking-lifecycle.service';
import { BookingQueryService } from './booking-query.service';
import { BookingSideEffectsService } from './booking-side-effects.service';

vi.mock('../../../config/env', () => ({ getEnv: () => ({ NODE_ENV: 'test', LOG_LEVEL: 'silent' }) }));

vi.mock('./booking-side-effects.service', () => ({
  BookingSideEffectsService: {
    executeCancelBookingSideEffects: vi.fn(),
    executeExpireBookingSideEffects: vi.fn(),
  },
}));

const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const replicaSet = new URLSearchParams(mongoUri.split('?')[1]).has('replicaSet');
const dbName = `mad_ticket_cancellation_test_${new Types.ObjectId()}`;

beforeAll(async () => {
  if (replicaSet) await mongoose.connect(mongoUri, { dbName, serverSelectionTimeoutMS: 5_000 });
});

afterAll(async () => {
  if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
  if (replicaSet) await mongoose.disconnect();
});

it.skipIf(!replicaSet)('preserves the remaining pass and releases each admission once', async () => {
  const eventId = new Types.ObjectId();
  await Event.collection.insertOne({
    _id: eventId,
    bookingMode: 'general_admission',
    soldCount: 3,
    reservedCount: 0,
    eventVersion: 1,
    status: 'published',
    totalCapacity: 3,
    isSoldOut: true,
    ticketTiers: [{ tier: TicketTier.GENERAL, groupSize: 3, soldCount: 3, totalCapacity: 3 }],
  });
  const booking = await Booking.create({
    eventId,
    status: BookingStatus.CONFIRMED,
    bookingId: 'MAD-2026-A1234',
    totalTickets: 3,
    tickets: [{ tier: TicketTier.GENERAL, tierName: 'General', quantity: 1, pricePerTicket: 100, subtotal: 100 }],
    totalAmount: 100,
  });
  const tickets = await Ticket.create([1, 2, 3].map(sequence => ({
    eventId,
    bookingId: booking._id,
    ticketId: `TKT-${booking.bookingId}-00${sequence}`,
    tier: TicketTier.GENERAL,
    tierName: 'General',
    admits: 1,
    qrCode: `fixture-ticket-${sequence}`,

  })));

  const actor = { id: 'support-test', role: AdminRole.SUPPORT };
  const bookingId = String(booking._id);
  const selected = tickets.slice(0, 2).map(ticket => String(ticket._id));

  await expect(BookingLifecycleService.cancelSelectedTickets(
    bookingId, [selected[0], String(new Types.ObjectId())], actor,
  )).rejects.toThrow('unavailable');
  expect(await Ticket.countDocuments({ bookingId, status: 'active' })).toBe(3);

  await Promise.all([
    BookingLifecycleService.cancelSelectedTickets(bookingId, selected, actor),
    BookingLifecycleService.cancelSelectedTickets(bookingId, selected, actor),
  ]);
  expect(BookingSideEffectsService.executeCancelBookingSideEffects).toHaveBeenCalledTimes(1);
  const result = await BookingQueryService.getBookingByReference(bookingId);
  expect(result.booking.status).toBe(BookingStatus.CONFIRMED);
  expect(result.ticketsReady).toBe(true);
  expect(result.tickets.map(ticket => ticket.ticketId)).toEqual([tickets[2].ticketId]);
  expect(result.ticketAvailability?.cancelledTickets).toHaveLength(2);
  const eventAfterPartial = await Event.findById(eventId).orFail();
  expect(eventAfterPartial.soldCount).toBe(1);
  expect(eventAfterPartial.ticketTiers[0].soldCount).toBe(1);
  expect(await SeatConsistencyService.countEventInventoryMismatches()).toBe(0);

  await Event.updateOne({ _id: eventId }, { $set: { soldCount: 3, 'ticketTiers.0.soldCount': 3, isSoldOut: true } });
  expect(await SeatConsistencyService.repairEventInventoryMismatches()).toBe(1);
  const reconciledEvent = await Event.findById(eventId).orFail();
  expect(reconciledEvent.soldCount).toBe(1);
  expect(reconciledEvent.ticketTiers[0].soldCount).toBe(1);

  await BookingLifecycleService.cancelBooking(bookingId, undefined, undefined, BookingStatus.CANCELLED, actor);
  expect(await Ticket.countDocuments({ bookingId, status: 'active' })).toBe(0);
  const eventAfterFull = await Event.findById(eventId).orFail();
  expect(eventAfterFull.soldCount).toBe(0);
  expect(eventAfterFull.ticketTiers[0].soldCount).toBe(0);
});
