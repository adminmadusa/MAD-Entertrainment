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
- [REPOSITORY_GOVERNANCE.md](REPOSITORY_GOVERNANCE.md)
- [AGENTS.md](AGENTS.md)
- [RUNBOOK.md](RUNBOOK.md)
- [DEPLOYMENT_MAP.md](DEPLOYMENT_MAP.md)
- [API_CONTRACTS.md](API_CONTRACTS.md)
- [decisions/README.md](docs/decisions/README.md)
- [CHANGELOG.md](CHANGELOG.md)

---

## Repository Documentation Hierarchy

Below is the core documentation structure and relationships for MAD Entertrainment:

```text
README.md
│
├── REPOSITORY_GOVERNANCE.md     ← Governance SSOT
├── ARCHITECTURE.md              ← System architecture SSOT
├── DEPLOYMENT_MAP.md            ← Infrastructure & deployment SSOT
├── API_CONTRACTS.md             ← API contract SSOT
├── docs/decisions/README.md     ← Architecture Decision Records (ADRs)
└── RUNBOOK.md                   ← Operational procedures
```

---

## Document Governance

### Architecture Change Policy
This document serves as the canonical Single Source of Truth (SSOT) for the architecture, package boundaries, data flows, and coding standards of the **MAD Entertrainment** platform. Any modifications to the system's structural components must be reflected here.

Update the affected sections when architectural responsibilities, dependencies, shared contracts, or execution flows change. Use the current source to verify implementation details and link to the owning document for API contracts, deployment, and operations. Changes that preserve these boundaries and flows need no architecture update.

Update this reference for changes to:
- Package boundaries
- New workspace packages
- Runtime topology
- Authentication architecture
- Payment architecture
- Deployment topology
- CI/CD flow
- Public API architecture
- Queue architecture
- Shared infrastructure
- Dependency direction
- Repository standards

Changes affecting architecture must not be merged without updating this document and logging the release in [CHANGELOG.md](CHANGELOG.md).

### Architecture Stability Classification
The table below classifies the maturity and stability of the system's components:

| Section | Stability |
| :--- | :--- |
| Monorepo | Stable |
| Runtime | Stable |
| Deployment | Stable |
| Authentication | Stable |
| Payments | Stable |
| Build System | Stable |
| Package Graph | Stable |
| Future Architecture | Experimental |

*Definitions*:
- **Stable**: Production-ready, fully verified, and requires architectural review to modify.
- **Active Development**: Undergoing active updates; backwards compatibility is maintained but schemas may expand.
- **Experimental**: Proof-of-concept or unapproved proposal; subject to change or deletion.
- **Planned**: Approved roadmap items not yet implemented.
- **Deprecated**: Scheduled for removal; should not be used in new code.

---

## 1. Executive Overview

### Business Purpose
MAD Entertrainment is a unified event management and ticketing platform. It provides public customer-facing ticket purchasing, real-time ticket scanning, and an administrative dashboard for event operations, bookings, refunds, and diagnostic monitoring.

### Platform Overview
The system is built as a TypeScript monorepo, deploying serverless Next.js frontends to Vercel and a stateful Express API server to Render, backed by MongoDB Atlas (database), Redis (caching and queues), and Cloudinary (assets).

### Architectural Philosophy
We prioritize **deterministic build compilation**, **decoupled side-effects**, and **infrastructure-independent static verification** of the codebase.

---

## 2. Monorepo Topology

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

### Future Recommendations
- See *Appendix: Future Architecture Considerations* — Proposal 1: "Package Modularization & Monorepo Tooling Migration (e.g., Migrate to Nx)" for proposals regarding package modularization.
  *Status*: Possible Future Enhancement (Not Approved) · Untracked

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

