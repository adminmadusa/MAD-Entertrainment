import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';

import { PAYMENT_VERIFICATION_FIELD_GROUPS, verifyPaymentSchema } from '../validations/payment.validation';

export function registerPaymentVerificationOpenApi(registry: OpenAPIRegistry): void {
  // The generator cannot infer the conditional requirements from Zod's refine callback.
  const schema = registry.register('PaymentVerificationInput', verifyPaymentSchema.openapi({
    anyOf: PAYMENT_VERIFICATION_FIELD_GROUPS.map((fields) => ({
      required: [...fields],
      properties: Object.fromEntries(fields.map((field) => [field, { type: 'string' as const, minLength: 1 }])),
    })),
  }));

  registry.registerPath({
    method: 'post',
    path: '/api/payments/verify',
    summary: 'Verify a booking payment',
    description: 'Supply the booking reference and either a Stripe PaymentIntent ID or all three Razorpay verification fields.',
    request: {
      body: {
        required: true,
        content: {
          'application/json': {
            schema,
            examples: {
              stripe: {
                summary: 'Stripe PaymentIntent',
                value: { bookingId: 'MAD-2026-ABCDE', paymentIntentId: 'pi_example' },
              },
              razorpay: {
                summary: 'Razorpay verification',
                value: {
                  bookingId: 'MAD-2026-ABCDE',
                  razorpay_order_id: 'order_example',
                  razorpay_payment_id: 'pay_example',
                  razorpay_signature: 'example_signature',
                },
              },
            },
          },
        },
      },
    },
    responses: {
      200: { description: 'Payment verified and booking returned' },
      400: { description: 'Invalid verification request or payment details' },
    },
  });
}
