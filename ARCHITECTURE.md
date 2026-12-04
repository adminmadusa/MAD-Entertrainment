# MAD Entertrainment — Monorepo Architecture & Standards

- **Status**: Active
- **Version**: 1.0
- **Owner**: Repository Architecture
- **Review Cycle**: Bi-annual
- **Last Updated**: 2026-12-02
- **Last Reviewed**: 2026-12-02

Supersedes:
- `docs/architecture/governance.md` (Deleted)

Related Documents:
- [README.md](README.md)
- [GOVERNANCE.md](GOVERNANCE.md)
- [AGENTS.md](AGENTS.md)
- [OPERATIONS.md](OPERATIONS.md)
- [OPERATIONS.md](OPERATIONS.md#2-environment-matrix)
- [ARCHITECTURE.md](ARCHITECTURE.md#api-contracts)
- [decisions/README.md](GOVERNANCE.md#architecture-decisions)
- [CHANGELOG.md](CHANGELOG.md)

---

## 1. Executive Overview

### Business Purpose
MAD Entertrainment is a unified event management and ticketing platform. It provides public customer-facing ticket purchasing, real-time ticket scanning, and an administrative dashboard for event operations, bookings, refunds, and diagnostic monitoring.

### Platform Overview
The system is built as a TypeScript monorepo, deploying serverless Next.js frontends to Vercel and a stateful Express API server to Render, backed by MongoDB Atlas (database), Redis (caching and queues), and Cloudinary (assets).

### Architectural Philosophy
We prioritize **deterministic build compilation**, **decoupled side-effects**, and **infrastructure-independent static verification** of the codebase.

---

## Package boundaries

### Monorepo topology

### Current Implementation
The repository is managed as a pnpm monorepo using Turborepo for build orchestration. The file system structure contains two primary directories:
- `apps/`: Houses target application services (`server`, `web`, `admin`).
- `packages/`: Houses five shared application libraries and the `@esparex/governance-cli` developer tool.

*Evidence*:
- Root `pnpm-workspace.yaml` resolves workspace projects within `apps/*` and `packages/*`.
- Root `tsconfig.base.json` configures path mappings (`@mad/shared`, `@mad/types`, etc.) pointing to `./packages/*/src`.

### Repository Standard
All package references must follow a strict top-down dependency direction:
- **Apps** are allowed to import from any **Package**.
- **Packages** are allowed to import from packages lower in the dependency graph (e.g. `@mad/utils` imports from `@mad/types`), but must **never** import from `apps/` or create circular references.
- All workspace package imports must be declared in package manifests using `workspace:*` dependencies.

---

## 3. Package Responsibilities

### Current Implementation

| Workspace | Responsibility | Workspace dependencies |
| :--- | :--- | :--- |
| `@mad/shared` | Domain enums such as `BookingStatus` and `EventStatus`, query keys, event capabilities, and shared utilities | None |
| `@mad/types` | Shared TypeScript contracts for auth, events, bookings, scanners, and admin features | `@mad/shared` |
| `@mad/ui` | Reusable React primitives, composites, layouts, and design tokens | `@mad/types` |
| `@mad/utils` | Date, image, and JWT utilities | `@mad/types` |
| `@mad/validations` | Zod schemas and normalizers for shared inputs | `@mad/shared`, `@mad/types` |
| `@esparex/governance-cli` | Developer commands for repository status, PRs, backlog, and releases | None |

The workspace manifests under `packages/*/package.json` declare dependencies. The root `package.json` invokes the governance CLI for developer commands. Each application declares its workspace dependencies in its own manifest.

### Repository Standard

The [workspace dependency policy](GOVERNANCE.md) defines allowed imports and framework boundaries.

#### Shared Contract vs. Internal Schema Boundary
To preserve clean package boundaries and prevent unnecessary abstraction churn, data contracts are governed by strict localization:
- **Shared Contracts (`@mad/shared`, `@mad/types`, `@mad/validations`)**:
  - API request payloads and response DTOs communicated across applications and services.
  - Shared domain enums (e.g. `BookingStatus`, `EventStatus`) and canonical query keys.
  - Cross-boundary input validation schemas consumed by both frontend forms and backend controllers.
- **Internal Schemas (Strictly Localized)**:
  - Database document models and Mongoose schemas (must reside exclusively under `apps/server/src/models/`).
  - Route-specific internal input parsing, middleware context interfaces, and controller-internal helper types.
  - Application-internal state models (e.g. Next.js page state, admin UI filter state).
- **Consolidation Principle**:
  Do not forcibly move internal models into shared packages. Only consolidate when a business rule truly overlaps across client and server boundaries. Before consolidating, verify that normalization behavior (trimming, case sensitivity, default values, error messages) is 100% identical.

---

## 4. Runtime Architecture

### Current Implementation
The runtime stack consists of:
- **Frontend App**: Next.js 15 customer portal (`apps/web`) and dashboard panel (`apps/admin`) running in serverless runtimes.
- **Backend API**: Node.js Express server (`apps/server`) running inside a stateful container, serving JSON APIs and Socket.IO websockets.
- **Primary Datastore**: MongoDB Atlas.
- **Cache & Message Broker**: Redis, supporting cache, rate limits, seat locks, and BullMQ queues.
- **Background Workers**: The API process starts BullMQ booking, email, and PDF workers, plus consistency and event lifecycle workers.
- **External CDNs & APIs**: Cloudinary for asset storage, Razorpay and Stripe for payments, and SMTP for transactional email.

*Evidence*:
- `apps/server/package.json` imports `bullmq`, `mongoose`, `cloudinary`, `socket.io`.
- `apps/server/src/server.ts` connects to Mongoose and Redis before bootstrapping the Express application.

### Application entry points

| Surface | Entry points | Responsibilities |
| :--- | :--- | :--- |
| Public web | `apps/web/src/app/layout.tsx`, `apps/web/src/providers/index.tsx`, `apps/web/src/lib/api/client.ts` | Next.js App Router pages, customer session and auth modal, React Query, browser API calls. Server-rendered event pages use `apps/web/src/lib/api/server.service.ts`. |
| Admin web | `apps/admin/src/app/layout.tsx`, `apps/admin/src/components/AdminShell.tsx`, `apps/admin/src/providers/AdminAuthProvider.tsx`, `apps/admin/src/lib/api/client.ts` | Admin session and page access, React Query, admin API calls. Express enforces authorization. |
| Express API | `apps/server/src/server.ts`, `apps/server/src/app.ts`, `apps/server/src/routes/index.ts` | Bootstrap MongoDB, Redis, Socket.IO, and workers. Mount shared middleware and public/admin routers under `/api`. Route middleware applies authentication, authorization, and validation. Controllers delegate domain work to services and pass failures to the API error handler. |

Socket.IO handlers call `BookingAccessService` directly for booking room ownership checks. Booking and reservation services publish updates through `apps/server/src/config/socket.ts`.

### Repository Standard
- **Connection Isolation**: All connections to external infrastructure (MongoDB, Redis, Stripe) must be established at server startup in `server.ts`. The Express application configuration in `app.ts` must remain side-effect-free to facilitate isolated testing.
- **Queue Separation**: Asynchronous work must be enqueued via `QueueService` rather than executed directly within HTTP request cycles.

---

## 5. Deployment Architecture

### Current Implementation
Services are deployed to separate cloud providers based on type:
- **Client Applications**: `@mad/web` and `@mad/admin` are deployed to **Vercel** serverless runtimes.
- **API Server**: `@mad/server` is deployed to **Render** as a Node.js web service.
- **API proxy**: Browser clients use relative `/api/*` URLs. The app-level rewrite resolver, `resolveApiRewriteDestination` in `@mad/shared`, uses `NEXT_PUBLIC_API_URL` or the local API fallback. See the [Operations environment matrix](OPERATIONS.md#2-environment-matrix) for active domains and Preview limitations.

*Evidence*:
- `apps/web/next.config.ts` and `apps/admin/next.config.ts` call the shared resolver. Root `vercel.json` separately declares a fixed API rewrite.
- Both frontends reached Render on Production and sampled Preview deployments. The Vercel project roots and the effective deployed rewrite source are pending provider-side verification.
- Root `render.yaml` defines the web service deployment for `mad-server` built from the repository root.

```mermaid
graph TD
  Client([Web Browser])
  Client -->|Next.js Web / Admin| Vercel[Vercel Frontend]
  Client -->|API Requests /api/*| Vercel
  Vercel -->|Proxy Rewrite| Render[Render Backend]
  Render --> MongoDB[(MongoDB Atlas)]
  Render --> Redis[(Redis Cache / Queue)]
```

### Repository Standard
- Web and Admin production deployments use `live`. The [Operations environment matrix](OPERATIONS.md#2-environment-matrix) records the observed Vercel deployment branches and environments.

---

## 6. System Data Flows

Routes and DTOs are detailed in [ARCHITECTURE.md](ARCHITECTURE.md#api-contracts). The paths below identify the source entry points and server-side owners.

### Customer and admin authentication

Customer sign-in starts from the public auth UI and uses `apps/web/src/lib/api/public.service.ts`. The Express router in `apps/server/src/routes/public/auth.routes.ts` applies rate limits and shared validators from `@mad/validations` through the server auth validation module. `AuthController` delegates to `AuthService` in `apps/server/src/services/public/auth.service.ts`, which manages user and sign-in records and dispatches OTP email. The controller returns session data and sets refresh and CSRF cookies. Google sign-in enters through `POST /api/auth/google`. The web API client handles session refresh.

```mermaid
sequenceDiagram
  actor Customer
  participant Web as Public web
  participant API as Auth router and controller
  participant Auth as AuthService
  Customer->>Web: Enter email
  Web->>API: POST /api/auth/magic-link
  API->>Auth: Request sign-in code
  Auth-->>Customer: OTP by email
  Customer->>Web: Enter code
  Web->>API: POST /api/auth/verify
  API->>Auth: Verify code
  API-->>Web: Session data and cookies
```

Admin sign-in uses `apps/admin/src/app/login/page.tsx` and `apps/server/src/routes/admin/auth.routes.ts`. `AdminAuthProvider` tracks the UI session. Server routes enforce access with `requireAdmin` and apply `requireRole` where the operation requires specific admin roles. The guards live in `apps/server/src/middleware/auth.middleware.ts`.

### Event discovery, availability, and booking

- Event discovery and detail go from `apps/web/src/app/events/` to `apps/server/src/routes/public/event.routes.ts`. `apps/server/src/controllers/public/event.controller.ts` uses the event cache and `PublicEventService`. `Event` stores venue, ticket tiers, and capacity. `SeatLayout` references the event for assigned seating.
- `EventBookingFlow` renders `TicketSelectionContent`, which calls `publicCreateBooking`. `POST /api/bookings` validates `reserveTicketsSchema` and supports signed-in users and guest sessions. `booking-create.controller.ts` delegates through `PublicBookingService` to `BookingCreationService`.
- The server checks tier availability, pricing, taxes, and coupons in `apps/server/src/services/public/booking/booking-calculation.utils.ts`. For assigned seats, `apps/server/src/sockets/index.ts` checks the MongoDB layout and manages temporary Redis locks. Booking creation checks lock ownership and records the booking and reservations. `ReservationService` owns reservation transitions and capacity release. See `apps/server/src/services/public/booking/booking-expiration.helper.ts` for expiration cleanup.

### Checkout, payment, and ticket issuance

```mermaid
flowchart LR
  Web["CheckoutContent and useCheckoutPaymentFlow"] --> Client["Public API client"]
  Client --> Verify["Payment intent and verification routes"]
  Gateways["Stripe and Razorpay"] --> Hooks["Webhook routes"]
  Verify --> Payment["PaymentService"]
  Hooks --> Payment
  Payment --> Confirm["PaymentBookingService"]
  Confirm --> Mongo["MongoDB booking, payment, and reservation models"]
  Confirm -->|Synchronous checkout| Issue["Booking ticket issuance service"]
  Payment --> Queue["BullMQ booking queue when async checkout is enabled"]
  Queue --> Worker["Booking worker and ticket delivery"]
  Worker --> Issue
  Issue --> Ticket["MongoDB ticket model and booking ticket count"]
```

- The checkout page and event booking overlay share `apps/web/src/components/booking/CheckoutContent.tsx`. `useCheckoutPaymentFlow` uses the public API service to save checkout details and start or verify payment. The booking routes use the shared `checkoutDetailsSchema`. Payment intent and verification routes apply server payment validation and check booking ownership.
- `apps/server/src/routes/public/payment.routes.ts` sends checkout verification and gateway webhooks through payment controllers to `PaymentService`. Signed webhooks and checkout verification have distinct validation steps and converge on shared confirmation logic. Confirmation updates `Booking`, `Payment`, and reservations. `PaymentBookingService` calls [`issueBookingTickets`](apps/server/src/services/public/booking/ticket-issuance.service.ts) within the synchronous transaction before creating the notification. The [booking worker](apps/server/src/workers/booking.worker.ts) calls the same service after confirmation, then enqueues PDF generation. See [ADR-018](docs/decisions/ADR-018-booking-ticket-issuance.md) for the ownership decision.
- `Payment` and `Ticket` reference the booking. `Reservation` links the event to the booking and payment when assigned. Checkout confirmation and ticket history share `getBookingDownloadUrl` in `apps/web/src/lib/api/booking-download.service.ts`. The Web service and booking router use the [shared booking download contract](packages/shared/src/constants/booking-download.constants.ts). The booking router checks access before issuing a one-time token and serves the PDF when the client redeems it.

### Ticket cancellation

The admin cancellation contract distinguishes whole bookings from selected ticket IDs. Admin actions without a refund and approved refunds use the booking lifecycle service for ticket and inventory changes. Selected cancellation keeps the booking confirmed while active tickets remain. Booking lookup and history share the server's ticket availability summary. Cancelled entries contain display metadata and exclude QR payloads.

### Admin operations and background delivery

| Workflow | Source entry points |
| :--- | :--- |
| Event, tier, coupon, and ticket profile management | Admin pages in `apps/admin/src/app/` call the corresponding routes under `apps/server/src/routes/admin/`. Event, tier, coupon, and ticket profile models live under `apps/server/src/models/`. |
| Scanning | `apps/admin/src/app/scanner/page.tsx` calls the admin scanner API. `apps/server/src/routes/admin/scanner.routes.ts` applies admin auth and scanner validation, then the scanner controller and service update the ticket. |
| Refunds | `apps/admin/src/app/refunds/page.tsx` calls `apps/server/src/routes/admin/refund.routes.ts`. The admin refund service coordinates refund processing and gateway-specific services. |
| Notifications | `apps/server/src/services/queue.service.ts` enqueues background work. Email and PDF processing run through `apps/server/src/workers/`. The admin notifications page reads notification records via the admin notifications API. |
| Analytics and diagnostics | Admin dashboard and diagnostics pages use the analytics, diagnostics, and webhook routers mounted by `apps/server/src/routes/index.ts`. |

## 6.1. Event Gallery Data Flow

| Surface | Flow |
| :--- | :--- |
| Admin | `apps/admin/src/app/events/[id]/gallery/page.tsx` → `EventGalleryWorkspace` → `apps/admin/src/lib/api/admin/event-gallery.service.ts` → admin gallery router, controller, and `AdminEventGalleryService`. Asset upload uses the admin upload API and Cloudinary. |
| Public | `apps/web/src/app/events/[slug]/gallery/page.tsx` → `serverGetGallery` → public event router and gallery controller → `PublicEventGalleryService` → `PublicGalleryView`. |
| Data | `apps/server/src/models/event-gallery.schema.ts` stores media items per event. `apps/server/src/models/event-gallery-settings.schema.ts` stores publication settings per event. Both reference `Event` through `eventId`. |

The admin API enforces roles, gallery capacity, and a closed booking state for upload and publication. The server and admin UI use `MAX_EVENT_GALLERY_ITEMS` from `@mad/shared`. Gallery schemas and DTOs use media enums declared in the same package. The public service serves public items from published galleries on publicly visible events. See [Event Gallery contracts](ARCHITECTURE.md#13-event-gallery-contracts) for payloads and [gallery publishing](OPERATIONS.md#11-event-gallery--publishing-workflow) for operator steps.

---

## 7. Build Architecture

### Current Implementation
The project build graph requires shared libraries under `packages/*` to be compiled before application builds can run in `apps/*`.
- **Target Builds**: Production environments use Turborepo filters to compile only the necessary service and its dependency graph.

*Evidence*:
- `turbo.json` defines task pipeline dependencies (`"build": { "dependsOn": ["^build"] }`).
- `render.yaml` scopes its build to `@mad/server` and its dependencies via pnpm filters.

### Repository Standard
- **Clean Build Rule**: The build script of any shared package under `packages/*` must clean previous outputs and cache files before invoking `tsc`:
  ```json
  "build": "rm -rf dist tsconfig.tsbuildinfo && tsc -p tsconfig.json"
  ```
- **Isolated Compiles**: Never run recursive build scripts (`pnpm -r build`) in backend server environments. Build commands must always filter targeting to prevent Next.js frontend compilation.

---

## 8. Ownership Matrix

### Current Implementation
System responsibilities are segregated between frontend (UI Presentation/State) and backend (Business Rules/Datastore):
- **Server Owns (SSOT)**: Authentication credentials, Payment processing, Booking inventory allocations, Pricing rules, Seat constraints, Database access, and background jobs.
- **Client Owns**: Local UI rendering states, React Query cache, local redirection flows, and form validations.

*Evidence*:
- Database access and Mongoose schemas reside exclusively under `apps/server/src/models/`.
- [ADR-001: Booking Ownership](docs/decisions/ADR-001-booking-ownership.md) documents the decision details and consequences.

### Repository Standard
- Frontends must never duplicate backend decisions, calculate ticket pricing, or enforce security role controls locally. The client must query the server and reflect returned data.
- Duplicate business validations are strictly prohibited. The frontend uses `@mad/validations` zod schemas for form feedback, but the server remains the final validation authority.

---

## 9. Coding Standards

### Current Implementation
The repository enforces code standards at three levels:
- **Architectural**: Stateless controllers, isolated middleware rate-limiters, and decoupled application bootstrap.
- **Component**: React components must handle render states and delegate HTTP requests to service layers.
- **Governance**: Automated CI checks.

*Evidence*:
- `apps/server/src/app.ts` mounts the API router and shared middleware.
- Component render states are verified in `apps/admin/src/components/states/`.
- `scripts/ci-governance-check.ts` blocks code containing direct Axios imports in UI directories or Sentry Node imports in Next.js folders.

### Repository Standard
- **Axios Isolation**: Components and pages must never import Axios directly. All HTTP requests must be made via a dedicated service layer file (except files inside `/lib/api/` or service wrapper modules).
- **Render States**: Follow the [UI state requirements](DESIGN.md#data-states) for applicable states and fallbacks.
- **Middleware Rate-Limiters**: Eager rate limiters using Redis stores must be declared as lazy wrappers, initialized inside `server.ts` after Redis is ready.
- **Placeholder Routes**: Backend routes returning `501 Not Implemented` are strictly prohibited in the production branch. Every route registered in Express must have a complete, tested controller implementation or be omitted entirely until ready.
- **No Fake Success & Production Fallback Policy**: Production code must never mask unrecoverable errors with synthetic success payloads or swallow fatal exceptions silently.
  - *Fail-Fast Rule*: Unrecoverable failures, invalid payment authorizations, missing database records, or gateway timeouts must fail fast, return proper HTTP status codes (e.g. 400, 404, 422, 502), and trigger explicit UI error boundaries.
  - *Test Mock Isolation*: Stubs, test doubles, and synthetic responses belong exclusively within test harnesses (`*.test.ts`, `vitest`). They are strictly forbidden from leaking into production runtime execution paths.
- **Compatibility Deprecation Checklist**: The repository maintains necessary compatibility code rather than pursuing a destructive "zero legacy code" crusade. Before retiring or physically deleting any legacy route, adapter, or schema, confirm:
  1. *Zero Active Consumers*: Confirm zero imports across all applications (`apps/web`, `apps/admin`, `apps/server`).
  2. *Client Compatibility Window*: Verify no active in-flight mobile or browser client versions depend on the contract.
  3. *Deprecation Notice Cycle*: Log structured deprecation notices prior to physical deletion.
- **Static Tooling Baseline**: The repository relies on a lean, established CI verification suite (strict TypeScript, ESLint, Vitest, Turbo build, TruffleHog, and the configured code quality validator). Experimental or noisy dead-code/duplicate analyzer tooling must not be introduced prematurely without an established baseline and empirical evidence of an unaddressed gap.

---

## 10. High-Risk Systems

### Current Implementation
High-risk systems are located in isolated directories:
- **Authentication**: JWT signing, OTP validation, and session cookies are located in `apps/server/src/services/public/auth.service.ts`.
- **Payments**: Start with `apps/server/src/services/public/payment.service.ts` for payment verification, confirmation, and webhook handling. Refund processing is coordinated by `apps/server/src/services/admin/refund.service.ts` and `apps/server/src/services/public/payment-refund.service.ts`.
- **Bookings & Locks**: Seat locks start in `apps/server/src/sockets/index.ts`. Reservation ownership is in `apps/server/src/services/reservation.service.ts`, with booking and reservation state in their Mongoose models.

*Evidence*:
- Code folders match high-risk classifications.
- Strict tests are defined (e.g. `payment.production.test.ts` and `refund.service.test.ts`).

### Repository Standard
- **Testing Requirements**: Any change to high-risk files requires complete test coverage, local verification run, and explicit approval before merge.
- **Mock Disablement**: `MOCK_PAYMENTS` must be set to `false` in staging and production environments to prevent bypass vulnerabilities.
- **Secret Hardening**: All JWT secret parameters and cryptographic keys must be defined in `apps/server/src/config/env.ts` with strict Zod validation requiring a minimum length of 32 characters (`z.string().min(32)`) to block weak credentials.
- **Secret Masking**: The audit system and logger must filter out environment variable values containing security keywords (e.g. `SECRET`, `KEY`, `PASSWORD`, `TOKEN`). Raw secret values must never be written to logs or reports.

---

## 11. Extension Guidelines

### Current Implementation
Adding new features, modules, or packages is structured around workspaces:
- Packages are defined in `packages/` and mapped in `tsconfig.base.json`.
- Routes are registered in `/apps/server/src/routes/` and linked in `app.ts`.

*Evidence*:
- Workspace folder configurations and tsconfig path aliases.

### Repository Standard
- **Circular Imports**: The governance audit blocks cross-package cycles and executable cycles through server environment initialization (`VAL-ARC-005`). Internal feature cycles retain their warning classification (`VAL-ARC-005b`).
- **Validation Schema Alignment**: Follow the [contract boundary](#shared-contract-vs-internal-schema-boundary) when adding a schema and document the affected API in [ARCHITECTURE.md](ARCHITECTURE.md#api-contracts).

## API contracts

[Express route registration](apps/server/src/routes/index.ts) defines API families. Its child routers own HTTP methods, paths, authentication, validation, and controller handlers. [OpenAPI registration](apps/server/src/config/openapi.ts) describes the documented subset. Browser clients use relative API calls and the shared rewrite resolver. Web and admin API service modules own their typed calls. Cross-app schemas are maintained in [validations](packages/validations/src/) and response types in [types](packages/types/src/).

The Web and Admin Axios clients use [`createFrontendHttpDefaults`](packages/shared/src/config/frontend-defaults.ts) for the 30-second timeout and JSON headers. Each client owns its authentication interceptors and credential settings.

The [validation middleware](apps/server/src/middleware/validation.middleware.ts) and [route registrations](apps/server/src/routes/) define request validation. Controllers map responses and errors from services. Check middleware and route-specific tests before changing status codes or role requirements. Support active clients through the stated deprecation window in [Governance](GOVERNANCE.md#10-repository-change--deprecation-policy).

Customer sign-in and recovered bookings return the shared customer profile fields, including the verification state and canonical `userId`. Existing sign-in responses also retain the `id` alias. `GET /api/auth/me` adds onboarding status. `PATCH /api/auth/profile` uses the shared profile input schema and returns the current customer profile. Web profile saves update that profile in the existing session, and logout consumes the top-level API result.

Customer booking history and the admin registered-customer detail use the same lookup for owned bookings and unlinked confirmed bookings matching the customer's email. Registered customer booking list, detail, download, and resend check the account's active state. Customer-issued PDF download tokens retain the issuing customer ID so the server can check suspension at redemption. Guest session ownership rules remain in the booking access service.

Profile photo uploads use the shared upload limits. MongoDB only replaces the previously read photo for an active customer. After persistence succeeds, the server removes the old asset. If the replacement fails, the server cleans up the new upload.

The [booking and health OpenAPI registrations](apps/server/src/config/booking-health.openapi.ts) reuse the reserve-tickets and booking-reference validators. Booking creation documents `200` for reuse and `201` for a new booking. Booking lookup accepts the public booking reference and returns the booking, active tickets, and ticket readiness.

Admin event create and update share the [ticketing input schemas](packages/validations/src/admin/event-ticketing.validator.ts) with the event wizard. Event updates require `eventVersion`. Omitted ticket fields preserve the stored configuration. A submitted override array replaces the existing overrides, and an empty array clears them. Submitted custom tiers retain server-owned inventory and unspecified settings for matching tiers.

Event pricing updates preserve omitted fields and accept explicit zero for tax and fees. A `null` convenience fee restores the configured default. A tier inherits event tax when it has no rate override. The [booking pricing service](apps/server/src/services/public/booking/booking-calculation.utils.ts) calculates USD amounts in cents and returns the existing major-unit response fields.

### Health response

[GET /api/health](apps/server/src/routes/health.routes.ts) reports dependency status and a timestamp. HTTP 200 means `healthy` or email-only `degraded`. A database or Redis failure returns HTTP 503 and `unhealthy`.

### 13. Event Gallery Contracts

[Admin routes](apps/server/src/routes/admin/event-gallery.routes.ts) require an authorized admin role. [Shared gallery schemas](packages/validations/src/event-gallery.validator.ts) and [types](packages/types/src/event.types.ts) own accepted inputs and response fields. The [admin controller](apps/server/src/controllers/admin/event-gallery.controller.ts) and [public gallery service](apps/server/src/services/public/event-gallery.service.ts) provide settings and items. Keep the public compatibility alias while clients depend on it. Public gallery responses require an eligible event and published gallery, and exclude private media.

### Payment webhook contracts

[Payment routes](apps/server/src/routes/public/payment.routes.ts) own Stripe and Razorpay verification and webhook endpoints. Preserve signature verification, ownership checks, and idempotent processing. Use the route and service tests when comparing provider behavior.

## Data and integrations

[Server bootstrap](apps/server/src/server.ts) owns connection and worker lifecycle. [Database configuration](apps/server/src/config/database.ts) opens the Mongoose connection with validated runtime settings. Deployment provides the Atlas cluster connection. [Mongoose models](apps/server/src/models/) define collections, references, and indexes, and [migrations](apps/server/src/migrations/) own tracked schema transitions. Booking connects events, reservations, payments, tickets, and refund records. Use the affected models for exact collection names and relationships.

Redis supports queues, cache and seat locks. Payment gateways, Cloudinary, mail transport and observability use validated [environment settings](apps/server/src/config/env.ts). See [Operations](OPERATIONS.md) for mapping hosted environments, access, and recovery.

Environment validation runs before the runtime database and workers start. If production mock payments are enabled, validation reports the rejection to stderr and attempts to report it to Sentry before throwing. Database-backed audit logging depends on validated configuration.
