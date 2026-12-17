# RentSathi AI roadmap

[Product specification](RentSathi-AI.md) · [UI guide](RentSathi-UI.md) · [Existing build checklist](CHECKLIST.md) · [UI library inventory](UI-LIBRARIES.md)

## UI foundation

- [x] Audit the installed Next.js, React, Tailwind, and workspace configuration.
- [x] Centralize brand and semantic theme tokens and self-host the requested typography.
- [x] Configure the theme, query, locale, tooltip, notification, motion, and URL state providers.
- [x] Build a development-only showcase with local examples for controls, navigation, overlays, notifications, motion, states, charts, tables, calendar, and gallery.

## Follow-on work

- [ ] Add remaining component variants and category-specific reusable patterns as screens require them.
- [ ] Continue product features, backend development, and production payment integrations in separate work.

## Verification

- [x] Lint, TypeScript, unit tests, and production builds pass through the root npm scripts.
- [x] The isolated preview passes at 320, 360, 390, 430, 768, 1024, 1280, 1440, and 1920 px in English and Urdu, in both light and dark mode.
- [x] The preview tests cover keyboard focus, validation, notifications, gallery controls, the mobile navigation, and hydration. The preview makes zero API requests.
- [x] The marketplace header shows the current section and keeps navigation available on mobile and tablet. The footer meets the viewport edge on short pages and follows content on longer pages.
- [x] The production renter home responds with HTTP 200 and the preview responds with HTTP 404.
- [x] All 12 existing renter, owner, and admin Playwright journeys pass against the disposable PostgreSQL test stack.
- [x] The redesigned storefront renders the first six live listings in the initial HTML. Desktop uses a category sidebar and mobile uses a scrollable category list. Verified the running storefront at all nine requested widths in English light mode and Urdu dark mode.

## English interface redesign

- [x] Applied the violet and warm stone visual identity to renter, owner, and admin pages.
- [x] Added layouts for assistant, account, sign-in, search, catalog, booking, checkout, receipt, owner inventory, finance, and admin queues.
- [x] Checked English page layouts at 320, 390, 768, 1024, and 1440 px.
- [x] All 12 existing renter, owner, and admin browser journeys passed.

## Page layout rebuild

- [x] Replaced the marketplace split panel with an editorial search hero, a single photo, actionable shortcuts, and the live catalog below.
- [x] Rebuilt search as a full-width catalog with category navigation and a responsive filter drawer.
- [x] Rebuilt assistant, equipment detail, package detail, saved items, bookings, booking detail, account, checkout, and comparison with page-specific layouts.
- [x] Rebuilt owner inventory and orders as responsive card collections, finance as balances plus ledger, and overview as a metrics workspace with an agenda rail.
- [x] Rebuilt the admin review entry page with a dedicated moderation layout.
- [x] Verified renter reservation and payment, owner orders, finance CSV, RTL marketplace widths, and comparison interaction in browser journeys.
- [x] Rebuilt the remaining owner routes: inventory detail, packages, package detail, and supplier profile.
- [x] Rebuilt the remaining admin routes: disputes, refunds, payouts, and failed jobs.
- [x] Fixed evidence photos being blocked by the browser, and checked the rebuilt routes for accessibility and overflow at 360 and 1440 px.

## One web app

- [x] Merged the owner and admin workspace into `userapp`, with one sign-in and one dev server.
- [x] Gave search, saved items, rentals, account, comparison, sign-in, payment, and receipt a shared page frame, and added a not-found and an error page.
- [x] Checked renter, owner, and admin pages for accessibility and overflow at 360 and 1440 px, in light and dark mode.
