# GoodEvent — Product Specification

**Document Version:** 1.1
**Project Status:** Frontend Development
**Current Stack:** HTML, CSS, Vanilla JavaScript

### Changes in 1.1

- No v1.0 business rule was changed.
- Added state tables for events, tickets, transfers, and validation results (§4.6, §5, §6). Each row is marked **Defined** (already stated in v1.0), **Proposed**, or **Open**.
- Added a frontend file map, shared-state IDs (SHR-xx), and a page priority map (§7).
- Replaced §9 with Design Foundations (derived tokens, typography, spacing, breakpoints, accessibility).
- Expanded §10 with the Homepage specification (PUB-01).
- Added §12 Decision Log and Open Questions.

---

## 1. Product Overview

GoodEvent is a hybrid event discovery, ticketing, and event management platform.

The platform allows users to discover events, purchase digital tickets, manage ticket ownership, organize events, and validate tickets at event entrances.

GoodEvent combines three main capabilities:

1. Event marketplace and discovery.
2. Digital ticket purchasing and ownership management.
3. Event operations and ticket validation.

The meaning of "hybrid" is not yet defined (see Q-01).

## 2. Product Goals

- Provide a simple event discovery experience.
- Make digital ticket purchasing straightforward.
- Help organizers manage events and ticket sales.
- Enable reliable ticket validation at event entrances.
- Provide different interfaces based on user roles.

## 3. User Roles

The platform has four audiences: one unauthenticated (Public Visitor) and three authenticated roles (Holder, Organizer, Staff). How accounts receive roles is not yet defined (see Q-02, Q-03, Q-04).

### 3.1 Public Visitor

Users who have not logged in.

Capabilities:
- Browse published events.
- Search and filter events.
- View event details.
- Register and log in.

### 3.2 Holder

Users who purchase or own tickets.

Capabilities:
- Discover events.
- Purchase tickets.
- View order history.
- Access digital tickets.
- Transfer eligible tickets.
- Accept or reject incoming ticket transfers.
- Manage their profile.

### 3.3 Organizer

Users who create and manage events.

Capabilities:
- Create and edit events.
- Publish events.
- Manage ticket categories and quotas.
- View attendees.
- Monitor transactions.
- Assign event staff.
- View attendance reports.

### 3.4 Staff

Users assigned by organizers to specific events.

Capabilities:
- Access assigned events.
- Scan ticket QR codes.
- Validate ticket status.
- Search tickets manually.
- View attendance history.

Staff must not access events to which they are not assigned.

---

## 4. Core Features

### 4.1 Event Discovery

- Public event listing.
- Event search.
- Category filtering.
- Event detail pages.
- Event information and ticket availability.

### 4.2 Event Management

- Create events.
- Edit event information.
- Manage event publication status.
- Create ticket categories.
- Set ticket prices and quotas.
- Manage event staff.

### 4.3 Ticket Purchasing

Expected flow:

Discover Event → Event Detail → Select Ticket → Checkout → Payment → Payment Confirmation → Ticket Issued.

Business rules:
- Ticket ownership is not granted before payment confirmation.
- Ticket issuance must follow successful payment confirmation.
- Each issued ticket must have a unique identifier.

Order and payment statuses, payment windows, and pricing rules are not yet defined (see Q-05, Q-06, Q-07).

### 4.4 Digital Ticket

- Display ticket information.
- Display unique QR code.
- Show ticket status.
- Provide ticket details to the holder.

The QR code encodes an opaque token, not the ticket ID (D-06).

### 4.5 Ticket Transfer

Expected flow:

Select Ticket → Enter Recipient → Transfer Pending → Recipient Decision → Ownership Updated.

Business rules:
- Transfers require recipient acceptance.
- A pending transfer does not immediately change ownership.
- Accepted transfers invalidate the previous ticket credential.
- A new credential must be issued to the recipient.
- Rejected or cancelled transfers must preserve the original ownership.

Transfer states:

| State | Source |
|---|---|
| Pending | Defined (§4.5) |
| Accepted | Defined (§4.5) |
| Rejected | Defined (§4.5) |
| Cancelled | Defined (§4.5) |
| Expired | Open (Q-10) |

Eligibility, recipient identification, expiry, and cancellation rights are not yet defined (see Q-08, Q-09, Q-10).

### 4.6 Ticket Validation

Staff scan tickets using the device camera.

Validation must check:
- Ticket existence.
- Ticket validity.
- Event association.
- Ticket ownership and current credential.
- Previous check-in status.
- Revocation status.

Validation outcomes:

| Result | Access |
|---|---|
| Valid | Granted |
| Already Used | Denied |
| Invalid | Denied |
| Revoked | Denied |

Validation must prevent duplicate check-ins through atomic server-side processing.

Mapping of conditions to outcomes:

| Condition | Result | Status |
|---|---|---|
| Ticket does not exist | Invalid | Proposed |
| Ticket belongs to a different event | Invalid | Proposed |
| Ticket status Active and not yet checked in | Valid | Defined (§6) |
| Ticket status Used | Already Used | Defined |
| Ticket status Revoked | Revoked | Defined |
| Credential superseded by a transfer | Invalid (recommended) | Open (Q-15) |
| Ticket status Pending Payment or Refunded | Invalid (recommended) | Open (Q-15) |
| Ticket status Transfer Pending | Denied under a literal reading of §6; result label undecided | Open (Q-15) |
| Event not Ongoing, or outside check-in window | Undecided | Open (Q-14) |

Frontend rule derived from atomic server-side processing (Proposed): the UI never shows Valid without a server confirmation. When the server cannot be reached, the UI shows a distinct "Unable to verify" state. It is not one of the four results and does not grant access (see Q-16).

---

## 5. Event Lifecycle

Event statuses:

- Draft
- Published
- Ongoing
- Completed
- Cancelled

Expected lifecycle:

Draft → Published → Ongoing → Completed.

Cancelled is a separate terminal state.

Only published events are publicly discoverable.

Transitions:

| Transition | Trigger | Status |
|---|---|---|
| Draft → Published | Organizer publishes the event | Defined (§4.2) |
| Published → Ongoing | Undecided (automatic by time, or manual) | Open (Q-11) |
| Ongoing → Completed | Undecided (automatic by time, or manual) | Open (Q-11) |
| Any non-terminal status → Cancelled | Allowed source states and effect on sold tickets undecided | Open (Q-12) |
| Published → Draft (unpublish) | Undecided | Open (Q-13) |

Note: read literally, "only published events are publicly discoverable" would hide Ongoing events. Whether Ongoing events stay visible or purchasable is undecided (Q-11).

---

## 6. Ticket Lifecycle

Ticket statuses:

- Pending Payment
- Active
- Transfer Pending
- Used
- Revoked
- Refunded

The ticket status must reflect its actual business state.

A ticket cannot be checked in unless it is valid and active.

Transitions:

| Transition | Trigger | Status |
|---|---|---|
| (none) → Pending Payment | Order created | Implied by the status list; confirm with Q-05 |
| Pending Payment → Active | Payment confirmation | Defined (§4.3) |
| Pending Payment → expired or failed | Payment failure or timeout | Open (Q-05, Q-06) |
| Active → Transfer Pending | Holder starts a transfer | Defined (§4.5) |
| Transfer Pending → Active, same owner | Transfer rejected or cancelled | Defined (§4.5) |
| Transfer Pending → Active, new owner | Recipient accepts; previous credential invalidated; new credential issued | Defined (§4.5) |
| Transfer Pending → Active, same owner | Transfer expires | Open (Q-10) |
| Active → Used | Successful check-in | Defined (§4.6) |
| Active → Revoked | Who may revoke, and why | Open (Q-18) |
| Any status → Refunded | Refund management is P2; rules undecided | Open (Q-12) |

---

## 7. Application Structure

Routes below are the canonical logical routes. In the frontend phase each page is a static HTML file, and dynamic values are passed as query parameters (D-01). Route paths are unchanged from v1.0; known inconsistencies are tracked in D-12.

### Public Pages

| ID | Page | Route | Frontend file (Proposed) |
|---|---|---|---|
| PUB-01 | Homepage | / | `index.html` |
| PUB-02 | Explore Events | /events | `pages/public/events.html` |
| PUB-03 | Search | /search | `pages/public/search.html?q=` |
| PUB-04 | Event Detail | /events/:slug | `pages/public/event-detail.html?slug=` |
| PUB-05 | Login | /login | `pages/public/login.html` |
| PUB-06 | Register | /register | `pages/public/register.html` |
| PUB-07 | Forgot Password | /forgot-password | `pages/public/forgot-password.html` |

### Holder Pages

