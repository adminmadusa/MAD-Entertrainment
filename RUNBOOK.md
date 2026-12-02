# MAD Entertrainment — Staging & Production Runbook

> **Audience:** Developers and operators deploying or troubleshooting the MAD Entertrainment platform.
> **Stack:** Next.js 15 (web + admin on Vercel) · Express (server on Render) · MongoDB Atlas · Redis · Cloudinary · Razorpay

- **Owner**: Platform/Deployment Owner
- **Status**: Active
- **Version**: 1.0
- **Review Cycle**: Ongoing
- **Last Updated**: 2026-07-03
- **Related Documents:**
  - [README.md](README.md)
  - [REPOSITORY_GOVERNANCE.md](REPOSITORY_GOVERNANCE.md)
  - [ARCHITECTURE.md](ARCHITECTURE.md)
  - [DEPLOYMENT_MAP.md](DEPLOYMENT_MAP.md)
  - [API_CONTRACTS.md](API_CONTRACTS.md)
  - [AGENTS.md](AGENTS.md)

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Environment Checklist](#2-environment-checklist)
3. [First-Time Staging Deployment](#3-first-time-staging-deployment)
4. [Payment Sandbox Testing](#4-payment-sandbox-testing)
5. [Database Backup & Restore](#5-database-backup--restore)
6. [Health Check & Monitoring](#6-health-check--monitoring)
7. [Deployment Rollback](#7-deployment-rollback)
8. [Incident Response](#8-incident-response)
9. [QR Validation Dry Run](#9-qr-validation-dry-run)
10. [Real Booking Flow Test Script](#10-real-booking-flow-test-script)
11. [Event Gallery — Publishing Workflow](#11-event-gallery--publishing-workflow)
12. [Emergency Credential Rotation & Secret Invalidation](#12-emergency-credential-rotation--secret-invalidation)

---

## 1. Architecture Overview

> [!NOTE]
> For detailed monorepo package boundaries and code patterns, see the canonical [ARCHITECTURE.md](ARCHITECTURE.md). For infrastructure topology, environments, and CI/CD pipelines, see the canonical [DEPLOYMENT_MAP.md](DEPLOYMENT_MAP.md). For public and administrative Express route definitions, Zod schemas, validation specifications, and HTTP error codes, see the canonical [API_CONTRACTS.md](API_CONTRACTS.md). For historical architectural decisions and their technical rationale, see the canonical [Architecture Decision Records (ADRs)](docs/decisions/README.md). For repository branching, PR review, and verification policies, see the canonical [REPOSITORY_GOVERNANCE.md](REPOSITORY_GOVERNANCE.md). For chronological release history and version-specific operational changes, see the [CHANGELOG.md](CHANGELOG.md).

```
Customer Browser
  └─▶ Vercel  (web:   https://mad.esparex.in)
        └─▶ Next.js rewrites /api/* ─▶ Render API

Admin Browser
  └─▶ Vercel  (admin: https://madmin.esparex.in)
        └─▶ Next.js rewrites /api/* ─▶ Render API

Render API    (server: https://api.madentertainments.net)
  ├─▶ MongoDB Atlas   (primary datastore)
  ├─▶ Redis           (rate-limiting, session, pub/sub)
  ├─▶ Cloudinary      (image storage)
  ├─▶ Razorpay        (payment gateway)
  └─▶ SMTP            (transactional email)
```

**Key URLs:**

| Service            | URL                                           |
| ------------------ | --------------------------------------------- |
| Web (public)       | https://www.madentertainments.net             |
| Admin              | https://www.admin.madentertainments.net       |
| API                | https://api.madentertainments.net/api        |
| Health Check       | https://api.madentertainments.net/api/health |
| API Docs (Swagger) | https://api.madentertainments.net/api/docs   |

---

## 2. Environment Checklist

Complete this checklist before deploying to staging or production.

### Server (Render)

| Variable                  | Required      | Notes                                                     |
| ------------------------- | ------------- | --------------------------------------------------------- |
| `NODE_ENV`                | ✅            | Set to `production`                                       |
| `MONGODB_URI`             | ✅            | Atlas connection string with credentials                  |
| `JWT_SECRET`              | ✅            | Min 32 chars — use `openssl rand -hex 32`                 |
| `JWT_ADMIN_SECRET`        | ✅            | Min 32 chars — different from JWT_SECRET                  |
| `JWT_SESSION_SECRET`      | ✅            | Min 32 chars — required or server will refuse to start    |
| `ALLOWED_ORIGINS`         | ✅            | Comma-separated frontend URLs (no trailing slash)         |
| `REDIS_URL`               | ⚠️            | Optional but strongly recommended for rate limiting       |
| `RAZORPAY_KEY_ID`         | ✅ (payments) | `rzp_test_...` for staging; `rzp_live_...` for production |
| `RAZORPAY_KEY_SECRET`     | ✅ (payments) | Match the key above                                       |
| `RAZORPAY_WEBHOOK_SECRET` | ✅ (payments) | Must match webhook secret in Razorpay dashboard           |
| `CLOUDINARY_CLOUD_NAME`   | ✅ (uploads)  | Required for event image uploads                          |
| `CLOUDINARY_API_KEY`      | ✅ (uploads)  | —                                                         |
| `CLOUDINARY_API_SECRET`   | ✅ (uploads)  | —                                                         |
| `SMTP_HOST`               | ✅ (email)    | Required for booking confirmation emails                  |
| `SMTP_USER`               | ✅ (email)    | —                                                         |
| `SMTP_PASS`               | ✅ (email)    | —                                                         |
| `EMAIL_FROM`              | ✅ (email)    | Sender address shown to customers                         |
| `MOCK_PAYMENTS`           | ✅            | **Must be `false` in staging and production**             |
| `SENTRY_DSN`              | ⚠️            | Optional — enables server error tracking                  |
| `LOG_LEVEL`               | —             | Default: `info`. Set `debug` only for troubleshooting     |

### Web (Vercel)

| Variable                      | Required | Notes                                      |
| ----------------------------- | -------- | ------------------------------------------ |
| `NEXT_PUBLIC_API_URL`         | ✅       | `https://api.madentertainments.net/api`   |
| `NEXT_PUBLIC_SOCKET_URL`      | ✅       | `https://api.madentertainments.net`       |
| `NEXT_PUBLIC_APP_URL`         | ✅       | `https://www.madentertainments.net`       |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | ✅       | Must match server's `RAZORPAY_KEY_ID`      |
| `NEXT_PUBLIC_SENTRY_DSN`      | ⚠️       | Optional — enables frontend error tracking |

### Admin (Vercel)

| Variable                    | Required | Notes                                      |
| --------------------------- | -------- | ------------------------------------------ |
| `NEXT_PUBLIC_API_URL`       | ✅       | `https://api.madentertainments.net/api`   |
| `NEXT_PUBLIC_SOCKET_URL`    | ✅       | `https://api.madentertainments.net`       |
| `NEXT_PUBLIC_APP_URL`       | ✅       | `https://www.admin.madentertainments.net` |
| `NEXT_PUBLIC_CACHE_VERSION` | —        | Default: `prod`                            |
| `NEXT_PUBLIC_SENTRY_DSN`    | ⚠️       | Optional — enables admin error tracking    |

---

## 3. First-Time Staging Deployment

### Step 1 — Deploy the server (Render)

1. Push to `live` — Render auto-deploys on push.
2. Verify the build log in the Render dashboard for any missing env var errors.
3. Confirm the health check passes:
   ```bash
   curl https://api.madentertainments.net/api/health
   # Expected: {"status":"ok","services":{"mongo":"ok","redis":"ok"},...}
   ```
4. If `status` is `degraded`, check which service is `down` in the response.

### Step 2 — Deploy the web app (Vercel)

1. Connect the `apps/web` directory to a Vercel project.
2. Set all web env vars from the checklist above.
3. Set **Root Directory** to `apps/web` in Vercel project settings.
4. Deploy and verify the home page loads without console errors.

### Step 3 — Deploy the admin app (Vercel)

1. Connect the `apps/admin` directory to a separate Vercel project.
2. Set all admin env vars from the checklist above.
3. Set **Root Directory** to `apps/admin` in Vercel project settings.
4. Deploy and verify login works.

### Step 4 — Verify CORS

If the web or admin app receives CORS errors, confirm that:

- `ALLOWED_ORIGINS` on the server includes the exact Vercel deployment URLs.
- URLs have no trailing slash.
- The `vercel.json` rewrite destination matches the server URL.

### Step 5 — Seed initial data (if needed)

The server auto-seeds the admin user and default categories/tiers on first boot
(`seedAdmin`, `seedCategoriesAndTiers`). Check server logs to confirm seeding ran.

---

## 4. Payment Sandbox Testing

> **Never use live payment keys during testing.**

### Razorpay sandbox setup

1. Log in to [Razorpay Dashboard](https://dashboard.razorpay.com) and switch to **Test Mode**.
2. Copy the test key (`rzp_test_...`) and secret.
3. Set on the server: `RAZORPAY_KEY_ID=rzp_test_...`, `RAZORPAY_KEY_SECRET=...`
4. Set on the web app: `NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_...`
5. Confirm `MOCK_PAYMENTS=false` on the server.

### Configure the webhook

1. In Razorpay Dashboard → Webhooks → Add webhook.
2. URL: `https://api.madentertainments.net/api/payments/webhook/razorpay`
3. Events: `payment.authorized`, `payment.failed`
4. Copy the webhook secret and set `RAZORPAY_WEBHOOK_SECRET` on the server.

### Test card numbers (Razorpay test mode)

| Card    | Number              | CVV          | Expiry          |
| ------- | ------------------- | ------------ | --------------- |
| Success | 4111 1111 1111 1111 | Any 3 digits | Any future date |
| Failure | 4000 0000 0000 0002 | Any 3 digits | Any future date |

### Payment flow checklist

- [ ] Book an event with quantity 1 — payment intent created
- [ ] Complete payment with test card — booking status becomes `confirmed`
- [ ] Verify QR codes appear on `/my-booking?ref=...`
- [ ] Book an event, cancel payment — booking remains `awaiting_payment`
- [ ] Apply a coupon code — verify discount appears in summary
- [ ] Book with a coupon, complete payment — verify discounted total is charged
- [ ] Attempt to re-use an already-used booking session — verify rejection
- [ ] Attempt duplicate payment on same booking — verify idempotency

---

## 5. Database Backup & Restore

### Automated backups (MongoDB Atlas)

1. Go to **MongoDB Atlas → Your Cluster → Backup**.
2. Confirm **Continuous Backup** or **Scheduled Snapshots** are enabled.
3. Recommended: daily snapshots with 7-day retention for staging; 30-day for production.

### Manual snapshot (emergency)

```bash
mongodump --uri="$MONGODB_URI" --out=./backup-$(date +%Y%m%d-%H%M%S)
```

### Restore from snapshot

```bash
# Atlas point-in-time restore:
# Atlas Dashboard → Backup → Restore → select snapshot → choose target cluster

# Manual restore from dump:
mongorestore --uri="$MONGODB_URI" ./backup-YYYYMMDD-HHMMSS
```

> **Important:** Always test a restore in a separate Atlas cluster before trusting your backup strategy.

### Pre-production index creation

Because `autoIndex: false` is set in production, run this once against a fresh
database before going live to ensure all model indexes exist:

```bash
# Connect to the production MongoDB URI and create indexes manually,
# or add a one-time migration script:
pnpm --filter @mad/server exec tsx scripts/ensure-indexes.ts
```

If `scripts/ensure-indexes.ts` doesn't exist yet, create it to call
`Model.ensureIndexes()` on every Mongoose model.

---

## 6. Health Check & Monitoring

### Health endpoint

```bash
GET https://api.madentertainments.net/api/health
```

**Healthy response (HTTP 200):**

```json
{
  "status": "ok",
  "services": { "mongo": "ok", "redis": "ok" },
  "uptime": 3842,
  "version": "1.0.0",
  "environment": "production",
  "timestamp": "2026-05-28T10:00:00.000Z"
}
```

**Degraded response (HTTP 503):**

```json
{
  "status": "degraded",
  "services": { "mongo": "down", "redis": "ok" },
  ...
}
```

### Render health check

Render is configured with `healthCheckPath: /api/health`. Render will:

- Route traffic only to instances returning HTTP 200.
- Restart instances returning HTTP 503 for extended periods.

### Sentry alerts

- **Server:** Set up a Sentry alert for unhandled exceptions (`level: fatal | error`).
- **Web/Admin:** Set up a Sentry alert for any `captureException` event.
- Recommended: Slack or email notification on first occurrence of any new error.

### Recommended uptime monitor

Use [Better Uptime](https://betteruptime.com), [UptimeRobot](https://uptimerobot.com),
or Render's built-in monitoring to ping `/api/health` every 60 seconds.

---

## 7. Deployment Rollback

### Server rollback (Render)

1. Go to **Render Dashboard → mad-server → Deploys**.
2. Find the last known-good deploy.
3. Click **Redeploy** on that version.
4. Monitor `/api/health` until it returns `"status": "ok"`.

### Web/Admin rollback (Vercel)

1. Go to **Vercel Dashboard → Project → Deployments**.
2. Find the last known-good deployment.
3. Click **Promote to Production**.

### Git rollback (emergency)

```bash
# Revert the last commit and push
git revert HEAD --no-edit
git push origin main

# Or reset to a specific commit (use with caution — rewrites history)
git reset --hard <commit-sha>
git push --force-with-lease origin main
```

---

## 8. Incident Response

### Booking failures

1. Check `/api/health` — confirm MongoDB and Redis are up.
2. Check Render logs: `mad-server → Logs` for payment or booking errors.
3. Check Sentry for `AppError` or unhandled rejections in the booking flow.
4. If Razorpay webhook is not firing: check webhook delivery logs in the Razorpay dashboard.

### Payment not confirming

1. Verify `MOCK_PAYMENTS=false` on the server.
2. Check the Razorpay dashboard webhook delivery log — look for failed deliveries.
3. Check server logs for `[PaymentService]` or `[WebhookController]` entries.
4. Manually check the booking status via `/api/admin/bookings/{bookingId}` (see payload specifications in [API_CONTRACTS.md](API_CONTRACTS.md)).

### QR codes not appearing

1. Confirm booking status is `confirmed` (check `/my-booking?ref=...`).
2. Check server logs for PDF/QR worker errors (workers: `pdf.worker`, `booking.worker`).
3. The outbox worker retries up to `OUTBOX_MAX_ATTEMPTS` times — check for stuck jobs.

### Email not delivered

1. Check SMTP credentials — verify `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` are correct.
2. Check server logs for `[EmailWorker]` errors.
3. Check your SMTP provider's bounce/block list.

### Server not starting

1. Check Render build logs for missing env var errors — the most common cause.
2. The most likely culprits: `JWT_SESSION_SECRET` (required, easy to miss), `MONGODB_URI`.
3. Run locally with production env to reproduce:
   ```bash
   NODE_ENV=production pnpm --filter @mad/server dev
   ```

---

## 9. QR Validation Dry Run

Before the first live event, perform this dry run with the venue scanner operator:

- [ ] Generate a test booking with `MOCK_PAYMENTS=false` + Razorpay test card
- [ ] Navigate to `/my-booking?ref=<bookingId>` and confirm QR codes appear
- [ ] Have the venue operator scan the QR code on the admin check-in interface
- [ ] Verify ticket status changes to `checked_in` in the admin dashboard
- [ ] Attempt to scan the same QR code again — verify duplicate rejection message
- [ ] Test scanning in low-light conditions and on a screen with low brightness
- [ ] Test scanning on both Android and iPhone
- [ ] Test on a slow 3G connection — verify QR is usable offline (screenshot)

---

## 10. Real Booking Flow Test Script

Run through this script end-to-end on staging before going live:

```
1. Home page loads without errors
2. Events page lists at least one published event
3. Event detail page shows correct date, time, venue, ticket tiers
4. Click "Book Tickets" → quantity selector appears
5. Select 2 tickets → subtotal updates correctly
6. Proceed to checkout → form renders with expiry timer
7. Fill in guest details (name, email, phone)
8. Apply a valid coupon code → discount reflects in summary
9. Select Razorpay payment
10. Click "Place Order" → Razorpay modal opens
11. Pay with test card → redirect to /my-booking
12. Confirm booking status: "CONFIRMED"
13. Confirm QR codes appear for each ticket
14. Copy booking reference ID → verify it copies to clipboard
15. Open /my-booking on mobile (iOS Safari + Android Chrome)
16. Verify QR codes are large enough to scan on mobile
17. Print / Save button opens the browser print dialog
18. Attempt a second booking with the same coupon → verify single-use rejection
19. Admin: confirm booking appears in the Bookings list
20. Admin: confirm ticket count and total amount are correct
```

---

_Last updated: 2026-07-03 · Maintained in `RUNBOOK.md` at repo root._

---

## 11. Event Gallery — Publishing Workflow

Use **Manage Gallery** to publish event photos. The gallery API requires a manager, admin, or super admin account.

1. In the admin panel, open **Events**, select the event, and open **Gallery**. The admin workspace is at `/events/<event-id>/gallery`.
2. Use **Add Photos** when upload is available. The admin panel uploads images to Cloudinary and registers them in the event gallery. Review the uploaded items and choose a cover photo.
3. Once booking is closed and the publication toggle is available, turn it on. The admin panel should show **Live on Website**.
4. Open the public page at `/events/<slug>/gallery` on the web domain listed in the [deployment map](DEPLOYMENT_MAP.md#2-environment-matrix). Verify that the expected photos and cover are visible. The public API at `GET /api/events/:slug/gallery` should also return the published gallery and public items.

### Unpublish a gallery

Turn off the publish toggle in **Manage Gallery** to hide the gallery while retaining its uploaded items. Confirm that the workspace shows **Hidden from Website**. The public endpoint returns `404` for an unpublished gallery. Allow previously cached public responses to expire when checking the public page.

### Troubleshooting

| Symptom | Check |
| :--- | :--- |
| Gallery access is denied | Confirm the signed-in account has a gallery role and the event is accessible in the admin panel. |
| Publish toggle is disabled | Check whether the event’s booking state is closed. |
| Upload fails | Check the admin upload response and the [Cloudinary configuration](DEPLOYMENT_MAP.md#7-external-services). |
| Public gallery shows unavailable | Check the event slug and published status. If the change was recent, allow the public cache to expire and retry. |

See [Event Gallery contracts](API_CONTRACTS.md#13-event-gallery-contracts) for routes and response details.

---

## 12. Emergency Credential Rotation & Secret Invalidation

> [!CAUTION]
> This section is the operational Single Source of Truth for P0 emergency credential invalidation and rotation following historical commit exposure or secret leakage.
> **Zero Secrets Policy**: Never commit, log, or reproduce plaintext credentials in source code, commit messages, PRs, or public channels.

### Scope of Managed Credentials

| Provider / Subsystem | Environment Variables | Target Environments | Immediate Impact |
| :--- | :--- | :--- | :--- |
| **MongoDB Atlas** | `MONGODB_URI` | Render (API Staging & Production) | DB connection restart required |
| **Redis Cache / Queue** | `REDIS_URL` | Render (API Staging & Production) | Rate limiter / queue reconnection |
| **JWT Authentication** | `JWT_SECRET`, `JWT_ADMIN_SECRET`, `JWT_SESSION_SECRET` | Render (API Staging & Production) | Invalidation of all active user & admin sessions |
| **Razorpay Gateway** | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Render (API Staging & Production) | Payment processing / webhook verification |
| **Cloudinary Media** | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Render (API Staging & Production) | Image uploads & media delivery |
| **Transactional SMTP** | `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Render (API Staging & Production) | Booking confirmation & OTP delivery |

---

### Step-by-Step Operator Procedures

#### 1. MongoDB Atlas (Database Credentials)
1. Navigate to **MongoDB Atlas Console** > **Database Access**.
2. Click **Add New Database User**:
   - Authentication Method: Password
   - Username: `mad_app_prod_<timestamp>`
   - Password: Autogenerate high-entropy string (min 32 chars)
   - Built-in Roles: `readWriteAnyDatabase` (or specific scoped database access: `mad_production`)
3. Navigate to **Network Access** and verify IP allowlist contains Render outbound CIDR blocks or current static egress IPs.
4. Update `MONGODB_URI` in the **Render Dashboard** for the server service.
5. Trigger manual deploy / restart on Render.
6. Verify `/api/health` returns status `healthy` and MongoDB connected.
7. Return to Atlas Console > Database Access and **Delete** the legacy compromised database user.

#### 2. Redis Infrastructure
1. Navigate to Redis host dashboard (Upstash, Redis Cloud, or managed Render Redis).
2. Generate new connection password.
3. Update `REDIS_URL` in **Render Dashboard** environment variables.
4. Restart Render server service.
5. Verify `/api/health` reports Redis connected.
6. Delete or revoke legacy password in Redis provider console.

#### 3. JWT Signing Secrets (Session Invalidation)
1. Generate three distinct, non-repeating cryptographically secure secrets:
   ```bash
   openssl rand -hex 32  # For JWT_SECRET
   openssl rand -hex 32  # For JWT_ADMIN_SECRET
   openssl rand -hex 32  # For JWT_SESSION_SECRET
   ```
2. Update all three variables in **Render Dashboard**.
3. Deploy / restart the Render server.
4. **Expected Effect**: All existing JWT tokens issued with the old secret will fail signature validation with `401 Unauthorized`. Users and admins will be redirected to clean login flows.

#### 4. Razorpay Payment Gateway
1. Log in to **Razorpay Dashboard** > **Settings** > **API Keys**.
2. Click **Generate Key**:
   - Choose **Replace existing key** with a 24-hour overlap window to drain in-flight checkout sessions, or **Immediately revoke** if active fraud is suspected.
3. Copy new Key ID and Key Secret to Render environment variables (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`).
4. In Razorpay Dashboard > **Webhooks**, rotate the webhook secret and update `RAZORPAY_WEBHOOK_SECRET` on Render.
5. Restart the server service.
6. Execute a test booking in Sandbox/Staging mode to confirm end-to-end checkout completion.

#### 5. Cloudinary Media Storage
1. Log in to **Cloudinary Console** > **Settings** > **Access Keys**.
2. Generate a new API Key pair.
3. Update `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` in the **Render Dashboard**.
4. Restart the server.
5. Upload a test banner in Admin Dashboard > Events to confirm upload authorization.
6. In Cloudinary Console, click **Disable** and then **Delete** on the old compromised API key.

#### 6. Transactional SMTP / Google App Password
1. Navigate to the identity provider account security console (e.g. Google Account > Security > App Passwords).
2. Delete the legacy App Password.
3. Generate a new App Password labeled `MAD Entertrainment Render Production`.
4. Update `SMTP_PASS` in the **Render Dashboard**.
5. Trigger an OTP request via `/api/auth/magic-link` to verify email delivery.

---

### Verification Checklist & Sign-Off

After completing all 6 rotation steps:

- [ ] `GET /api/health` returns `200 OK` (`status: "healthy"`, DB and Redis up).
- [ ] Admin login functions cleanly via OTP/password.
- [ ] Public customer checkout initializes and webhook signature passes.
- [ ] TruffleHog secret scan job passes on CI pipeline with zero new findings.
- [ ] No plaintext secrets or passwords exist in any active workspace file or commit diff.

