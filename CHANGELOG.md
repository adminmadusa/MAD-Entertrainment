# Repository Changelog

- **Owner**: Repository Governance Owner & Maintainers
- **Status**: Active
- **Version**: 1.0
- **Review Cycle**: Ongoing (Upon each release)
- **Last Updated**: 2026-07-03
- **Changelog Format**: Keep a Changelog v1.0.0
- **Versioning Strategy**: Semantic Versioning (SemVer) v2.0.0
- **Related Documents:**
  - [README.md](README.md)
  - [GOVERNANCE.md](GOVERNANCE.md)
  - [OPERATIONS.md](OPERATIONS.md)
  - [ARCHITECTURE.md](ARCHITECTURE.md)
  - [OPERATIONS.md](OPERATIONS.md#2-environment-matrix)
  - [ARCHITECTURE.md](ARCHITECTURE.md#api-contracts)

Related Documents:
- [Governance](GOVERNANCE.md)

---

Release procedures are defined in [Governance](GOVERNANCE.md#release-governance).

## 6. Version History

### [Unreleased]
*Planned or unreleased changes currently residing in the develop branch.*

#### Changed
- The Web and Admin API clients share their HTTP timeout and JSON header defaults.
- Synchronous checkout and the booking worker share ticket count repair and ticket issuance.
- The Web client and Express router share the booking download contract.

#### Fixed
- Mobile checkout keeps one Place Order button reachable while the on-screen keyboard is open.
- Mobile booking controls reflow with enlarged text, checkout fields clear fixed bars when focused, and the page footer remains reachable above sticky actions.
- Customer sign-in returns to the requested profile or ticket. Profile saves preserve email verification, and photo replacements preserve the old image until the new one is saved.
- The customer dashboard surfaces the next event, makes ticket actions available on mobile and desktop, and improves keyboard navigation, touch targets, and profile editing.
- Customer booking routes enforce account suspension consistently, and admin customer detail and the customer dashboard use the same historical booking lookup.
- Customer booking controls stay reachable on mobile, ticket and checkout sheets share dismissal behavior, and temporary loading failures offer recovery. Customer forms use readable input sizes, and the ticket and legal pages fit narrow screens.
- Admins can enter cents for ticket profile prices and flat discounts. Event tax and convenience fee changes persist, and checkout calculates USD totals to the cent.
- Admin event edits preserve saved ticket tiers and overrides. The event wizard requires a price for every new or edited tier and accepts an explicit zero for free tickets.
- Admins can cancel selected tickets without a refund. Customers can still access the remaining passes from a partially cancelled booking.
- Signed-in checkout uses the existing user session and requires a guest token only for guest checkout.
- The homepage uses the same mobile navigation spacing during server rendering and hydration.
- The first booking click is retained while the booking UI loads, and the mobile booking button stays reachable while cookie consent is visible.
- OpenAPI now reflects the live booking creation, booking lookup, and health contracts.
- Checkout confirmation downloads ticket PDFs through the same authorized booking flow as ticket history.
- Public Event Gallery now returns `404` for soft-deleted or non-public events and checks visibility on fresh requests.
- Admin Event Gallery shows a retry action when loading fails, has a larger publish target, and refreshes canonical settings after publication changes.

---

### [@mad/ui v1.4.0] — Phase 2.5: Adoption & Component Promotion — 2026-07-06

#### Added
- **`docs/design-system/releases/1.4.0.md`** — release notes detailing Phase 2.5 deliverables.
- **Stable component lifecycle baseline** — baseline v1.4.0 registers all 22 components as `stable` with `since: "1.4.0"`.

#### Changed
- Deleted duplicate `ErrorState.tsx` and `LoadingState.tsx` components from `apps/admin` states, and converted all 13 import sites to point directly to `@mad/ui`.
- Refactored `apps/web` `HomeSkeletons.tsx` to compose visual shimmers using the shared `@mad/ui` `Skeleton` component rather than raw custom styles.
- Deleted all backward-compatibility shims inside `packages/ui/src/components/` and removed their exports from `packages/ui/src/index.tsx`.
- Extended `ErrorState` primitive to accept `message` and `retry` props as optional aliases for backward compatibility.

---

### [@mad/ui v1.3.0] — Phase 2B: Shared Component Implementations — 2026-07-06

#### Added
- **22 core UI components** — implemented all planned primitives, composites, and layouts under `@mad/ui` with standard types, styling mappings, vitest specifications, and markdown contracts.
- **`vitest.workspace.ts` extension** — added `ui` project definition targeting `jsdom` testing environment to compile and execute UI components specifications.
- **`component-manifest.json` update** — baseline v1.3.0 registers all 22 components as `preview` with `since: "1.3.0"`.
- **`docs/design-system/releases/1.3.0.md`** — release notes detailing v1.3.0 deliverables.

#### Changed
- Root barrel (`packages/ui/src/index.tsx`) updated to export all new primitives, composites, and layouts.
- Marked `Textarea.tsx` with `"use client"` directive to support client state character counts within SSR boundaries.

---

### [@mad/ui v1.2.0] — Phase 2A: UI Package Infrastructure — 2026-07-06

#### Added
- **Package export map** — `package.json` `"exports"` field is now the authoritative public API surface for `@mad/ui`. Stable entry points: `@mad/ui`, `@mad/ui/icons`, `@mad/ui/styles/*`, `@mad/ui/themes/mad`, `@mad/ui/themes/default`, `@mad/ui/tailwind/preset`, `@mad/ui/testing`.
- **`lib/cn.ts`** — `clsx` + `tailwind-merge` class merging utility, exported via root barrel.
- **Icon library** (`@mad/ui/icons`) — `lucide-react` integrated as the canonical icon library. All icons re-exported through a single curated barrel. Backward-compat aliases for `CalendarIcon` and `SearchIcon` preserved.
- **Default theme** (`@mad/ui/themes/default`) — neutral dark palette implementing the full Theme Contract; starting point for future Esparex product themes.
- **Component folder hierarchy** — `src/primitives/`, `src/composites/`, `src/layouts/`, `src/internal/` directories established for Phase 2B component implementations.
- **`API_STABILITY.md`** — lifecycle states and breaking change policy for all components.
- **`THEME_CONTRACT.md`** — required CSS custom property specification every theme must implement.
- **`future-themes.md`** — planned theme roadmap (farmer, crm, portfolio) documented without creating empty placeholder folders.
- **ADR-001** through **ADR-004** — Architecture Decision Records explaining: UI package boundary, theme contract, public API freeze rule, component lifecycle model.
- **`docs/design-system/releases/1.2.0.md`** — detailed release notes for this version.
- **Component manifest generator** — `gather-ui-baseline.ts` extended to emit `component-manifest.json` (schema v1.1) alongside `ui-baseline.json`.

#### Changed
- `src/components/*.tsx` files converted to backward-compatible re-export shims pointing to new canonical locations in `primitives/`, `composites/`, `layouts/`. All existing imports unchanged.
- `packages/ui` version bumped: `1.1.0` → `1.2.0`.
- New dependencies added to `packages/ui`: `clsx@^2.1.1`, `tailwind-merge@^3.3.1`, `lucide-react@^0.511.0`.

#### Deprecated
None.

#### Removed
None.

---


### [v1.2.0] - 2026-07-04
*Completed Repository Governance Platform and automated Git Hygiene Engine. Completes Roadmap Phases 1–8.*

#### Added
- **Core Platform Contracts** (Phase 2) — codified frozen abstractions under `platform/contracts/` (`EngineContext`, `GovernanceProvider`, `GovernanceRule`, `Finding`, `CleanupAction`, `ReportModel`, `EventBroker`).
- **Platform Compatibility Tests** (Phase 2.5) — compatibility test suite verifying load-time capabilities, rule Registries, DAG dependency order, domain snapshots, and serialization.
- **Rules Engine** (Phase 3) — converted legacy analyzers to structured `GovernanceRule` classes (`BranchNamingRule`, `DuplicateTreeRule`, `IntegrationLagRule`, `OrphanedBranchRule`, `StaleBranchRule`).
- **Cleanup Planner** (Phase 4) — dynamic action planner with `GitCommandBuilder` to queue safe command-line remedies.
- **Historical Trend Engine** (Phase 5) — lightweight, git-independent trend logging with error boundaries and delta mapping.
- **Lifecycle State Machine** (Phase 6) — pure `LifecycleClassifier` mapping branches to enum lifecycle states (`ACTIVE`, `OPEN_PR`, `MERGED`, `DELETE_READY`, `STALE`, etc.) orthogonally to branch protection.
- **Manual Branch Review** (Phase 7) — dynamic review decisions generator saving audit decisions sheet to `.agents/branch_review_decisions.md` while preserving custom inputs on successive runs.
- **AI OS Stack Resolution** (Phase 8) — cascading safety pruning utility `prune-stack.ts` checking working tree cleanliness, evaluating verification gates, deleting merged branches safely, and writing a JSON audit trail log.
- `CONTRIBUTING.md` outlining the developer workflow, setup instructions, and quality checks.
- Structured issue templates for bugs, feature requests, governance updates, and questions.
- `PULL_REQUEST_TEMPLATE.md` enforcing the 11-question quality gate check.
- `CODEOWNERS` configuration mapping domain owners to repository paths.
- Repository-scoped AI Skills framework under `.agents/skills/` (governance audit, pr review, git workflow, documentation, and architecture review).

#### Changed
- Fixed ancestry/reachability check bug by correcting `runWithExitCode` to return numeric exit codes rather than booleans.
- Pinned TruffleHog Action in CI pipeline to a stable release version (`v3.95.7`).
- Renewed the expired vulnerability exception for `serialize-javascript` (valid until 2026-10-01).
- Corrected wrong paths and stale CI statements in `README.md` and `ROADMAP.md`.
- Added standard metadata block to `TODO-AUDIT-FIXES.md`.

### [v1.1.0] - 2026-07-03
*Completed Event Experience — Event Memories feature. PR [#439](https://github.com/adminmadusa/MAD-Entertrainment/pull/439). Release commit `79c15d00`.*

#### Added
- **Event Memories** — post-event content sub-document on the `Event` model, allowing administrators to attach a photo gallery, heading, thank-you message, and highlight copy to completed events.
- **`EventMemoryPublicationState` enum** (`packages/shared`) — four-state publication lifecycle: `DRAFT` → `PREVIEW` → `PUBLISHED` → `HIDDEN`.
- **`EventMemoryConfig` type** (`packages/types`) — shared TypeScript type used by all layers (server schema, admin form, public response).
- **`MAX_MEMORIES_GALLERY_LIMIT` constant** (50 items) and **`DEFAULT_MEMORIES_GALLERY_LIMIT`** (30 items) (`packages/shared`).
- **Admin API — Preview Token endpoint** — `POST /api/admin/events/:id/preview-token` generates a 15-minute short-lived JWT allowing admins to preview memories in `DRAFT` or `PREVIEW` state on the public event page without publishing.
- **Admin UI — EventMemoriesCard** (`apps/admin`) — full-featured admin component for composing and publishing event memories, including gallery management, publication state controls, and previewing.
- **Admin UI — Event Edit page** — integrated `EventMemoriesCard` into the event edit page (`apps/admin/src/app/events/[id]/edit/page.tsx`).
- **Public UI — EventMemoriesRecap** (`apps/web`) — component rendered on the public event detail page when memories are in `PUBLISHED` state.
- **Public UI — EventStickyCTA** updates — completed events suppress the "Buy Tickets" CTA; the sticky bar adapts to the `COMPLETED` event lifecycle status.
- **Database schema** — `eventMemorySchema` embedded sub-document added to the `Event` Mongoose model with fields: `publicationState`, `heading` (max 200 chars), `thankYouMessage` (max 2000 chars), `highlights` (string array), `gallery` (up to 50 Cloudinary assets with `order`), `publishedAt` (stable first-publish timestamp).

#### Changed
- **`PUT /api/admin/events/:id`** — extended request body to accept an optional `memories` sub-document. The `updateEvent` service enforces publication state transition rules, preserves the first `publishedAt` timestamp on subsequent publish operations, and cleans up removed Cloudinary gallery assets.
- **`GET /api/events/:slug`** — now serves both `PUBLISHED` and `COMPLETED` events so that completed event detail pages remain publicly accessible. Suppresses `memories` data unless `publicationState === PUBLISHED` or a valid preview token is provided.
- **`adminEventsQuerySchema` / `updateEventSchema`** — Zod validation extended to include the `eventMemorySchema` validator with `MAX_MEMORIES_GALLERY_LIMIT` enforcement, `order` field, and strict nullable/optional semantics.
- **Backend audit log** — transition-aware audit actions emitted on memory state changes: `event.memories.published`, `event.memories.hidden`, `event.memories.cleared`, `event.memories.updated`, `event.memories.preview.generated`, `event.memories.preview.accessed`.
- **`apps/server/src/services/admin/event.service.test.ts`** — extended with 15 new test cases covering Event Memories state transitions, preview token generation, and gallery cleanup.
- **`apps/server/src/services/public/event.service.test.ts`** — new test file (243 lines) covering public event retrieval including COMPLETED status, preview token validation, and memories suppression logic.

#### Documentation
- `API_CONTRACTS.md` updated with new Event Memories endpoints and preview token flow.
- `ARCHITECTURE.md` updated with Event Memories lifecycle and database schema additions.
- `RUNBOOK.md` updated with operational guidance for publishing Event Memories.
- `CHANGELOG.md` this entry.

---

### [v1.0.0] - 2026-06-25

*Initial repository documentation baseline establishing the monorepo's foundational architecture, APIs, deployment environments, and governance. This represents the post-cleanup documentation state, not the first production software release.*

#### Added
- `REPOSITORY_GOVERNANCE.md` (Governance SSOT defining roles, matrices, and branching/PR policies).
- `ARCHITECTURE.md` (Architecture SSOT defining package boundaries and coding standards).
- `DEPLOYMENT_MAP.md` (Deployment SSOT mapping hosting topology and environments).
- `API_CONTRACTS.md` (API SSOT detailing routes, validation schemas, and rate limits).
- `docs/decisions/` ADR framework with status lifecycles, Templates, and chronological Indices.
- `docs/decisions/ADR-001-booking-ownership.md` (Validating backend booking allocation).

#### Changed
- Documentation hierarchy updated across core files.
- `README.md` simplified to act as an entrypoint.

#### Removed
- Legacy architecture documentation duplicates.

#### Documentation
- Consolidated SSOT references in `RUNBOOK.md` and `AGENTS.MD`.

#### Governance
- Codified domain-owner approval rules.
- Established strict branch lifecycle guidelines.
- Outlined KPIs and governance roadmap milestones.