The [workspace dependency policy](REPOSITORY_GOVERNANCE.md#16-dependency-policy) defines allowed imports and framework boundaries.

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

### Future Recommendations
- See *Appendix: Future Architecture Considerations* — Proposal 2: "Centralized Service Contracts (`@mad/contracts`)" for proposals regarding validation contracts.
  *Status*: Possible Future Enhancement (Not Approved) · Untracked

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

### Future Recommendations
- See *Appendix: Future Architecture Considerations* — Proposal 3: "Microservice Decoupling of BullMQ Workers" and Proposal 4: "Message Broker Architecture" for backend worker and message queue scalability proposals.
  *Status*: Possible Future Enhancement (Not Approved) · Untracked

---

## 5. Deployment Architecture

### Current Implementation
Services are deployed to separate cloud providers based on type:
- **Client Applications**: `@mad/web` and `@mad/admin` are deployed to **Vercel** serverless runtimes.
- **API Server**: `@mad/server` is deployed to **Render** as a Node.js web service.
- **API proxy**: Browser clients use relative `/api/*` URLs. Both Next.js apps use `resolveApiRewriteDestination` from `@mad/shared` to resolve `NEXT_PUBLIC_API_URL` or the local API fallback. See [DEPLOYMENT_MAP.md](DEPLOYMENT_MAP.md) for hosting and environment details.

*Evidence*:
- `apps/web/next.config.ts` and `apps/admin/next.config.ts` define app-level rewrites. Root `vercel.json` also declares a production API rewrite.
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
- **Auto-Deployments**: Deployments are automated. Render compiles and deploys code when changes are pushed to the `live` branch. Vercel deploys public and admin frontend builds on pushes to the `live` branch.
- **Staging Sharing**: Staging/testing frontends deploy on pushes to `develop` but share the production Render API endpoint.

### Future Recommendations
- See *Appendix: Future Architecture Considerations* — Proposal 5: "Dedicated Staging Backend API" and Proposal 6: "Multi-Region Deployment" for deployment decoupling and scaling proposals.
  *Status*: Possible Future Enhancement (Not Approved) · Untracked

---

## 6. System Data Flows

Routes and DTOs are detailed in [API_CONTRACTS.md](API_CONTRACTS.md). The paths below identify the source entry points and server-side owners.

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
  Confirm --> Mongo["MongoDB booking, payment, reservation, and ticket models"]
  Payment --> Queue["BullMQ booking queue when async checkout is enabled"]
  Queue --> Worker["Booking worker and ticket delivery"]
```

- The checkout page and event booking overlay share `apps/web/src/components/booking/CheckoutContent.tsx`. `useCheckoutPaymentFlow` uses the public API service to save checkout details and start or verify payment. The booking routes use the shared `checkoutDetailsSchema`. Payment intent and verification routes apply server payment validation and check booking ownership.
- `apps/server/src/routes/public/payment.routes.ts` sends checkout verification and gateway webhooks through payment controllers to `PaymentService`. Signed webhooks and checkout verification have distinct validation steps and converge on shared confirmation logic. Confirmation updates `Booking`, `Payment`, and reservations. `PaymentBookingService` writes tickets in the synchronous path. When async checkout is enabled, `apps/server/src/workers/booking.worker.ts` handles ticket issuance after confirmation.
- `Payment` and `Ticket` reference the booking. `Reservation` links the event to the booking and payment when assigned. Ticket history and downloads use `apps/server/src/routes/public/booking.routes.ts`.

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

The admin API enforces roles, gallery capacity, and a closed booking state for upload and publication. The server and admin UI use `MAX_EVENT_GALLERY_ITEMS` from `@mad/shared`. Gallery schemas and DTOs use media enums declared in the same package. The public service serves public items from published galleries on publicly visible events. See [Event Gallery contracts](API_CONTRACTS.md#13-event-gallery-contracts) for payloads and [gallery publishing](RUNBOOK.md#11-event-gallery--publishing-workflow) for operator steps.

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

### Future Recommendations
- See *Appendix: Future Architecture Considerations* — Proposal 1: "Package Modularization & Monorepo Tooling Migration (e.g., Migrate to Nx)" for proposals regarding build tool migrations.
  *Status*: Possible Future Enhancement (Not Approved) · Untracked

---

## 8. Ownership Matrix

### Current Implementation
System responsibilities are segregated between frontend (UI Presentation/State) and backend (Business Rules/Datastore):
- **Server Owns (SSOT)**: Authentication credentials, Payment processing, Booking inventory allocations, Pricing rules, Seat constraints, Database access, and background jobs.
- **Client Owns**: Local UI rendering states, React Query cache, local redirection flows, and form validations.

*Evidence*:
- `AGENTS.md` §SSOT matrix defines the ownership boundaries.
- Database access and Mongoose schemas reside exclusively under `apps/server/src/models/`.
- [ADR-001: Booking Ownership](docs/decisions/ADR-001-booking-ownership.md) documents the decision details and consequences.

### Repository Standard
- Frontends must never duplicate backend decisions, calculate ticket pricing, or enforce security role controls locally. The client must query the server and reflect returned data.
- Duplicate business validations are strictly prohibited. The frontend uses `@mad/validations` zod schemas for form feedback, but the server remains the final validation authority.

### Future Recommendations
- Omitted (No active proposals exist for the ownership matrix).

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
- **Render States**: Silent UI fallbacks are forbidden. Skeletons, error overlays, offline notifications, unauthorized blocks, and empty-state placeholders must be rendered to handle the six required UX states (Loading, Empty, Error, Offline, Unauthorized, Success) from `AGENTS.md`.
- **Middleware Rate-Limiters**: Eager rate limiters using Redis stores must be declared as lazy wrappers, initialized inside `server.ts` after Redis is ready.
- **Placeholder Routes**: Backend routes returning `501 Not Implemented` are strictly prohibited in the production branch. Every route registered in Express must have a complete, tested controller implementation or be omitted entirely until ready.
- **No Fake Success & Production Fallback Policy**: Production code must never mask unrecoverable errors with synthetic success payloads or swallow fatal exceptions silently.
  - *Fail-Fast Rule*: Unrecoverable failures, invalid payment authorizations, missing database records, or gateway timeouts must fail fast, return proper HTTP status codes (e.g. 400, 404, 422, 502), and trigger explicit UI error boundaries.
  - *Test Mock Isolation*: Stubs, test doubles, and synthetic responses belong exclusively within test harnesses (`*.test.ts`, `vitest`). They are strictly forbidden from leaking into production runtime execution paths.
- **Compatibility Deprecation Checklist**: The repository maintains necessary compatibility code rather than pursuing a destructive "zero legacy code" crusade. Before retiring or physically deleting any legacy route, adapter, or schema, confirm:
  1. *Zero Active Consumers*: Confirm zero imports across all applications (`apps/web`, `apps/admin`, `apps/server`).
  2. *Client Compatibility Window*: Verify no active in-flight mobile or browser client versions depend on the contract.
  3. *Deprecation Notice Cycle*: Log structured deprecation notices prior to physical deletion.
- **Static Tooling Baseline**: The repository relies on a lean, established CI verification suite (strict TypeScript, ESLint, Vitest, Turbo build, TruffleHog, and the 300-line code quality validator). Experimental or noisy dead-code/duplicate analyzer tooling must not be introduced prematurely without an established baseline and empirical evidence of an unaddressed gap.

### Future Recommendations
- See *Appendix: Future Architecture Considerations* — Proposal 7: "Automated Client API Code Generation" for client-side service generation proposals.
  *Status*: Possible Future Enhancement (Not Approved) · Untracked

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

### Future Recommendations
- See *Appendix: Future Architecture Considerations* — Proposal 8: "Multi-Factor Authentication (MFA)" for proposals regarding multi-factor authentication.
  *Status*: Possible Future Enhancement (Not Approved) · Untracked

---

## 11. Extension Guidelines

### Current Implementation
Adding new features, modules, or packages is structured around workspaces:
- Packages are defined in `packages/` and mapped in `tsconfig.base.json`.
- Routes are registered in `/apps/server/src/routes/` and linked in `app.ts`.

*Evidence*:
- Workspace folder configurations and tsconfig path aliases.

### Repository Standard
- **Circular Imports**: When adding packages, developers must run the compliance audit to confirm no circular imports are created.
- **Validation Schema Alignment**: Any API payload validation must be defined in `@mad/validations` so that both the server and client share the exact Zod contract (see the canonical [API_CONTRACTS.md](API_CONTRACTS.md)).

### Future Recommendations
- Omitted (No active proposals exist for extension guidelines).

---

## 12. Appendix: Future Architecture Considerations

The following proposals represent potential future enhancements. They are not approved for implementation and serve as informational reference points only to prevent undocumented roadmaps.

### Proposal 1: Package Modularization & Monorepo Tooling Migration (e.g., Migrate to Nx)
- **Description**: Migrate monorepo orchestration from Turborepo to Nx.
- **Business Motivation**: Support advanced caching, remote execution, and fine-grained dependency graph visualization as the count of internal packages grows.
- **Technical Benefit**: Faster build times via distributed computation caching and native workspace graph analysis.
- **Dependencies**: Rewrite of root configuration, build pipelines, and CI steps.
- **Risks**: Increased developer complexity, compilation configuration overhead during initial adoption.
- **Approval Status**: Proposed (Possible Future Enhancement - Not Approved)
- **Related ADR**: None
- **Related Issue**: None
- **Tracking Status**: Untracked

### Proposal 2: Centralized Service Contracts (`@mad/contracts`)
- **Description**: Introduce `@mad/contracts` package to define API endpoints, query schemas, and response types in a shared workspace project.
- **Business Motivation**: Eliminate manual type syncing between frontend services and backend Express routes.
- **Technical Benefit**: Guarantee API contract alignment at compilation time across the monorepo.
- **Dependencies**: Refactoring all Express routes and React Query hooks to import types and schemas from `@mad/contracts`.
- **Risks**: Compilation overhead, tight coupling of frontend and backend deployment timelines.
- **Approval Status**: Proposed (Possible Future Enhancement - Not Approved)
- **Related ADR**: None
- **Related Issue**: None
- **Tracking Status**: Untracked

### Proposal 3: Microservice Decoupling of BullMQ Workers
- **Description**: Decouple BullMQ queue processors from the primary Express API node and run them as independent container services.
- **Business Motivation**: Isolate CPU-heavy operations (PDF generation, bulk mail runs) from HTTP api threads to maintain API performance.
- **Technical Benefit**: Independent scalability of APIs and background workers.
- **Dependencies**: Setup of a shared build target and separate Render Docker services.
- **Risks**: Deployment orchestration and monitoring complexity.
- **Approval Status**: Proposed (Possible Future Enhancement - Not Approved)
- **Related ADR**: None
- **Related Issue**: None
- **Tracking Status**: Untracked

### Proposal 4: Message Broker Architecture
- **Description**: Replace Redis-backed BullMQ with a dedicated message broker such as RabbitMQ or Apache Kafka.
- **Business Motivation**: Support persistent, durable event streaming and high-volume message partitioning across decoupled services.
- **Technical Benefit**: Partitioned message delivery, historical event replay, and stronger delivery guarantees.
- **Dependencies**: Provisioning messaging cluster, rewriting QueueService and worker bootstrap logic.
- **Risks**: Operational overhead of managing a Kafka cluster or messaging infrastructure.
- **Approval Status**: Proposed (Possible Future Enhancement - Not Approved)
- **Related ADR**: None
- **Related Issue**: None
- **Tracking Status**: Untracked

### Proposal 5: Dedicated Staging Backend API
- **Description**: Spin up a separate staging Render Node API instance connecting to a staging MongoDB cluster.
- **Business Motivation**: Prevent staging/testing frontends from contaminating production databases and Redis queues.
- **Technical Benefit**: Complete staging data isolation and risk-free testing.
- **Dependencies**: Setup of new environment parameters and database configurations.
- **Risks**: Increased infrastructure overhead and monthly costs.
- **Approval Status**: Proposed (Possible Future Enhancement - Not Approved)
- **Related ADR**: None
- **Related Issue**: None
- **Tracking Status**: Untracked

### Proposal 6: Multi-Region Deployment
- **Description**: Deploy redundant instances of the API and databases across multiple geographic regions.
- **Business Motivation**: Reduce latency for global users and protect against regional cloud service provider outages.
- **Technical Benefit**: High availability and failover resilience.
- **Dependencies**: Multi-region MongoDB Atlas replica sets, global load balancing, and active-active Redis replication.
- **Risks**: Massive increase in cloud infrastructure spend, data replication conflicts, and transaction serialization complexity.
- **Approval Status**: Proposed (Possible Future Enhancement - Not Approved)
- **Related ADR**: None
- **Related Issue**: None
- **Tracking Status**: Untracked

### Proposal 7: Automated Client API Code Generation
- **Description**: Configure `@mad/validations` or `@mad/server` to output Swagger/OpenAPI specifications, and compile client-side fetchers automatically.
- **Business Motivation**: Eliminate manual service layer creation in frontends.
- **Technical Benefit**: Compile-time safety for API endpoints across the monorepo.
- **Dependencies**: Integration of Swagger annotations and code-generation tooling in CI.
- **Risks**: Tooling bloat and build time overhead.
- **Approval Status**: Proposed (Possible Future Enhancement - Not Approved)
- **Related ADR**: None
- **Related Issue**: None
- **Tracking Status**: Untracked

### Proposal 8: Multi-Factor Authentication (MFA)
- **Description**: Add Time-based One-time Password (TOTP) or hardware key verification for administrative accounts.
- **Business Motivation**: Protect high-risk systems and customer data from credential compromise.
- **Technical Benefit**: Multi-layered authentication security.
- **Dependencies**: Integration with authenticator app API, UI development for registration and challenge verification flow.
- **Risks**: Increased friction for administrator workflows, recovery flow management overhead.
- **Approval Status**: Proposed (Possible Future Enhancement - Not Approved)
- **Related ADR**: None
- **Related Issue**: None
- **Tracking Status**: Untracked