| ID | Page | Route | Frontend file (Proposed) |
|---|---|---|---|
| HLD-01 | Holder Home | /holder | `pages/holder/home.html` |
| HLD-02 | Checkout | /checkout/:eventId | `pages/holder/checkout.html?eventId=` |
| HLD-03 | Order Summary | /orders/:id | `pages/holder/order-summary.html?id=` |
| HLD-04 | Payment Status | /payment/:id | `pages/holder/payment-status.html?id=` |
| HLD-05 | My Tickets | /holder/tickets | `pages/holder/tickets.html` |
| HLD-06 | Ticket Detail | /holder/tickets/:id | `pages/holder/ticket-detail.html?id=` |
| HLD-07 | Transfer Ticket | /holder/tickets/:id/transfer | `pages/holder/ticket-transfer.html?id=` |
| HLD-08 | Incoming Transfers | /holder/transfers | `pages/holder/transfers.html` |
| HLD-09 | Transfer Detail | /holder/transfers/:id | `pages/holder/transfer-detail.html?id=` |
| HLD-10 | Profile | /holder/profile | `pages/holder/profile.html` |
| HLD-11 | Order History | /holder/orders | `pages/holder/orders.html` |

### Organizer Pages

| ID | Page | Route | Frontend file (Proposed) |
|---|---|---|---|
| ORG-01 | Dashboard | /organizer | `pages/organizer/dashboard.html` |
| ORG-02 | My Events | /organizer/events | `pages/organizer/events.html` |
| ORG-03 | Create Event | /organizer/events/create | `pages/organizer/event-create.html` |
| ORG-04 | Edit Event | /organizer/events/:id/edit | `pages/organizer/event-edit.html?id=` |
| ORG-05 | Event Overview | /organizer/events/:id | `pages/organizer/event-overview.html?id=` |
| ORG-06 | Ticket Management | /organizer/events/:id/tickets | `pages/organizer/event-tickets.html?id=` |
| ORG-07 | Attendees | /organizer/events/:id/attendees | `pages/organizer/event-attendees.html?id=` |
| ORG-08 | Transactions | /organizer/events/:id/orders | `pages/organizer/event-orders.html?id=` |
| ORG-09 | Staff Management | /organizer/events/:id/staff | `pages/organizer/event-staff.html?id=` |
| ORG-10 | Attendance Report | /organizer/events/:id/reports | `pages/organizer/event-reports.html?id=` |
| ORG-11 | Organizer Profile | /organizer/settings | `pages/organizer/settings.html` |

### Staff Pages

| ID | Page | Route | Frontend file (Proposed) |
|---|---|---|---|
| STF-01 | Staff Home | /staff | `pages/staff/home.html` |
| STF-02 | Event Selection | /staff/events/:id | `pages/staff/event.html?id=` |
| STF-03 | QR Scanner | /staff/events/:id/scanner | `pages/staff/scanner.html?id=` |
| STF-04 | Validation Result | Scanner Overlay | Component: `js/components/validation-result.js` |
| STF-05 | Manual Search | /staff/events/:id/search | `pages/staff/search.html?id=` |
| STF-06 | Attendance History | /staff/events/:id/attendance | `pages/staff/attendance.html?id=` |
| STF-07 | Staff Profile | /staff/profile | `pages/staff/profile.html` |

### Shared States

IDs, routes, and files are Proposed. Routes are undecided (D-12).

| ID | State | Frontend file (Proposed) |
|---|---|---|
| SHR-01 | Unauthorized | `pages/shared/unauthorized.html` |
| SHR-02 | Not Found | `pages/shared/not-found.html` |
| SHR-03 | Session Expired | `pages/shared/session-expired.html` |
| SHR-04 | Account Settings | `pages/shared/account-settings.html` |
| SHR-05 | Notifications | `pages/shared/notifications.html` |

### Page Priority Map

The priorities in §8 are written as features, not pages. This map is derived from them.

| Priority | Pages | Basis |
|---|---|---|
| P0 | PUB-01, PUB-02, PUB-04, PUB-05, PUB-06, HLD-02, HLD-03, HLD-04, HLD-05, HLD-06, ORG-02, ORG-03, ORG-04, ORG-05, ORG-06, STF-01, STF-02, STF-03, STF-04 | Inferred from §8 P0 features |
| P1 | HLD-07, HLD-08, HLD-09, ORG-09, ORG-10, STF-05 | Inferred from §8 P1 features |
| P2 | SHR-05 | Inferred from "Notifications" in §8 P2 |
| Unassigned | PUB-03, PUB-07, HLD-01, HLD-10, HLD-11, ORG-01, ORG-07, ORG-08, ORG-11, STF-06, STF-07, SHR-01 to SHR-04 | Not covered by any priority (D-11) |

---

## 8. Development Priorities

### P0 — Core Platform

- Authentication and role-based access.
- Public event discovery.
- Event details.
- Event creation and publication.
- Ticket purchasing.
- Holder ticket wallet.
- Unique QR ticket.
- Staff ticket scanning and validation.

