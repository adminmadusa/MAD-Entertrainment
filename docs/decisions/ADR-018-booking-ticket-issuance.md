# ADR-018: Booking ticket issuance ownership

## Metadata

- **Status**: Proposed
- **Date**: 2026-12-02
- **Owner**: Repository Architecture
- **Related Documents**:
  - [Checkout, payment, and ticket issuance](../../ARCHITECTURE.md#checkout-payment-and-ticket-issuance)
- **Related GitHub Issues**: [#870](https://github.com/adminmadusa/MAD-Entertrainment/issues/870)

## Context

Synchronous checkout issues tickets inside payment confirmation. Deferred checkout issues them in the booking worker after confirmation commits.

## Problem Statement

Both paths independently repair the booking ticket count, generate ticket IDs, and upsert tickets. Separate implementations can drift on tier counts, seat fields, IDs, and replay behavior.

## Decision

The [booking issuance service](../../apps/server/src/services/public/booking/ticket-issuance.service.ts) owns count repair and ordered, insert-only ticket upserts. Synchronous confirmation supplies its MongoDB session and creates its notification after issuance. The worker supplies the loaded booking and event, then enqueues PDF delivery after issuance succeeds.

## Alternatives Considered

Keeping two writers with parity tests would detect drift while retaining two implementations. Routing synchronous checkout through the worker would change when tickets become available and move ticket writes outside the confirmation transaction.

## Consequences

Both paths use the same ticket rules. A change to issuance now affects both callers and requires parity, replay, and rollback verification.

## Technical & Operational Impact

### Migration Strategy

The extraction uses existing ticket documents, IDs, and indexes. There is no data migration.

### Operational Impact

The payment service retains transaction ownership, and the worker retains retry and PDF job ownership.

### Security Impact

The existing ticket ID and QR formats are preserved. Ticket access and validation remain with their existing handlers.

### Performance Impact

Count repair and ticket writes use the existing queries in their original order.

### Testing Strategy

Run the [persisted parity, replay, and rollback suite](../../apps/server/src/services/public/ticket-issuance-parity.test.ts) against an isolated MongoDB replica set, along with booking, payment, and worker regression tests.

### Rollback Strategy

Revert the extraction PR to restore the two writers. Existing tickets remain compatible.

## Future Considerations

Evaluate changes to delivery or ticket formats independently through the owning contracts.

## References

- [Synchronous confirmation](../../apps/server/src/services/public/payment-booking.service.ts)
- [Deferred booking worker](../../apps/server/src/workers/booking.worker.ts)
