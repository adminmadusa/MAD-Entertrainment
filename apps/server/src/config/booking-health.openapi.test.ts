import { describe, expect, it } from 'vitest';

import { generateOpenApiDocument } from './openapi';
import { BOOKING_REFERENCE_REGEX } from '@mad/shared';
import { reserveTicketsSchema } from '@mad/validations';

import { bookingReferenceParamSchema } from '../validations/payment.validation';

const doc = generateOpenApiDocument();

describe('published booking and health OpenAPI contracts', () => {
  it('publishes the live reserve body and both credential options for booking creation', () => {
    const operation = doc.paths['/api/bookings'].post;
    const schema = doc.components.schemas.ReserveTicketsInput;
    const reserve = { eventId: '507f1f77bcf86cd799439011', tickets: [{ tier: 'general', quantity: 1 }] };

    expect(reserveTicketsSchema.safeParse(reserve).success).toBe(true);
    expect(reserveTicketsSchema.safeParse({ ...reserve, guestEmail: 'guest@example.com' }).success).toBe(false);
    expect(operation.requestBody).toMatchObject({
      required: true,
      content: { 'application/json': { schema: { $ref: '#/components/schemas/ReserveTicketsInput' } } },
    });
    expect(schema.required).toEqual(['eventId', 'tickets']);
    expect(schema.additionalProperties).toBe(false);
    expect(Object.keys(schema.properties)).toEqual(['eventId', 'tickets', 'couponCode']);
    expect(operation.security).toEqual([{ BookingBearer: [] }, { LegacyBookingSession: [] }]);
    expect(doc.components.securitySchemes).toMatchObject({
      BookingBearer: { type: 'http', scheme: 'bearer' },
      LegacyBookingSession: { type: 'apiKey', in: 'header', name: 'x-session-id' },
    });
  });

  it('documents distinct new and reused booking statuses with the same success body', () => {
    const { responses } = doc.paths['/api/bookings'].post;
    const responseSchema = doc.components.schemas.BookingReservationResponse;

    for (const [status, headerValue] of [[200, 'Reused'], [201, 'New']] as const) {
      expect(responses[status]).toMatchObject({
        headers: { 'X-Booking-Idempotency': { required: true, schema: { enum: [headerValue] } } },
        content: { 'application/json': { schema: { $ref: '#/components/schemas/BookingReservationResponse' } } },
      });
    }
    expect(responseSchema.required).toEqual(['success', 'message', 'data']);
    expect(responseSchema.properties.success.enum).toEqual([true]);
    expect(responseSchema.properties.data.properties).toHaveProperty('bookingId.pattern', BOOKING_REFERENCE_REGEX.source);
    expect(Object.keys(responses)).toEqual(['200', '201', '400', '401', '403', '404', '409', '422', '429', '500']);
    expect(responses[400].content['application/json'].schema.properties).toHaveProperty('errors');
  });

  it('publishes the booking reference validator and the booking/tickets/readiness response', () => {
    const operation = doc.paths['/api/bookings/{bookingId}'].get;
    const schema = operation.responses[200].content['application/json'].schema;
    const data = schema.properties.data;

    expect(bookingReferenceParamSchema.safeParse({ bookingId: 'MAD-2026-ABCDE' }).success).toBe(true);
    expect(bookingReferenceParamSchema.safeParse({ bookingId: '507f1f77bcf86cd799439011' }).success).toBe(false);
    expect(operation.parameters).toEqual([expect.objectContaining({
      name: 'bookingId', in: 'path', required: true,
      schema: { type: 'string', pattern: BOOKING_REFERENCE_REGEX.source, maxLength: 20 },
    })]);
    expect(operation.security).toEqual([{ BookingBearer: [] }]);
    expect(schema.required).toEqual(['success', 'message', 'data']);
    expect(data.required).toEqual(['booking', 'tickets', 'ticketsReady']);
    expect(data.properties.booking.properties.eventId).toMatchObject({ type: 'object', nullable: true });
    expect(data.properties.booking.properties.paymentId).toMatchObject({ type: 'object', nullable: true });
    expect(data.properties.ticketsReady.type).toBe('boolean');
    expect(data.properties.tickets.items.required).not.toContain('qrCode');
    expect(data.properties.tickets.items.required).not.toContain('qrCodeImage');
    expect(Object.keys(operation.responses)).toEqual(['200', '400', '403', '404', '429', '500']);
  });

  it.each([[200, ['healthy', 'degraded']], [503, ['unhealthy']]])(
    'publishes the live health body for %i', (status, states) => {
      const { responses } = doc.paths['/api/health'].get;
      const schema = responses[status].content['application/json'].schema;

      expect(Object.keys(responses)).toEqual(['200', '403', '429', '500', '503']);
      expect([...schema.required].sort()).toEqual(['database', 'email', 'redis', 'status', 'timestamp']);
      expect(Object.keys(schema.properties).sort()).toEqual([...schema.required].sort());
      expect(schema.properties.status.enum).toEqual(states);
      expect(schema.properties.email.enum).toEqual(['up', 'down']);
      expect(schema.properties.timestamp).toMatchObject({ type: 'string', format: 'date-time' });
      const infrastructureStates = status === 200 ? ['up'] : ['up', 'down'];
      expect(schema.properties.database.enum).toEqual(infrastructureStates);
      expect(schema.properties.redis.enum).toEqual(infrastructureStates);
    }
  );
});
