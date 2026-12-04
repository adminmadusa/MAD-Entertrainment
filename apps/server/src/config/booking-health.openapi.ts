import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';

import { BookingStatus, PaymentStatus, TicketTier } from '@mad/shared';
import { objectIdSchema, reserveTicketsSchema, ticketAvailabilitySchema } from '@mad/validations';

import { bookingReferenceParamSchema } from '../validations/payment.validation';

// The controllers return serialized model records. Keep room for existing fields and optional populated data.
const bookingSchema = z.looseObject({
  ticketAvailability: ticketAvailabilitySchema.optional(),
  _id: objectIdSchema,
  bookingId: bookingReferenceParamSchema.shape.bookingId,
  eventId: objectIdSchema,
  userId: objectIdSchema.optional(),
  paymentId: objectIdSchema.optional(),
  guestName: z.string().optional(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  guestEmail: z.string().optional(),
  guestPhone: z.string().optional(),
  status: z.enum(BookingStatus),
  tickets: z.array(z.looseObject({
    tier: z.enum(TicketTier),
    tierName: z.string(),
    quantity: z.int(),
    pricePerTicket: z.number(),
    subtotal: z.number(),
    seats: z.array(z.looseObject({
      seatId: z.string(), row: z.string(), number: z.number(), section: z.string().optional(),
    })).optional(),
  })),
  totalTickets: z.int(),
  subtotal: z.number(),
  convenienceFee: z.number(),
  gst: z.number(),
  discount: z.number(),
  totalAmount: z.number(),
  currency: z.string(),
  countryCode: z.string().optional(),
  taxLabel: z.string().optional(),
  taxPercentage: z.number().optional(),
  locale: z.string().optional(),
  couponCode: z.string().optional(),
  reservationIds: z.array(z.string()).optional(),
  expiresAt: z.iso.datetime().optional(),
  logicalExpiresAt: z.iso.datetime().optional(),
  confirmedAt: z.iso.datetime().optional(),
  bookingVersion: z.int(),
});

const bookingLookupSchema = bookingSchema.extend({
  eventId: z.looseObject({
    _id: objectIdSchema,
    title: z.string(),
    startDate: z.iso.datetime(),
  }).nullable(),
  paymentId: z.looseObject({
    _id: objectIdSchema,
    gateway: z.enum(['stripe', 'razorpay', 'free']),
    status: z.enum(PaymentStatus),
    amount: z.number(),
  }).nullish(),
});

const ticketSchema = z.looseObject({
  _id: objectIdSchema,
  ticketId: z.string(),
  bookingId: objectIdSchema,
  eventId: objectIdSchema,
  tier: z.enum(TicketTier),
  tierName: z.string(),
  status: z.literal('active'),
  admits: z.int().optional(),
  seatId: z.string().optional(),
  row: z.string().optional(),
  seatNumber: z.number().optional(),
  section: z.string().optional(),
  assignmentStatus: z.enum(['unassigned', 'pending', 'claimed']).optional(),
  qrCode: z.string().optional().describe('Omitted for tickets with pending or claimed assignments.'),
  qrCodeImage: z.string().optional().describe('Omitted for tickets with pending or claimed assignments.'),
});

const successEnvelope = z.object({ success: z.literal(true), message: z.string() });
const errorEnvelope = z.object({
  success: z.literal(false),
  message: z.string(),
  error: z.string().optional(),
  errors: z.record(z.string(), z.array(z.string())).optional(),
  retryable: z.boolean().optional(),
  retryAfter: z.number().optional(),
  stack: z.string().optional().describe('Present only for unexpected errors outside production.'),
});

function errorResponse(description: string) {
  return { description, content: { 'application/json': { schema: errorEnvelope } } };
}

const rateLimited = errorResponse('Too many requests.');
const rejectedRequest = errorResponse('The request was denied by API access controls.');
const unexpected = errorResponse('An unexpected error occurred.');

export function registerBookingHealthOpenApi(registry: OpenAPIRegistry): void {
  registry.registerComponent('securitySchemes', 'BookingBearer', {
    type: 'http', scheme: 'bearer', bearerFormat: 'JWT',
    description: 'Customer access token or guest booking session token.',
  });
  registry.registerComponent('securitySchemes', 'LegacyBookingSession', {
    type: 'apiKey', in: 'header', name: 'x-session-id',
    description: 'Legacy guest session identifier accepted by booking creation.',
  });

  const reserveInput = registry.register('ReserveTicketsInput', reserveTicketsSchema);
  const bookingResponse = registry.register('BookingReservationResponse', successEnvelope.extend({ data: bookingSchema }));

  registry.registerPath({
    method: 'post',
    path: '/api/bookings',
    summary: 'Reserve tickets for checkout',
    description: 'Creates or reuses a pending booking. Submit each ticket tier once. Coupon codes are trimmed and converted to uppercase.',
    security: [{ BookingBearer: [] }, { LegacyBookingSession: [] }],
    request: {
      body: { required: true, content: { 'application/json': { schema: reserveInput } } },
    },
    responses: {
      200: {
        description: 'An existing booking with the same selection was reused.',
        headers: { 'X-Booking-Idempotency': { required: true, schema: { type: 'string', enum: ['Reused'] } } },
        content: { 'application/json': { schema: bookingResponse } },
      },
      201: {
        description: 'A new pending booking was created.',
        headers: { 'X-Booking-Idempotency': { required: true, schema: { type: 'string', enum: ['New'] } } },
        content: { 'application/json': { schema: bookingResponse } },
      },
      400: errorResponse('Invalid request, unavailable capacity, or invalid coupon or seat selection.'),
      401: errorResponse('Authentication or a guest booking session is required.'),
      403: rejectedRequest,
      404: errorResponse('Event not found or not published.'),
      409: errorResponse('A seat reservation or concurrent booking conflicts with this request.'),
      422: errorResponse('Booking data failed persistence validation.'),
      429: rateLimited,
      500: unexpected,
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/bookings/{bookingId}',
    summary: 'Retrieve a booking and its active tickets',
    description: 'Access requires booking ownership or an eligible guest booking session.',
    security: [{ BookingBearer: [] }],
    request: { params: bookingReferenceParamSchema },
    responses: {
      200: {
        description: 'The booking and any issued active tickets.',
        content: { 'application/json': { schema: successEnvelope.extend({
          data: z.object({ booking: bookingLookupSchema, tickets: z.array(ticketSchema), ticketsReady: z.boolean() }),
        }) } },
      },
      400: errorResponse('Invalid booking reference format. Use MAD-YYYY-XXXXX.'),
      403: errorResponse('Request denied, booking access denied, or email verification is required.'),
      404: errorResponse('Booking not found.'),
      429: rateLimited,
      500: unexpected,
    },
  });

  const dependencyState = z.enum(['up', 'down']);
  const healthSchema = z.object({
    database: dependencyState,
    redis: dependencyState,
    email: dependencyState,
    timestamp: z.iso.datetime(),
  });

  registry.registerPath({
    method: 'get',
    path: '/api/health',
    summary: 'Report the status of MongoDB, Redis, and email',
    responses: {
      200: {
        description: 'MongoDB and Redis are up. If email is down, overall status is degraded.',
        content: { 'application/json': { schema: healthSchema.extend({
          status: z.enum(['healthy', 'degraded']), database: z.literal('up'), redis: z.literal('up'),
        }) } },
      },
      503: {
        description: 'MongoDB, Redis, or both are down.',
        content: { 'application/json': { schema: healthSchema.extend({ status: z.literal('unhealthy') }) } },
      },
      403: rejectedRequest,
      429: rateLimited,
      500: unexpected,
    },
  });
}
