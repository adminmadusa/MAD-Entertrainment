# MAD Entertrainment — Testing Guide

- **Owner**: QA Owner
- **Status**: Active
- **Version**: 1.0
- **Review Cycle**: Ongoing
- **Last Updated**: 2026-06-25
- **Related Documents:**
  - [README.md](README.md)
  - [REPOSITORY_GOVERNANCE.md](REPOSITORY_GOVERNANCE.md)

---

## Purpose

This document explains how to verify changes safely within the MAD Entertrainment repository.

Testing requirements vary by change type. Always run the minimum applicable verification before creating a PR.

---

## Core Verification Commands

Run the commands relevant to the area being modified.

### Web Application

```bash
pnpm --filter @mad/web lint
pnpm --filter @mad/web type-check
pnpm --filter @mad/web build
```

### Admin Application

```bash
pnpm --filter @mad/admin lint
pnpm --filter @mad/admin type-check
pnpm --filter @mad/admin build
```

### Server

```bash
pnpm --filter @mad/server build
```

### Repository-Wide

```bash
pnpm lint
pnpm test
pnpm build
```

---

## Verification Requirements

### UI-Only Changes

Examples:

* Mobile spacing fixes
* Styling updates
* Layout adjustments
* Responsive improvements

Required:

```bash
pnpm --filter @mad/web lint
pnpm --filter @mad/web type-check
pnpm --filter @mad/web build
```

Manual verification required.

---

### Authentication Changes

Examples:

* Login flow
* Registration flow
* OTP flow
* Session handling
* Dashboard access

Required:

```bash
pnpm --filter @mad/web lint
pnpm --filter @mad/web type-check
pnpm --filter @mad/web build
```

Manual verification required.

Test:

* Login
* Logout
* Session persistence
* Protected routes

---

### Payment Changes

Examples:

* Checkout
* Booking confirmation
* Payment verification
* Webhooks

Required:

```bash
pnpm lint
pnpm build
```

Manual verification required.

Test:

* Successful payment
* Failed payment
* Duplicate payment protection
* Booking creation
* Ticket delivery

---

### Backend Changes

Examples:

* Controllers
* Services
* Routes
* Validation

Required:

```bash
pnpm build
```

Verify affected endpoints manually.

---

## Mobile verification

Use the [UI/UX standard](UI_UX_GOVERNANCE.md#2-responsive-design) for required viewports and evidence. For ticketing changes, verify QR readability and ticket access at mobile widths.

## PR verification summary

Record the commands and their results, manual checks, limitations, and rollback in the [pull request template](.github/PULL_REQUEST_TEMPLATE.md).