### P1 — Extended Operations

- Ticket transfers.
- QR credential regeneration.
- Manual ticket lookup.
- Attendance reports.
- Staff assignment.

### P2 — Advanced Features

- Advanced analytics.
- Refund management.
- Promotional codes.
- Notifications.
- Advanced permissions.

Dependency note: P0 staff scanning requires that staff can be linked to events, which is P1 staff assignment. In the frontend phase, mock assignment data stands in for it (see Q-04).

---

## 9. Design Foundations

Visual direction:
- Modern.
- Clean.
- Minimal.
- Trustworthy.
- Editorial event marketplace.

Theme: Light.

The interface should prioritize:
- Clear information hierarchy.
- Consistent spacing.
- Readable typography.
- Responsive layouts.
- Accessible interactive elements.

Refer to AGENTS.md for coding and design implementation rules. The values below are the initial contents of `css/tokens.css`. After that file exists it is the source of truth, and this section is updated only by the project owner.

### 9.1 Brand Palette (from v1.0)

| Token | Value | Use |
|---|---|---|
| `--color-primary` | #635BDB | Primary actions, links, focus ring |
| `--color-bg` | #FFFFFF | Page background |
| `--color-surface` | #F5F6F8 | Section and panel backgrounds |
| `--color-text` | #171923 | Body and headings |
| `--color-text-secondary` | #6B7280 | Meta text, captions |
| `--color-border` | #E5E7EB | Decorative dividers and card borders |
| `--color-success` | #16A36A | Icons, fills, large elements only |
| `--color-warning` | #D97706 | Icons, fills, large elements only |
| `--color-danger` | #DC2626 | Errors, destructive actions |

### 9.2 Derived Tokens (Proposed)

| Token | Value | Use |
|---|---|---|
| `--color-primary-hover` | #5249C4 | Hover state; text on primary tint |
| `--color-primary-active` | #453EA8 | Pressed state |
| `--color-primary-tint` | #EFEEFB | Selected states, light badges |
| `--color-text-secondary-strong` | #4B5563 | Secondary text on Surface backgrounds |
| `--color-border-input` | #868C98 | Input and control boundaries |
| `--color-success-text` | #0F7A4F | Success text |
| `--color-success-tint` | #E7F6EF | Success badge background |
| `--color-warning-text` | #92400E | Warning text |
| `--color-warning-tint` | #FEF3E2 | Warning badge background |
| `--color-danger-text` | #B91C1C | Danger text |
| `--color-danger-tint` | #FDECEC | Danger badge background |
| `--color-disabled-text` | #9CA3AF | Disabled controls (exempt from contrast) |
| `--color-overlay` | rgba(23, 25, 35, 0.55) | Modal and scanner overlay scrim |
| `--color-focus-ring` | var(--color-primary) | 2px outline, 2px offset |

### 9.3 Contrast Reference

Approximate ratios calculated by hand. Verify with a contrast tool before relying on them.

| Pair | Ratio | Result |
|---|---|---|
| Text on white | about 17:1 | Pass |
| Primary on white, and white on primary | about 5.2:1 | Pass AA |
| Primary on Surface | about 4.8:1 | Pass AA |
| Secondary text on white | about 4.8:1 | Pass AA |
| Secondary text on Surface | about 4.5:1 | Borderline; use `--color-text-secondary-strong` |
| Danger on white | about 4.8:1 | Pass AA |
| Success on white | about 3.2:1 | Fails for text; use `--color-success-text` |
| Warning on white | about 3.2:1 | Fails for text; use `--color-warning-text` |
| Border on white | about 1.2:1 | Decorative only |
| Input border on white | about 3.4:1 | Meets 3:1 for control boundaries |

Rules:
- Text needs 4.5:1, or 3:1 when it is large (18px regular and up, or 14px bold and up).
- Control boundaries and meaningful icons need 3:1.
- Status is never shown by color alone.

### 9.4 Typography

| Token | Value |
|---|---|
| `--font-sans` | system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif |
| `--font-size-xs` | 0.75rem (12px), badges and captions |
| `--font-size-sm` | 0.875rem (14px), meta text |
| `--font-size-base` | 1rem (16px), body; also the minimum for form inputs |
| `--font-size-lg` | 1.125rem (18px), lead paragraphs |
| `--font-size-xl` | 1.25rem (20px), card titles |
| `--font-size-2xl` | 1.5rem (24px), h3 |
| `--font-size-3xl` | 2rem (32px), h2 |
| `--font-size-4xl` | 2.5rem (40px), h1 on desktop; scales down to `--font-size-3xl` on mobile |
| `--line-height-body` | 1.6 |
| `--line-height-heading` | 1.2 |
| Weights | 400 body, 500 labels, 600 headings and buttons, 700 display |

