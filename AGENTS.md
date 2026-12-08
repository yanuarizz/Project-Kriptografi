# AGENTS.md — GoodEvent

Version 2.0. Rules for AI agents and contributors working on the GoodEvent frontend prototype.

This file defines **how to work**. The authoritative product specification is `spec.md` (GoodEvent v2.0). `spec-v1.1.md` is historical reference only and must not override v2.0.

## 1. Project Overview

GoodEvent is a standalone frontend prototype for event ticket issuance, ownership, secure-transfer simulation, rotating demo QR credentials, and QR-based admission simulation.

The academic focus is ticket security and cryptography concepts, not commercial ticket sales. The implementation is a frontend prototype only and does not provide production security architecture or backend authorization.

Audiences:

- Public Visitor: views the optional landing page and shared login entry.
- Holder: claims demo tickets, views My Tickets, displays demo credentials, and participates in simulated transfers.
- Organizer: creates events and issues a configured batch of demo tickets.
- Staff: uses the scanner demo and receives simulated validation outcomes.

## 2. Source of Truth

When sources disagree, the higher-priority source wins:

1. Current task instructions from the project owner.
2. `spec.md` v2.0: requirements, routes, state rules, and the active decision list in §3.
3. This file.
4. Existing code.
5. Historical `spec-v1.1.md` only for identifying and removing legacy behavior; it is never an active source of requirements.

Once `css/tokens.css` exists, it is the source of truth for design token values.

Rules:

- Do not copy token values (colors, spacing, breakpoints) into prose or into new files. Reference the token.
- If two sources conflict, resolve the conflict using the source hierarchy above. Stop and ask for clarification only if the hierarchy cannot resolve the conflict or an authoritative requirement is ambiguous.
- Active v2.0 decisions are D01–D13 in `spec.md` §3:
  - **Agreed** or **Required** decisions are authoritative.
  - **Proposed** decisions may be followed for new work and reported as v2.0 proposed decisions.
  - **Provisional** decisions must not be expanded into production rules; keep their scope and configuration explicit.
- `spec-v1.1.md` purchase, checkout, payment, public registration, pricing, category, order-history, and sales requirements are obsolete unless the owner explicitly restores them.

## 3. Technology Stack

- HTML5
- CSS3
- Vanilla JavaScript ES modules

Strict rules:

- Do not use React, Vue, Angular, or other frontend frameworks.
- Do not use Tailwind CSS or any CSS framework.
- Do not install dependencies without explicit approval. This includes npm packages, bundlers, icon libraries, QR libraries, and cryptography libraries.
- Do not add a build step.
- Do not load anything from external hosts (CDN scripts, web fonts, hotlinked images). Everything is served locally.
- Prefer native browser capabilities.
- Do not implement backend logic unless explicitly requested.
- Preserve the existing Modern Editorial, Coral-led design and local assets.

## 4. Project Structure

Do not move or rename existing files without approval. New files follow this layout (see `spec.md` §5):

```
index.html
assets/
  images/  icons/  fonts/
css/
  tokens.css
  base.css
  components.css
  pages/
js/
  components/
  data/
  pages/
  utils/
pages/
  public/  holder/  organizer/  staff/  shared/
```

Naming:

- Files and folders: `kebab-case`.
- CSS classes: BEM style (`block__element--modifier`).
- JavaScript: `camelCase` for variables/functions and `PascalCase` for classes.
- Constants: `UPPER_SNAKE_CASE`.
- Mock data files: `<name>.mock.js`.

Use `spec.md` §5 as the route-to-file contract. Reuse existing routes instead of duplicating pages. Do not invent routes outside the contract.

## 5. Design Guidelines

Design values are defined in `spec.md` §11 and implemented in `css/tokens.css`.

CSS rules:

- Use tokens. No raw hex, ad-hoc spacing, or ad-hoc shadows in component CSS.
- Do not add colors, fonts, spacing, breakpoints, or token values without approval.
- Reuse existing components before creating new ones.
- Cards use a 1px border and the card radius token. Do not nest cards inside cards.
- No decorative gradients. An image scrim for text legibility is allowed.
- Interactive elements define default, hover, focus-visible, active, and disabled states using tokens.
- Avoid inline styles.

## 6. Responsive Design

Every new interface must support desktop, tablet, and mobile.

- Write CSS mobile-first with `min-width` media queries.
- Use the breakpoints documented in `spec.md` §11.
- No horizontal page overflow from 320px upward. Wide tables scroll inside their own container.
- Interactive targets are at least 44×44px on touch layouts.
- Staff scanner pages are designed for one-handed mobile use first.

## 7. Accessibility

Target: WCAG 2.2 AA (`spec.md` D12/D13 and §11).

- Use landmarks (`header`, `nav`, `main`, `footer`) and one `h1` per page.
- Use `<button>` for actions and `<a>` for navigation.
- Every form control has a visible `<label>`; associate errors with fields.
- Give images meaningful `alt`, or `alt=""` for decorative images.
- Everything works with keyboard and has visible focus in a logical order.
- Pair status text with an icon or explicit label; do not convey status by color alone.
- Disclosure controls set `aria-expanded` and `aria-controls`.
- Respect `prefers-reduced-motion`; do not announce every countdown second to screen readers.
- Set `lang` on `<html>` and include a skip link to `main`.
- Use tokenized text contrast variants for success, warning, and danger text.

## 8. Coding Standards

HTML:

- Use semantic elements and an ordered heading hierarchy.
- Avoid unnecessary nested elements.
- Keep user-facing text out of attributes that are not meant for users.

CSS:

- Use descriptive class names and group styles by component.
- Avoid duplicate declarations and unnecessary `!important`.
- Keep responsive styles next to the component they affect.

JavaScript:

- Prefer `const` and `let`; use descriptive names.
- Separate persistence, business simulation, and page rendering.
- Use ES modules and one shared state/store module.
- No inline event handlers, unnecessary globals, or `eval`.
- Render dynamic and untrusted text with `textContent` or DOM APIs. Do not use `innerHTML` with dynamic data.
- Handle loading, empty, missing/invalid ID, forbidden-access, validation-failure, storage-failure, and success states.
- Disable repeated submissions while processing.
- Remove debugging output before finishing.

## 9. Prototype Security Boundary

The frontend prototype may simulate security, but it must never be represented as production-secure.

- Role-based guards and direct-link checks are usability controls only, not authorization security.
- Frontend staff validation must use shared prototype state to simulate credential verification, expiry, ticket ownership, and ticket usage. It may display explicitly labeled `DEMO VALID` or `DEMO INVALID` results. These results do not authorize real admission. Production admission requires backend verification and authorization. Never treat camera detection alone or a network error as successful validation.
- Clearly label QR values and validation outcomes as `DEMO CREDENTIAL` or demo validation.
- Browser-generated randomness is not proof of authenticity and must not be described as real signing or cryptography.
- QR data is an opaque demo token with demo expiry metadata, not a production credential.
- Rotation, transfer codes, ownership versions, and revoke checks are frontend simulations unless backed by server verification.
- No private signing keys, production secrets, real passwords, or real credentials belong in source, mock data, or browser storage.
- The future backend owns server clocking, authenticated APIs, signed credentials, HMAC verification, rate limits, atomic updates, and one-time consumption.
- Never store real credentials or private keys in the repository or browser storage.

## 10. Browser Storage Limitations

`spec.md` §6 requires one namespaced, versioned `localStorage` store, for example `goodevent_prototype_v2`, with a separate session key and explicit demo reset.

