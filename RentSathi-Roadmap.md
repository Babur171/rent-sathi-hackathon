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