The display typeface for the "editorial" feel is undecided (D-09). Until then, headings use `--font-sans`.

### 9.5 Spacing, Radius, Shadow

| Token | Value |
|---|---|
| `--space-1` to `--space-9` | 4, 8, 12, 16, 24, 32, 48, 64, 96 px |
| `--radius-sm` | 6px, buttons and inputs |
| `--radius-md` | 8px, cards |
| `--radius-lg` | 12px, dialogs and large media |
| `--radius-full` | 9999px, pills and avatars |
| `--shadow-sm` | 0 1px 2px rgba(23, 25, 35, 0.06) |
| `--shadow-md` | 0 8px 24px rgba(23, 25, 35, 0.12), popovers, dialogs, and open mobile menu only |

Cards use a 1px `--color-border` border and no shadow by default. There are no decorative gradients.

### 9.6 Layout and Breakpoints

Mobile-first. CSS custom properties cannot be used inside media queries, so the breakpoint values are repeated as a comment at the top of `css/tokens.css`.

| Name | Range | Media query |
|---|---|---|
| Mobile | 320–767px | Default styles |
| Tablet | 768–1023px | `min-width: 768px` |
| Desktop | 1024px and up | `min-width: 1024px` |
| Wide (optional) | 1280px and up | `min-width: 1280px` |

- Container max width: 1200px (`--container-max`).
- Page gutters: 16px on mobile, 24px on tablet, 32px on desktop.
- Section vertical padding: `--space-7` on mobile, `--space-8` from tablet upward.
- Minimum supported viewport: 320px.
- Interactive targets are at least 44×44px on touch layouts.

### 9.7 Motion

- `--duration-fast`: 120ms. `--duration-base`: 200ms.
- Transitions are limited to color, opacity, and transform.
- Under `prefers-reduced-motion: reduce`, transitions and animations are removed.

### 9.8 UI State Patterns (Proposed)

Every data-driven view defines these states where the mock data allows them:

- Loading
- Empty
- Error, with a retry action where one makes sense
- Offline

Validation results (STF-04) use an icon, a text label, and color together.

---

## 10. Current Development Scope

Current phase: Frontend foundation and homepage.

Technology:
- HTML5
- CSS3
- Vanilla JavaScript

Development restrictions:
- No frontend frameworks.
- No CSS frameworks.
- No dependencies without explicit approval.
- No backend implementation unless explicitly requested.

The initial homepage should establish the visual identity and navigation structure of GoodEvent.

Further pages will be implemented incrementally according to the application structure and development priorities.

Foundation deliverables for this phase:
- `css/tokens.css`, `css/base.css`, `css/components.css`.
- Shared site header and site footer components (D-03).
- The homepage (PUB-01) described below.

### 10.1 Homepage Specification (PUB-01)

**Version:** 1.3  
**Status:** Approved  
**Design Direction:** Editorial Event Marketplace

**Purpose.** Establish GoodEvent's visual identity as an event discovery and ticketing platform. Help visitors discover events, explore categories, and navigate to event details.

### Section Order

1. Header
    
2. Hero and Event Search
    
3. Browse by Category
    
4. Upcoming Events
    
5. How It Works
    
6. Footer
    

### Header

The header is a shared component used across pages.

|Element|Logged out (implement now)|Holder|Organizer|Staff|
|---|---|---|---|---|
|Logo|Wordmark "GoodEvent." linking to PUB-01|Same|Same|Same|
|Primary links|Explore Events (PUB-02), Categories (`#categories`), Contact Us (`#contact`)|Explore Events, My Tickets (HLD-05), Transfers (HLD-08)|Explore Events, Dashboard (ORG-01), My Events (ORG-02)|Assigned Events (STF-01)|
|Actions|Log in (PUB-05, secondary), Sign up (PUB-06, primary)|Profile (HLD-10)|Settings (ORG-11)|Profile (STF-07)|

Authenticated columns are documented for future planning only. They are not implemented in this phase. Their labels and permissions remain subject to Q-02 and Q-03.

**Desktop behavior (768px and above):**

- Display the wordmark, primary navigation links, and authentication actions inline (Log in and Sign up on the right).
    
- Primary navigation links in order:
    
    - Explore Events (`pages/public/events.html`)
        
    - Categories (`#categories`)
        
    - Contact Us (`#contact`)
        
