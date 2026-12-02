import mongoose, { Types, type ClientSession } from 'mongoose';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { BookingMode, BookingStatus, EventStatus, PaymentStatus, TicketTier } from '@mad/shared';

import { getQueueName } from '../../config/queue.config';
import { Booking, type IBooking } from '../../models/booking.schema';
import { Event } from '../../models/event.schema';
import { Notification } from '../../models/notification.schema';
import { Payment, type IPayment } from '../../models/payment.schema';
import { Ticket } from '../../models/ticket.schema';
import { UserModel } from '../../models/user.schema';
import { runInTransaction } from '../../utils/transaction';
import { processBookingConfirm } from '../../workers/booking.worker';
import { QueueService } from '../queue.service';
import { ReservationService } from '../reservation.service';
import { PaymentBookingService } from './payment-booking.service';
import { PaymentInventoryService } from './payment-inventory.service';

const config = vi.hoisted(() => ({ ENABLE_ASYNC_CHECKOUT: false, NODE_ENV: 'test', LOG_LEVEL: 'silent' }));
vi.mock('../../config/env', () => ({ getEnv: () => config }));

const dbName = `mad_ticket_issuance_test_${new Types.ObjectId()}`;
const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017';
// The standard CI MongoDB service is standalone. Run the rollback test with an isolated replica-set URI.
const replicaSet = new URLSearchParams(mongoUri.split('?')[1]).has('replicaSet');
const assignedSeats = [
  { seatId: 'A-12', row: 'A', number: 12, section: 'Main' },
  { seatId: 'B-03', row: 'B', number: 3, section: 'Balcony' },
];
const generalTier = { tier: TicketTier.GENERAL, name: 'General Admission', groupSize: 1 };
const groupTier = { tier: TicketTier.GROUP, name: 'Group Pass', groupSize: 3 };

function bookingLine(tier: typeof generalTier, quantity: number, seats?: typeof assignedSeats): IBooking['tickets'][number] {
  return { tier: tier.tier, tierName: tier.name, quantity, seats, pricePerTicket: 100, subtotal: quantity * 100 };
}

const cases = [
  {
    name: 'assigned seats',
    mode: BookingMode.SEAT_BASED,
    tiers: [generalTier],
    lines: [bookingLine(generalTier, 2, assignedSeats)],
    issuedTiers: [generalTier, generalTier],
    seats: assignedSeats,
  },
  {
    name: 'general admission',
    mode: BookingMode.GENERAL_ADMISSION,
    tiers: [generalTier],
    lines: [bookingLine(generalTier, 2)],
    issuedTiers: [generalTier, generalTier],
    seats: [],
  },
  {
    name: 'mixed general and group tiers',
    mode: BookingMode.GENERAL_ADMISSION,
    tiers: [generalTier, groupTier],
    lines: [bookingLine(generalTier, 1), bookingLine(groupTier, 2)],
    issuedTiers: [generalTier, groupTier, groupTier, groupTier, groupTier, groupTier, groupTier],
    seats: [],
  },
];

async function seed(scenario: typeof cases[number]) {
  const event = {
    _id: new Types.ObjectId(), title: 'Ticket issuance fixture', bookingMode: scenario.mode,
    ticketTiers: scenario.tiers, startDate: new Date('2099-01-01'), status: EventStatus.PUBLISHED,
  };
  const bookingId = new Types.ObjectId();
  const booking = await Booking.create({
    _id: bookingId, bookingId: `MAD-2026-${bookingId.toString().slice(-5).toUpperCase()}`, eventId: event._id,
    tickets: scenario.lines, totalTickets: 1, totalAmount: 200, guestName: 'Fixture Purchaser',
  });
  const payment = await Payment.create({ bookingId: booking._id, gateway: 'stripe', amount: booking.totalAmount });
  vi.spyOn(Event, 'findById').mockResolvedValue(event as never);
  return { event, booking, payment };
}

type Fixture = Awaited<ReturnType<typeof seed>>;

function confirm(fixture: Fixture, session: ClientSession, booking: IBooking = fixture.booking, payment: IPayment = fixture.payment) {
  const seatIds = booking.tickets.flatMap(line => line.seats ?? []).map(seat => seat.seatId);
  return PaymentBookingService.confirmBooking(booking, payment, session, fixture.event, seatIds, false);
}

function readIssuedTickets(bookingId: Types.ObjectId) {
  return Ticket.find({ bookingId }).select('-_id -__v -createdAt -updatedAt').sort({ ticketId: 1 }).lean();
}

