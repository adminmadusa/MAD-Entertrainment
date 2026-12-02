// Must be imported before any schema module: see zod-openapi-extension.ts.
import './zod-openapi-extension';

import { OpenAPIRegistry, OpenApiGeneratorV3 } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';

import {
  checkoutSchema,
  adminDlqRetrySchema,
  addGalleryItemsSchema,
  updateGallerySettingsSchema,
} from '@mad/validations';

import { registerBookingHealthOpenApi } from './booking-health.openapi';
import { registerPaymentVerificationOpenApi } from './payment-verification.openapi';

export const registry = new OpenAPIRegistry();

// ─── Register Shared Schemas ─────────────────────────────────
registry.register('CheckoutInput', checkoutSchema);
registry.register('AdminDlqRetryInput', adminDlqRetrySchema);
registry.register('AddGalleryItemsInput', addGalleryItemsSchema);
registry.register('UpdateGallerySettingsInput', updateGallerySettingsSchema);

// ─── Register REST API Routes ────────────────────────────────

registerBookingHealthOpenApi(registry);

// 2. Booking Session
registry.registerPath({
  method: 'get',
  path: '/api/bookings/session',
  summary: 'Retrieve cryptographic booking session',
  description: 'Generates a secure UUID session ID and signs it inside a JWT session token to grant transient seat booking authorization.',
  responses: {
    200: {
      description: 'Transient session token created successfully',
      content: {
        'application/json': {
          schema: z.object({
            success: z.boolean(),
            data: z.object({
              token: z.string(),
              sessionId: z.string(),
            }),
          }),
        },
      },
    },
  },
});

// 5. Verify Gateway Payment
registerPaymentVerificationOpenApi(registry);

// 6. Diagnostics Reports
registry.registerPath({
  method: 'get',
  path: '/api/admin/diagnostics/system',
  summary: 'Get system real-time telemetry metrics',
  description: 'Returns real-time connection counters, Redis connection status, oldest waiting BullMQ job ages, and dead-letter queue backlogs.',
  responses: {
    200: {
      description: 'Telemetry report compiled',
    },
    401: { description: 'Unauthorized — Admin credentials required' },
  },
});

// 7. Bulk DLQ Re-enqueue Recovery
registry.registerPath({
  method: 'post',
  path: '/api/admin/diagnostics/dlq/retry-all',
  summary: 'Bulk retry dead letter queue jobs',
  description: 'Re-queues up to 500 dead-letter queue records and removes them from the DLQ logging database upon success.',
  responses: {
    200: {
      description: 'Bulk recovery executed',
      content: {
        'application/json': {
          schema: z.object({
            success: z.boolean(),
            data: z.object({
              successCount: z.number(),
              failedCount: z.number(),
            }),
          }),
        },
      },
    },
    401: { description: 'Unauthorized' },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/events/{slug}/gallery',
  summary: 'Get public event gallery',
  description: 'Returns only PUBLIC items and published gallery settings.',
  request: {
    params: z.object({
      slug: z.string()
    })
  },
  responses: {
    200: { description: 'Success' },
    404: { description: 'Not found or not published' }
  }
});

registry.registerPath({
  method: 'get',
  path: '/api/admin/events/{eventId}/gallery',
  summary: 'Admin: Get event gallery',
  description: 'Returns all items (public/private) and gallery settings.',
  request: { params: z.object({ eventId: z.string() }) },
  responses: { 200: { description: 'Success' } }
});

registry.registerPath({
  method: 'post',
  path: '/api/admin/events/{eventId}/gallery/items',
  summary: 'Admin: Add gallery items',
  request: {
    params: z.object({ eventId: z.string() }),
    body: {
      content: { 'application/json': { schema: addGalleryItemsSchema } }
    }
  },
  responses: { 200: { description: 'Success' } }
});

registry.registerPath({
  method: 'patch',
  path: '/api/admin/events/{eventId}/gallery/settings',
  summary: 'Admin: Update gallery settings',
  request: {
    params: z.object({ eventId: z.string() }),
    body: {
      content: { 'application/json': { schema: updateGallerySettingsSchema } }
    }
  },
  responses: { 200: { description: 'Success' } }
});

export function generateOpenApiDocument(): any {
  const generator = new OpenApiGeneratorV3(registry.definitions);

  return generator.generateDocument({
    openapi: '3.0.0',
    info: {
      version: '1.0.0',
      title: 'MAD Entertainment - Operational API Spec',
      description: 'Production-ready, highly observable and resilient transactional API specification for seat layouts, ticketing, payments, and background worker queues.',
    },
    servers: [{ url: '/' }],
  });
}