- How It Works is not a header navigation item.
    
- Header is not sticky.
    

**Mobile behavior (below 768px):**

- Display the wordmark and a menu button.
    
- The menu contains:
    
    - Explore Events
        
    - Categories
        
    - Contact Us
        
    - Log in
        
    - Sign up
        
- The menu button must use `aria-expanded` and `aria-controls`.
    
- Escape closes the menu.
    
- Support keyboard and touch interaction.
    
- Minimum touch target: 44×44px.
    

### Hero and Event Search

**Visual direction:**

- Editorial typography.
    
- Single-column layout.
    
- No hero image.
    
- Generous whitespace and clear visual hierarchy.
    
- Hero content has a maximum width of approximately 720px.
    
- No decorative gradients.
    

**Content:**

Overline:

`DISCOVER YOUR NEXT EXPERIENCE`

Heading:

`Find events worth showing up for.`

Supporting paragraph:

`Discover events, buy digital tickets, and walk in with a QR code.`

**Search form:**

- One visible, labelled text input.
    
- Input name: `q`.
    
- Placeholder: `Search events by name, category, or location...`
    
- Method: GET.
    
- Target: PUB-03 (`pages/public/search.html`).
    
- Submit button: `Search Events`.
    

Search functionality is not implemented in this phase. The form prepares the query parameter for the future search page. Q-20 may change the target.

### Browse by Category

Section ID: `categories`.

Display six provisional category links:

1. Music
    
2. Arts and Culture
    
3. Business
    
4. Food and Drink
    
5. Sports
    
6. Community
    

Requirements:

- Categories come from mock data (`js/data/categories.mock.js`).
    
- Each category links to PUB-02 using `?category=<slug>`.
    
- Display categories as simple, responsive tiles.
    
- No icon library is required.
    
- Categories are not primary header navigation items.
    
- The actual category list remains subject to Q-19.
    

### Upcoming Events

Display a maximum of six event cards from mock data (`js/data/events.mock.js`).

**Mock data requirements:**

- All mock events must have Published status because only published events are publicly discoverable.
    
- Mock data files must begin with `// MOCK DATA`.
    
- Use local placeholder images.
    
- Do not load images from external hosts.
    
- Do not fabricate real event information.
    

**Each event card displays:**

- Event image.
    
- Category.
    
- Event title.
    
- Date.
    
- Location.
    
- Starting price, labelled "From".
    

**Navigation:**

- Event title links to PUB-04 using `?slug=<slug>`.
    
- The title link is the card's navigation target. Do not add nested interactive links inside the same card.
    
- Display a "View All Events" link after the grid, pointing to PUB-02.
    

**Ordering:**

- Proposed ordering: earliest upcoming event first.
    
- Do not introduce additional filtering, ranking, or personalization logic.
    

**Empty state:**

- Display a clear empty state if no events are returned.
    

### How It Works

Section ID: `how-it-works`.

Display three numbered steps based on §4.3, §4.4, and §4.6:

1. Discover an event.
    
2. Buy your ticket.
    
3. Show your QR code at the entrance.
    

Requirements:

- Use simple numbered markers.
    
- No icon library is required.
    
- This section is informational and does not require interactive behavior.
    

### Footer

The footer is a shared component.

Display:

- GoodEvent wordmark.
    
- One-line platform description.
    
- Explore link group:
    
    - Explore Events.
        
    - Search.
        
- Account link group:
    
    - Log in.
        
    - Sign up.
        
- Contact Us area (`id="contact"`):
    
    - Display placeholder contact information clearly labelled as placeholder until official contact details are decided (Q-24).
        
    - Do not fabricate email addresses, phone numbers, or social media accounts.
        
    - Do not include links pointing to fictitious pages or addresses.
        
- Copyright line.
    

About, Terms, Privacy, and Help are omitted until those pages exist (Q-22). Dead links are not allowed.

### Responsive Behavior

|Area|Mobile (below 768px)|Tablet (768–1023px)|Desktop (1024px and above)|
|---|---|---|---|
|Header|Logo and menu button; collapsible menu|Inline links and actions|Inline with wider spacing|
|Hero|Single column; search input above button|Single column; input and button inline|Single column, content capped at approximately 720px|
|Categories|2 columns|3 columns|6 columns|
|Event cards|1 column|2 columns|3 columns|
|How It Works|Stacked|3 columns|3 columns|
|Footer|Stacked|2 columns|4 columns|

### Content and Design Rules

- No fabricated statistics, testimonials, partner logos, or press mentions.
    