describe('synchronous and worker ticket issuance', () => {
  beforeAll(async () => {
    await mongoose.connect(mongoUri, { dbName, serverSelectionTimeoutMS: 5_000 });
    await Promise.all([Booking.init(), Payment.init(), Ticket.init(), Notification.init(), UserModel.init()]);
  });

  afterAll(async () => {
    try {
      if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });

  beforeEach(() => {
    config.ENABLE_ASYNC_CHECKOUT = false;
    // Keep capacity allocation and delivery outside this ticket-write comparison.
    vi.spyOn(PaymentInventoryService, 'allocateSeats').mockResolvedValue(undefined);
    vi.spyOn(PaymentInventoryService, 'allocateEventCapacity').mockResolvedValue(null);
    vi.spyOn(ReservationService, 'transitionForBooking').mockResolvedValue(0);
    vi.spyOn(QueueService, 'enqueue').mockResolvedValue(undefined);
  });

  afterEach(() => vi.restoreAllMocks());

  it.each(cases)('persists the same ticket fields and count for $name', async (scenario) => {
    const fixture = await seed(scenario);
    const bookingId = fixture.booking._id as Types.ObjectId;
    const session = await mongoose.startSession();
    try {
      const synchronous = await confirm(fixture, session);
      expect(synchronous.success).toBe(true);
      expect(synchronous.generatedTickets).toHaveLength(scenario.issuedTiers.length);
      expect((await Booking.findById(bookingId))?.totalTickets).toBe(scenario.issuedTiers.length);
      const storedSync = await readIssuedTickets(bookingId);
      const expected = scenario.issuedTiers.map((tier, index) => {
        const ticketId = `TKT-${fixture.booking.bookingId}-${String(index + 1).padStart(3, '0')}`;
        const seat = scenario.seats[index];
        return {
          ticketId, bookingId, eventId: fixture.event._id, tier: tier.tier, tierName: tier.name,
          admits: 1, qrCode: ticketId, qrCodeImage: `/api/public/tickets/${ticketId}/qr`,
          assignmentStatus: 'unassigned', status: 'active',
          ...(seat && { seatId: seat.seatId, row: seat.row, seatNumber: seat.number, section: seat.section }),
        };
      });
      expect(storedSync).toEqual(expected);

      await Ticket.deleteMany({ bookingId });
      const pendingBooking = await Booking.findByIdAndUpdate(bookingId,
        { $set: { status: BookingStatus.AWAITING_PAYMENT, totalTickets: 1 } }, { new: true }).orFail();
      const pendingPayment = await Payment.findByIdAndUpdate(fixture.payment._id,
        { $set: { status: PaymentStatus.PENDING } }, { new: true }).orFail();
      config.ENABLE_ASYNC_CHECKOUT = true;

      const deferred = await confirm(fixture, session, pendingBooking, pendingPayment);
      expect(deferred.success).toBe(true);
      expect(deferred.generatedTickets).toEqual([]);
      expect(await Ticket.countDocuments({ bookingId })).toBe(0);
      await processBookingConfirm(bookingId.toString());
      expect(await readIssuedTickets(bookingId)).toEqual(storedSync);
      expect((await Booking.findById(bookingId))?.totalTickets).toBe(scenario.issuedTiers.length);
      expect(QueueService.enqueue).toHaveBeenCalledWith(getQueueName('pdf-queue'), 'pdf:generate', {
        bookingId: bookingId.toString(), eventId: fixture.event._id.toString(),
        recipientEmail: undefined, guestName: 'Fixture Purchaser',
      }, `pdf:generate:${bookingId}`);
    } finally {
      await session.endSession();
    }
  });

  it('replays a worker job without changing ticket identity, scan state, or assignment', async () => {
    const { booking } = await seed(cases[1]);
    const bookingId = booking._id as Types.ObjectId;
    await Booking.updateOne({ _id: bookingId }, { $set: { status: BookingStatus.CONFIRMED } });
    await processBookingConfirm(bookingId.toString());
    const firstTicket = await Ticket.findOne({ bookingId }).sort({ ticketId: 1 }).orFail();
    await Ticket.updateOne({ _id: firstTicket._id }, {
      $set: { scannedAt: new Date('2026-01-01'), assignmentStatus: 'claimed', attendeeUserId: new Types.ObjectId() },
    });
    const beforeReplay = await Ticket.find({ bookingId }).select('-updatedAt').sort({ ticketId: 1 }).lean();

    await processBookingConfirm(bookingId.toString());

    expect(await Ticket.find({ bookingId }).select('-updatedAt').sort({ ticketId: 1 }).lean()).toEqual(beforeReplay);
    const jobIds = vi.mocked(QueueService.enqueue).mock.calls.map(([, , , jobId]) => jobId);
    expect(jobIds).toEqual([`pdf:generate:${bookingId}`, `pdf:generate:${bookingId}`]);
  });

  it.runIf(replicaSet)('rolls back the first ticket and confirmation when the second ticket write fails', async () => {
    const fixture = await seed(cases[1]);
    const bookingId = fixture.booking._id as Types.ObjectId;
    const fault = new Error('second ticket write failed');
    const upsert = Ticket.findOneAndUpdate.bind(Ticket);
    vi.spyOn(Ticket, 'findOneAndUpdate')
      .mockImplementationOnce((filter, update, options) => upsert(filter, update, options))
      .mockImplementationOnce(async (_filter, _update, options) => {
        expect(options?.session).toBeDefined();
        expect(await Ticket.countDocuments({ bookingId }).session(options!.session!)).toBe(1);
        throw fault;
      });

    await expect(runInTransaction((session) => {
      if (!session) throw new Error('The rollback fixture requires a MongoDB transaction');
      return confirm(fixture, session);
    })).rejects.toBe(fault);

    expect(await Ticket.countDocuments({ bookingId })).toBe(0);
    expect((await Booking.findById(bookingId))?.status).toBe(BookingStatus.AWAITING_PAYMENT);
    expect((await Booking.findById(bookingId))?.totalTickets).toBe(1);
    expect((await Payment.findById(fixture.payment._id))?.status).toBe(PaymentStatus.PENDING);
    expect(await Notification.countDocuments({ bookingId })).toBe(0);
    expect(QueueService.enqueue).not.toHaveBeenCalled();
  });
});
