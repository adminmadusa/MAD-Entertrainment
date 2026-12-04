import mongoose, { Types } from 'mongoose';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { Booking } from '../../../models/booking.schema';
import { Payment } from '../../../models/payment.schema';
import { Refund } from '../../../models/refund.schema';
import { getBookingsSummary } from './booking-summary.service';

vi.mock('../../../config/env', () => ({ getEnv: () => ({ NODE_ENV: 'test', LOG_LEVEL: 'silent' }) }));
vi.mock('../../cache.service', () => ({
  CacheService: { get: vi.fn().mockResolvedValue(null), set: vi.fn() },
}));

const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const configuredMongo = Boolean(process.env.MONGODB_URI);
const dbName = `mad_booking_revenue_test_${new Types.ObjectId()}`;

beforeAll(async () => {
  if (configuredMongo) await mongoose.connect(mongoUri, { dbName, serverSelectionTimeoutMS: 5_000 });
});

afterAll(async () => {
  if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
  if (configuredMongo) await mongoose.disconnect();
});

it.skipIf(!configuredMongo)('groups captured money and completed refunds by original currency', async () => {
  const usdEvent = new Types.ObjectId();
  const inrEvent = new Types.ObjectId();
  const usdBooking = new Types.ObjectId();
  const inrBooking = new Types.ObjectId();
  const unclassifiedBooking = new Types.ObjectId();
  const inrPayment = new Types.ObjectId();
  await Booking.collection.insertMany([
    { _id: usdBooking, bookingId: 'MAD-2026-CUR01', eventId: usdEvent, currency: 'USD' },
    { _id: inrBooking, bookingId: 'MAD-2026-CUR02', eventId: inrEvent, currency: 'INR' },
    { _id: unclassifiedBooking, bookingId: 'MAD-2026-CUR03', eventId: inrEvent },
  ]);
  await Payment.collection.insertMany([
    { bookingId: usdBooking, currency: ' usd ', amount: 400, status: 'paid' },
    { _id: inrPayment, bookingId: inrBooking, currency: 'INR', amount: 1000, status: 'paid' },
    { bookingId: usdBooking, currency: 'USD', amount: 25, status: 'cancelled', paidAt: new Date() },
    { bookingId: usdBooking, currency: 'USD', amount: 50, status: 'cancelled' },
    { bookingId: unclassifiedBooking, amount: 30, status: 'paid' },
  ]);
  await Refund.collection.insertMany([
    { bookingId: inrBooking, paymentId: inrPayment, currency: 'USD', amount: 200, status: 'completed' },
    { bookingId: inrBooking, paymentId: inrPayment, currency: 'INR', amount: 100, status: 'requested' },
  ]);

  const global = await getBookingsSummary();
  expect(global.revenueByCurrency).toEqual([
    { currency: 'INR', grossRevenue: 1000, refundAmount: 200, netRevenue: 800 },
    { currency: 'USD', grossRevenue: 425, refundAmount: 0, netRevenue: 425 },
  ]);
  expect(global.hasUnclassifiedRevenue).toBe(true);

  const event = await getBookingsSummary(String(usdEvent));
  expect(event.revenueByCurrency).toEqual([
    { currency: 'USD', grossRevenue: 425, refundAmount: 0, netRevenue: 425 },
  ]);
  expect(event.hasUnclassifiedRevenue).toBe(false);
  expect(event.revenue).toBe(425);
});