- No images, fonts, or scripts loaded from external hosts.
    
- Use approved design tokens from §9.
    
- Do not introduce decorative gradients.
    
- Placeholder copy, mock data, and placeholder images must be labelled as such in code.
    
- Use semantic HTML landmarks.
    
- Maintain visible keyboard focus.
    
- Respect reduced-motion preferences.
    
- Exactly one H1 must appear on the page.
    

### Out of Scope for This Task

- Any page other than PUB-01 and required shared components.
    
- Authentication implementation.
    
- Real search, filtering, or sorting logic.
    
- Payment integration.
    
- QR generation or scanning.
    
- Organizer-facing homepage section (Q-23).
    
- Newsletter signup.
    
- Language switcher.
    
- Sticky header.
    
- Animated header.
    

### Acceptance Criteria

- Served from a local static server with no browser console errors.
    
- No external network requests.
    
- Sections appear in the specified order.
    
- Exactly one H1 and correct heading hierarchy.
    
- Header menu works with keyboard and touch.
    
- `aria-expanded` reflects the mobile menu state.
    
- Escape closes the mobile menu.
    
- No horizontal overflow from 320px to 1440px.
    
- Only approved design tokens are used; no raw colors or ad-hoc spacing.
    
- Focus is visible on every interactive element.
    
- Touch targets are at least 44×44px.
    
- Text contrast follows §9.3.
    
- Mock data lives in `js/data/` and carries a `// MOCK DATA` comment.
    
- No more than six event cards are displayed.
    
- Search form submits the `q` parameter using GET to PUB-03.
    
- Category links use the correct category slug.
    
- Event cards use mock data with Published status.
    
- Links to pages that do not exist yet use the §7 file paths and are listed as known issues in the implementation report.
    
- Local placeholder images are used instead of external image URLs.
    
- Responsive layouts are verified at mobile, tablet, and desktop widths.

---

## 11. Important Implementation Notes

- This specification defines product requirements, not permission to implement every feature immediately.
- Implement only the feature explicitly requested in the current task.
- Do not invent missing business rules. Anything in §12 with status Open must not be encoded in logic.
- Backend-dependent functionality may use clearly identified mock data during frontend development.
- Keep frontend structure maintainable and ready for future backend integration.

---

## 12. Decision Log and Open Questions

Statuses:
- **Approved**: follow it.
- **Proposed**: a recommended default. Agents follow it for new work and mention it in the report. The project owner changes it to Approved or replaces it.
- **Open**: needs an owner decision. Agents do not implement a guess.

### 12.1 Technical Decisions

| ID | Topic | Decision | Status |
|---|---|---|---|
| D-01 | Routing | Static multi-page HTML. One file per page under `pages/<area>/`. Dynamic values use query parameters (`?slug=`, `?id=`). §7 routes stay as canonical logical routes for the backend phase. Alternatives: hash router or History API, which need guards and server rewrites. | Proposed |
| D-02 | Project structure | Keep `assets/`, `css/`, `js/`, `pages/`, `index.html`. Add the subfolders listed in AGENTS.md §4. | Proposed |
| D-03 | Shared header and footer | Native custom elements (`<site-header>`, `<site-footer>`) in `js/components/`, light DOM so global CSS applies. Trade-off: no header or footer without JavaScript. Alternative: duplicated static markup. | Proposed |
| D-04 | Local verification | Local static server. ES modules are allowed. Opening via `file://` is not supported. | Proposed |
| D-05 | QR generation and scanning | Placeholder QR graphics labelled as mock in this phase. Real generation and camera scanning need either an approved library or a native API such as `BarcodeDetector`, which is not available in every browser. Decide before the P0 ticket and scanner work. | Open |
| D-06 | QR payload | The QR encodes an opaque token, not the ticket ID, so a credential can be regenerated after a transfer. | Proposed |
| D-07 | CSS naming | BEM style (`block__element--modifier`). | Proposed |
| D-08 | Browser targets | Latest two versions of Chrome, Edge, Firefox, and Safari, including iOS Safari and Android Chrome. | Proposed |
| D-09 | Typography | System font stack for now. Display typeface for the editorial feel is undecided. A self-hosted font in `assets/fonts/` needs approval. | Proposed (display typeface Open) |
| D-10 | Language and formatting | Not decided: UI language, date format, currency, and time zone. Until decided, use English copy and format all dates and currency through one helper in `js/utils/format.js` with a single locale constant. | Open |
| D-11 | Priority of unassigned pages | See the Page Priority Map in §7. | Open |
| D-12 | Route and naming inconsistencies in v1.0 | Not changed. Listed for the owner: `/checkout`, `/orders`, and `/payment` sit outside `/holder` while other holder pages sit inside it. Checkout uses `:eventId` while event detail uses `:slug`. STF-02 is titled "Event Selection" but its route is per event. ORG-08 "Transactions" uses `/orders`. ORG-11 "Profile" uses `/settings`. Account Settings overlaps the three profile pages. Shared states have no routes. Unauthorized and Forbidden are not distinguished. | Open |
| D-13 | Accessibility target | WCAG 2.2 AA. | Proposed |

