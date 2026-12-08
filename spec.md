# GoodEvent — Frontend Prototype Specification

Version: 2.0 | Status: Proposed for group approval | Supersedes v1.1 product scope

## 1. Purpose and positioning
GoodEvent is a standalone web application prototype for event ticket issuance, ownership, secure transfer and QR-based admission. Existing ticketing products are references for interaction patterns, not products to clone or extend through a plugin. The academic focus is ticket security and cryptography, not commercial ticket sales.

This specification governs the frontend prototype only. It does not establish a production security architecture or require a backend implementation in this phase.

## 2. Scope and constraints
- HTML5, CSS3, Vanilla JavaScript ES modules. No frontend framework, CSS framework, new external CDN or build system.
- Preserve existing Modern Editorial, Coral-led design, local assets and reusable components. `css/tokens.css` is the visual source of truth.
- Serve from localhost using `python -m http.server 8000` (not file://).
- Mock users, events, tickets, transfers and QR credentials; persist demo state in localStorage through one shared store module.
- One shared login, four seeded fictional accounts: one organizer, two holders, one scanner staff.
- No signup, password reset, real payments, checkout, order history, pricing, ticket categories, refunds, seat selection, sales analytics, email/SMS delivery or external payment integration in the active flow.
- No actual cryptographic signing, production authentication, secret-key management or security guarantees in the frontend prototype. Existing browser-generated randomness may be used for demo identifiers, but is not proof of ticket authenticity.
- Prototype must clearly distinguish simulated security decisions from real server validation.

## 3. Decisions and assumptions
| ID | Rule | Status |
|---|---|---|
| D01 | Common login; redirect based on role | Agreed |
| D02 | Four dummy accounts; no self-registration | Agreed |
| D03 | No payment; use Claim Ticket terminology | No payment agreed; wording recommended |
| D04 | Single ticket type per event; organizer sets capacity | Agreed direction; capacity workflow proposed |
| D05 | Maximum five tickets per holder per event | Provisional; configurable constant |
| D06 | QR credential rotates every 30 seconds while QR page is open | Agreed direction; automatic renewal proposed |
| D07 | Successful scan consumes ticket exactly once | Agreed |
| D08 | Transfer code visible to sender, entered by intended recipient; three failed attempts or five-minute expiry cancels transfer | Agreed |
| D09 | Pending transfer blocks QR generation and admission | Proposed safety rule |
| D10 | Accepted transfer changes owner, invalidates old QR, preserves ticket ID | Required behavior |
| D11 | Staff can scan published events in demo; no assignment management | Proposed simplification |
| D12 | English UI, Indonesian report; Asia/Jakarta event display | Proposed, consistent with current UI |
| D13 | Organizer cannot claim tickets; staff cannot transfer or issue tickets | Proposed role boundary |

Do not silently expand provisional rules into production requirements. Raise incompatible existing code or unclear requirements before implementation.

## 4. Roles and navigation

### Shared authentication
Login provides both the seeded email/password form and a compact 2x2 quick-login grid for the four seeded demo accounts (Organizer, Holder A, Holder B, Staff). Redirect organizer to organizer dashboard, holder to Holder Dashboard (`pages/holder/dashboard.html`), staff to Scanner. Logout clears active demo session, not ticket data. Direct URL access to another role's page must redirect to login or appropriate role home. These are usability guards only, not authorization security.

### Organizer
Dashboard -> Create Event -> Event Detail -> Issue Tickets -> Dashboard.
Dashboard displays event cards and Add Event. Event detail displays banner, title, schedule, venue, description and counts of issued, unclaimed, claimed and used tickets. No revenue charts.
Create event form: name, date/time, venue, description, optional local/demo banner selection, ticket capacity (positive integer). Save creates event record. For prototype, creating an event also issues the configured number of unique unclaimed tickets in one store update; show confirmation and event detail. Do not issue a second batch accidentally. Event editing, deletion, cancellations and capacity changes after issue are out of scope unless approved.

### Holder
My Tickets <-> Find Tickets -> Event Detail -> Claim Ticket -> My Tickets.
My Tickets -> Ticket Detail -> Show QR OR Transfer Ticket.
Notifications -> Transfer Verification -> My Tickets.
My Tickets is default landing page. Find Tickets lists claimable events, with simple search/filter; show sold-out/unavailable state (use 'No tickets remaining', not sales language). Claim exactly one ticket per action, subject to available capacity and provisional five-ticket limit. Show confirmation and prevent rapid duplicate submissions. No cart or payment.
My Tickets shows owned tickets and their status; includes used tickets as history. Cards show event name, ticket reference and status. Ticket Detail shows event information, current owner and actions only when eligible. QR and transfer actions disabled for used or pending-transfer tickets.

### Staff
Login -> Scanner -> Validation Result -> Scan Again.
Scanner is default landing page. Camera access requested only when necessary; support a fallback manual credential input to demonstrate workflow if camera or decoder is unavailable. Never show success merely because camera detects an image. Scanner displays processing, permission denied, unavailable camera, malformed credential and valid/invalid results. Stop camera when leaving scanner and prevent repeated submissions during processing.

## 5. Page inventory and route contract
Reuse existing routes where sensible. Proposed new routes may be adjusted after repository inventory, but all links and guards must be updated consistently.

| ID | Route | Purpose |
|---|---|---|
| PUB-01 | `index.html` | Optional existing landing page; login CTA; no purchase flow |
| PUB-05 | `pages/public/login.html` | Shared login |
| ORG-01 | `pages/organizer/dashboard.html` | Event cards, Add Event |
| ORG-02 | `pages/organizer/create-event.html` | Event form |
| ORG-03 | `pages/organizer/event-detail.html?id=...` | Details and ticket counts |
| HLD-05 | `pages/holder/tickets.html` | My Tickets |
| HLD-12 | `pages/holder/dashboard.html` | Holder Dashboard (event discovery & owned tickets) |
| HLD-13 | `pages/holder/event-detail.html?id=...` | Claim Ticket |
| HLD-06 | `pages/holder/ticket-detail.html?id=...` | Ticket details and actions |
| HLD-14 | `pages/holder/ticket-qr.html?id=...` | Dynamic QR/credential and countdown |
| HLD-07 | `pages/holder/ticket-transfer.html?id=...` | Recipient input and sender code state |
| HLD-08 | `pages/holder/transfers.html` | Incoming transfer notifications |
| HLD-09 | `pages/holder/transfer-detail.html?id=...` | Recipient code verification |
| STF-01 | `pages/staff/scanner.html` | Camera/manual validation |
| STF-02 | `pages/staff/validation-result.html` | Latest result and Scan Again |

Existing public Explore/Event Detail may be reused or adapted instead of duplicating markup, provided holder guards and Claim Ticket navigation are correct. Keep existing homepage as optional entry; do not spend time redesigning it. Legacy checkout, order-summary, payment-status, orders, register and other out-of-scope routes must be removed from active navigation; archive rather than delete until explicitly approved. Remove or redirect broken Search links to Find Tickets for holders; public navigation must not point to missing pages.

## 6. Demo data contract
Use one namespaced, versioned localStorage store, e.g. `goodevent_prototype_v2`. Do not silently overwrite the legacy `goodevent_demo_store`. Use a separate session key. All pages access state via shared functions, not direct ad hoc writes. Provide explicit demo reset with confirmation. Handle malformed or missing data safely. Use ISO timestamps and compare time using milliseconds. IDs are opaque strings. No real user information.

```js
{
  schemaVersion: 2,
  users: [{ id, username, email, displayName, role }],
  events: [{ id, organizerId, title, description, venue, startsAt, banner, capacity, status }],
  tickets: [{ id, eventId, ownerId, status, ownershipVersion, issuedAt, claimedAt, usedAt }],
  transfers: [{ id, ticketId, senderId, recipientId, demoCode, status, createdAt, expiresAt, failedAttempts, resolvedAt }],
  qrCredentials: [{ id, credentialId, ticketId, eventId, holderId, ownerId, ownershipVersion, nonce, demoToken, issuedAt, expiresAt, revokedAt, revokedReason }],
  scanHistory: [{ id, ticketId, eventId, staffId, outcome, decision, reason, scannedAt }]
}
```

`ownerId` is null for unclaimed tickets. Demo code/token storage is intentionally not secure; do not use real credentials or private keys. Seed data and credentials are fictional and visibly labeled demo-only. Use two holder accounts and at least two events; seed an active ticket to make the transfer and scanner demo easy. Derive notification records from incoming transfers; no separate notification service required. Keep expired credential and transfer cleanup bounded. Separate persistence, business simulation and page rendering. One read-modify-write operation per state transition; localStorage does not supply reliable concurrent transactions. Sequential single-browser demos are supported; cross-device synchronization and concurrent admission correctness require backend.

## 7. State and business rules
Event status: `published` (prototype default); other lifecycle management out of scope.
Ticket status: `available`, `active`, `transfer_pending`, `used`.
- Issue: create unique `available` tickets with no owner.
- Claim: available -> active; set owner; enforce capacity and per-event cap.
- Start transfer: active -> transfer_pending; owner remains sender.
- Cancel/expire: transfer_pending -> active; owner remains sender.
- Accept: transfer_pending -> active; owner becomes recipient; increment ownershipVersion; invalidate existing credentials.
- Admit: active -> used; set usedAt; invalidate credentials.
- Used tickets cannot transfer or generate QR.
- Count all owned tickets for the provisional per-event cap, including used tickets; recheck recipient limit on acceptance. Pending incoming transfers do not count as owned. This interpretation is provisional.
- Do not trust IDs passed in URL; check record existence and demo role/ownership on every operation.

Transfer statuses: `pending`, `accepted`, `cancelled`, `declined`, `expired`. Resolve expiration before processing relevant reads/actions; do not rely solely on a countdown. No ownership change on invalid code, decline, cancellation, or expiration.

## 8. Dynamic QR prototype
1. Active owner opens QR page; request a demo credential through shared service.
2. Credential contains an opaque demo token, ticket reference, ownership version and expiry metadata in the demo store. The displayed credential must change every 30 seconds, not merely reset a timer.
3. Countdown is based on `expiresAt - Date.now()`, not decrement-only timing. Refresh creates a replacement credential and invalidates the previous one; expiry is checked on scan.
4. Recheck ownership and ticket eligibility before renewal; stop timers when page is left. If ownership changes, display inaccessible state.
5. Show `DEMO CREDENTIAL — NOT VALID FOR REAL ENTRY`.
6. A scannable QR requires an actual encoder and decoder. First inspect existing locally available libraries. Do not invent QR graphics or claim a decorative pattern can be scanned. If no library is available, use clearly labeled text credential and manual scanner input as a working fallback; obtain approval before adding a locally bundled QR library. Browser-native camera detection is optional and support-dependent; report availability honestly.

Future backend contract: server-issued short-lived signed credential, server clock, Ed25519 signature verification, ownership/version checks and atomic one-time consumption. No private signing key in frontend. Rotation reduces screenshot replay window but does not prevent live sharing or replay within the valid period. Backend team owns cryptographic implementation.

## 9. Transfer prototype
- Sender opens eligible ticket -> enters recipient username/email -> confirm recipient and start transfer.
- Verify recipient exists, is holder, is not sender, is within cap; one pending transfer per ticket. Show neutral error when recipient cannot be selected.
- Generate a six-digit demo code using browser cryptographically secure randomness if available; display only in sender UI. Store demo code for simulation only. Sender communicates code to recipient outside the app; no real email/message integration.
- Recipient sees incoming pending notification in header bell and Transfers page. Notification opens detail with event, sender, expiry countdown, remaining attempts and code input.
- Expiry: five minutes from creation; three incorrect submissions cancel. Reject malformed input with clear validation; count actual well-formed incorrect verification attempts. No resend/reset attempts in same transfer.
- Recipient identity, ticket status, expiry and attempt count checked before acceptance. Recheck recipient cap. Wrong recipient cannot access or verify transfer.
- Success updates owner, ownership version, ticket state and transfer state together; old credentials revoked. Sender no longer sees ticket as owned. Failure/expiry restores active ticket to sender.
- Sender can see current transfer status; explicit manual cancellation is optional and not required for MVP.
- Refresh notifications and state on page focus, relevant storage events, and before actions. Same-browser sequential login/logout is supported; simultaneous independent accounts in tabs are not guaranteed by a shared localStorage session. Do not claim cross-device real-time notifications.

Future backend contract: server-generated secure random code, server-side secret-keyed verification (e.g. HMAC) rather than plain low-entropy code hash, recipient binding, expiry, rate limit, atomic ownership update and credential revocation. Backend team chooses final algorithms. Verification code is not a substitute for digital signature.

## 10. Scanner simulation
Service receives demo token and staff identity. Check role, credential format, ticket existence, simulated signature hook, stored credential consistency, ticket usage, revocation/ownershipVersion/owner match, pending transfer lock, expiry, and event authorization in deterministic priority order. Successful scan marks ticket used, consumes its credentials, and records outcome in one store update. Repeated scans are rejected as `ALREADY_USED`. Supported result codes: `VALID`, `EXPIRED`, `INVALID_SIGNATURE` (simulated), `INVALID_CREDENTIAL`, `ALREADY_USED`, `REVOKED`, `TRANSFER_PENDING`, `NOT_FOUND`, `MALFORMED_QR`, `UNAUTHORIZED`.
Display clear result inline on `pages/staff/scanner.html` (two-column layout) with event and ticket reference where appropriate; do not expose unnecessary data. Result must originate from the centralized validation engine, not hardcoded success. Clearly label all outcomes as demo validation (and `TEST MODE` for isolated fixture tests VAL-01..VAL-11). In real integration, only API response can authorize entry; network error must never be interpreted as valid.

## 11. UI and design requirements
- Preserve existing palette, typography, tokens and layout. Reuse navbar, cards, buttons, badges, fields and footer components. Shared styles must be in shared CSS (not only homepage stylesheet). Inspect actual selector locations before moving them.
- Role navigation: organizer Dashboard; holder My Tickets / Find Tickets / notification bell; staff Scanner. All roles logout. Login is standalone auth card. Public landing optional.
- Footer: same shared design where used; correct nested relative paths; no missing page links. Avoid duplicate CSS and page-specific copies.
- Responsive at 375px, 768px and desktop; no overflow. Semantic HTML, labeled inputs, keyboard accessible controls, visible focus, status messages and readable countdowns. Do not announce every second to screen readers.
- Each data-driven page handles loading (when relevant), empty, missing/invalid ID, forbidden access, validation failure, storage failure and successful operation. Disable repeated submissions while processing.
- Render untrusted/user data with textContent or equivalent safe DOM APIs. Do not interpolate arbitrary input into HTML.

## 12. Proposed frontend service boundary
Adapt names to existing architecture instead of creating duplicate services. Shared functions should return predictable data/errors and support later replacement with async API calls.

| Service | Operations | Future API responsibility (illustrative) |
|---|---|---|
| Auth | login, logout, getSession, requireRole | POST /auth/login; GET /auth/me |
| Events | listEvents, createEvent, getEvent | GET/POST /events |
| Tickets | listOwnedTickets, claimTicket, getTicket | POST /events/:id/claim; GET /tickets |
| QR | issueCredential, revokeCredential | POST /tickets/:id/qr |
| Transfers | createTransfer, listIncoming, verifyTransfer, expireTransfers | POST /tickets/:id/transfers; POST /transfers/:id/verify |
| Scanner | validateAndConsume | POST /scans/validate |

These endpoints are suggestions for frontend/backend discussion, not a finalized API contract. Future backend returns authoritative roles, ownership, timestamps, eligibility, counts, QR credentials and validation outcomes. Frontend never stores production signing secrets, decides real authorization, or confirms admission without backend response.

## 13. Acceptance tests
Use real browser tests where possible. Source inspection alone is not a pass.
- All four dummy accounts log in to correct role; incorrect credentials fail; direct cross-role page access blocked in demo.
- Organizer creates event; expected number of distinct available tickets and event counts persist after reload.
- Holder claims ticket; capacity decreases; sixth claim per event rejected under provisional rule; unavailable event rejected.
- Ticket details show accurate state; invalid ID and another holder's ticket inaccessible.
- QR countdown and token change after 30 seconds; prior token rejected; used/pending/other-owner ticket cannot request QR.
- Transfer to second holder succeeds with correct code; wrong recipient blocked; three wrong codes cancel; five-minute expiry restores sender; recipient cap enforced; stale QR invalid after transfer.
- Scanner valid credential consumes ticket; repeated scan rejected; expired/unknown/revoked credential rejected; camera permission failure has fallback.
- Store persists across reload and sequential account switching; corrupt data displays explicit reset option; no silent data loss.
- No active links to checkout/payment/missing pages; footer CSS actually loads; desktop/mobile layouts verified; no console errors during demo.
- If QR library unavailable, explicitly report camera-based decoding as not implemented and test manual token flow instead.

## 14. Implementation and agent workflow
Phase 0 — AGY: read current spec and repository, compare v1.1 vs v2.0, inventory existing files and dependencies. Update spec only; no application changes. Report conflicts and route reuse plan.
Phase 1 — AGY: consolidate demo auth/store, role navigation and claim flow; reuse existing pages; remove legacy payment navigation. Copilot: review state logic and role guards.
Phase 2 — AGY: implement organizer event issuance and holder wallet/QR flow as a coherent batch. Copilot: review counts, expiry logic and regressions.
Phase 3 — AGY: implement transfer and notification flow, then staff validation. Copilot: review ownership, attempts, expiry, token invalidation and one-time consumption.
Phase 4 — browser end-to-end demo, responsive checks, cleanup and handoff API contract to backend team. Do not claim security or integration readiness beyond tested functionality.

Use Git checkpoint before each implementation phase if repository is initialized. Never let both agents edit the same files concurrently. Each implementation report lists changed files, test evidence, unresolved blockers and mock-vs-real limitations. Do not implement backend or introduce dependencies without explicit approval.

## 15. Definition of done
A functional, clearly labeled frontend prototype supports the four-account sequential demo: organizer creates event and issues tickets -> holder A claims -> holder A initiates transfer -> holder B verifies -> holder B displays rotating credential -> staff validates once -> duplicate scan fails. No payment is involved. The demo also demonstrates expired QR, wrong transfer code and expired transfer. All core routes work with consistent UI; backend-dependent security behavior is explicitly simulated. Final algorithms, database, API contract and deployment are owned by the backend/integration phase.