- Do not silently overwrite the legacy `goodevent_demo_store`.
- All pages access state through shared functions; do not use direct ad hoc writes.
- Account data, events, tickets, transfers, QR credentials, and scan history are fictional demo state.
- `localStorage` and `sessionStorage` are not secure secret stores. Their contents are user-modifiable and visible in browser developer tools.
- Browser storage is not a database: it provides no reliable concurrent transactions, server-side authentication, encryption, audit integrity, or cross-device synchronization.
- One read-modify-write operation is the best-supported prototype pattern. Sequential single-browser demos are supported only.
- Same-browser tabs and shared session state are not guaranteed to provide simultaneous-account or real-time behavior.
- Cross-device notifications, scanner admission, transfer acceptance, ownership updates, and QR validity require a real backend in production.
- Handle missing, malformed, mismatched-schema, and failed-storage cases safely; do not silently lose or overwrite state.
- Explicitly provide demo reset with confirmation.
- Logout clears the active demo session, not persisted ticket data.

## 11. Mock Data and Undefined Rules

- Backend-dependent behavior uses mock data from `js/data/` and shared prototype services.
- Every mock file starts with `// MOCK DATA`. Label placeholder copy and local placeholder images as mock where relevant.
- Mock data is never written inline in HTML or component code.
- Do not invent commercial or security rules.
- For an open or unclear v2.0 rule, build only the neutral UI, leave a `TODO(Q-xx)` comment if a question identifier is known, and list it under Open questions touched in the report.
- Do not silently convert provisional D05 or other provisional/proposed rules into final production requirements.
- Links to missing routes use only `spec.md` §5. Legacy checkout, order summary, payment status, public registration, and other out-of-scope routes must not appear in active navigation. Archive rather than delete them until explicitly approved.

## 12. Agent Workflow

Before starting:

1. Read the relevant requirements in `spec.md` and §3 decisions.
2. Inspect only relevant repository files.
3. Inventory existing components, styles, tokens, routes, and dependencies.
4. Follow the v2.0 design and state model.

During implementation:

1. Work only within the requested scope.
2. Reuse existing components and routes.
3. Avoid modifying approved sections outside scope.
4. Do not introduce dependencies.
5. Do not invent backend or production-security behavior.

After implementation, verify, report, and stop at the requested scope.

## 13. Verification Checklist

Serve the project from localhost with `python -m http.server 8000`. Do not open pages via `file://`.

Before reporting, confirm as applicable:

- [ ] No console errors or warnings.
- [ ] No network requests to external hosts.
- [ ] Layout checked at 320, 375, 768, 1024, and 1280px with no horizontal overflow.
- [ ] Keyboard-only walkthrough works and focus is visible and logical.
- [ ] Only tokens are used; no raw colors or ad-hoc spacing.
- [ ] One `h1`; heading order and controls/images are labelled.
- [ ] v2.0 routes and role navigation work without broken or legacy checkout/payment links.
- [ ] Demo security and mock-vs-real boundaries are clearly labeled.
- [ ] Browser storage reset, reload, malformed-state, and storage-failure behavior are not silently destructive.

State which items could not be verified instead of assuming they pass.

## 14. Scope Control

- Never implement additional features without approval.
- Never redesign approved components without approval.
- Never overwrite existing files without inspection.
- Ask for clarification when requirements conflict.
- Do not repeat completed work unnecessarily.
- `spec.md` v2.0 defines prototype requirements; it is not permission to implement every feature at once.

## 15. Report Format

After implementation, report:

1. Modified and created files.
2. Implementation decisions, including Proposed or Provisional v2.0 decisions followed (reference D01–D13).
3. Responsive behavior at mobile, tablet, and desktop.
4. Verification performed and items not verified.
5. Known issues and missing route links.
6. Unfinished requirements.
7. Open questions touched (Q-xx).
8. Any mock-vs-real security limitations introduced or left unresolved.

## 16. Important Principle

Prioritize maintainability, consistency, and correctness over unnecessary complexity.

Implement only what the current task requires. The frontend must remain clearly identified as a demo, never production-secure, and never able to claim that server-side cryptographic or authorization guarantees exist.
