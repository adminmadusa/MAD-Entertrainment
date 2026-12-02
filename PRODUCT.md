# Product requirements

- **Owner**: Product Owner
- **Status**: Active
- **Version**: 1.0
- **Review Cycle**: Ongoing
- **Last Updated**: 2026-12-02

Related Documents:
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [DESIGN.md](DESIGN.md)

## Customer experience

Customers discover public events, book eligible ticket tiers or seats, pay, and access issued tickets. Published galleries show public media only for eligible public events. The server owns event lifecycle, visibility, booking and gallery capability decisions. Clients render the canonical response. Event discovery defaults to active events. The [event service](apps/server/src/services/public/event.service.ts) owns lifecycle sorting, recommended events, and public visibility. A gallery mutation must satisfy the server-provided event capabilities.

## Booking and payments

The server owns availability, pricing, taxes, discounts and temporary seat locks. Revalidate ownership and availability on booking and payment operations. Confirm payment through the authorized provider flow before issuing tickets, and preserve confirmation idempotency. See the [booking and payment flows](ARCHITECTURE.md#6-system-data-flows) and the [coupon ownership decision](docs/decisions/ADR-017-coupon-pricing-and-redemption-ownership.md).

## Refunds

An admin can request refunds for selected tickets or the entire eligible booking. The server validates the selected tickets, prevents duplicate active requests, and applies the three-hour approval window. Scanned tickets require the approved override path and justification. Preserve partial refund accounting and provider reconciliation as described in the [admin refund decision](docs/decisions/ADR-010-admin-refund-decomposition.md).

## Published policies

Public customer commitments live in [legal content](apps/web/src/content/legal/). Preserve the registered URLs and obtain owner review for wording changes.