### 12.2 Business Questions

All Open. "Until decided" says what agents do in the meantime.

**Accounts and roles**

| ID | Question | Until decided |
|---|---|---|
| Q-01 | What does "hybrid" mean: a combination of features (as §1 lists), or events with online and in-person attendance? | Treat as the feature combination in §1. |
| Q-02 | What role does Register create? Can one account hold several roles? | Mock a single role per account. |
| Q-03 | How does a user become an Organizer? | No self-serve organizer flow. Link to nothing. |
| Q-04 | How are Staff accounts created or invited, and how are they assigned to events? | Mock assignment data. |

**Orders and payment**

| ID | Question | Until decided |
|---|---|---|
| Q-05 | What are the order and payment statuses (for example failed, expired, cancelled)? Which states does HLD-04 show? | Build only Pending and Confirmed in mocks. |
| Q-06 | How long is payment held open, and is stock reserved during that window? | None. |
| Q-07 | Payment methods, currency, fees and taxes, free events, and the maximum tickets per order? | Show a price only. No fee logic. |

**Ticket transfer**

| ID | Question | Until decided |
|---|---|---|
| Q-08 | Which tickets are eligible for transfer (status, event timing, number of transfers)? | Treat Active tickets as transferable in mocks only. |
| Q-09 | How is a recipient identified (email, phone, username)? What happens if the recipient has no account? | Free-text recipient field. No lookup. |
| Q-10 | Do transfers expire? Who can cancel one, and where does the sender see outgoing transfers? No page exists for it. | No expiry. No outgoing-transfer page. |

**Events**

| ID   | Question                                                                                                                                                             | Until decided                                |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Q-11 | What moves an event to Ongoing and Completed (time or manual)? Time zone? Multi-day or multi-session events? Is an Ongoing event still discoverable and purchasable? | Static status in mock data.                  |
| Q-12 | From which statuses can an event be cancelled, and what happens to sold tickets and refunds (Refunded exists, but refund management is P2)?                          | No cancel flow.                              |
| Q-13 | Can a published event be unpublished? What can be edited after tickets are sold?                                                                                     | Edit form shows all fields. No restrictions. |

**Ticket validation**

| ID | Question | Until decided |
|---|---|---|
| Q-14 | Is there a check-in time window? Does the event need to be Ongoing? | No time check in mocks. |
| Q-15 | What result does each non-Active ticket get: Transfer Pending, Pending Payment, Refunded, superseded credential, wrong event? | Use the mapping in §4.6. Mark Open rows as mock. |
| Q-16 | What does the scanner do when the network drops, or when camera permission is denied? | Show "Unable to verify" and never grant access. Offer Manual Search (STF-05) as a fallback when the camera is denied. |
| Q-17 | Can Manual Search check a ticket in, or is it view-only? What does Attendance History include? | View-only. |
| Q-18 | Who can revoke a ticket, and in which cases? | No revoke action. |

**Catalog and platform**

| ID | Question | Until decided |
|---|---|---|
| Q-19 | What are the event categories, other filters, and sorting options? | Placeholder categories in mock data. |
| Q-20 | What separates Explore (PUB-02) from Search (PUB-03)? | Homepage search submits to PUB-03. |
| Q-21 | Session duration and Session Expired behavior? Is SEO required for public pages (which affects whether content can depend on JavaScript)? | JavaScript-rendered mock content is acceptable. |

**Homepage**

| ID   | Question                                                                                           | Until decided                                                                                                                     |
| ---- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Q-22 | Final homepage copy, logo, and imagery? Will About, Terms, Privacy, and Help pages exist?          | Placeholder copy, text wordmark, no imagery, no legal links.                                                                      |
| Q-23 | Should the homepage include an organizer-facing section? Depends on Q-03.                          | Omitted.                                                                                                                          |
| Q-24 | What are the official Contact Us details (email, phone, social media) for the footer (`#contact`)? | Display a neutral message such as "Contact information coming soon."<br>Do not invent contact details or create fictitious links. |
