# RentSathi AI UI libraries

The renter app and dashboard share theme tokens in [shared/styles/theme.css](shared/styles/theme.css). The development showcase is at `/ui-preview` in the renter app. Its equipment images, dates, and chart rows come from local files or inline fixtures.

## Installed versions

Versions below are the versions resolved by [pnpm-lock.yaml](pnpm-lock.yaml).

| Library | Version | Purpose and workspace |
|---|---:|---|
| Next.js | 15.5.29 | App Router, image optimization, and local fonts in both apps |
| React and React DOM | 19.1.0 | UI runtime in both apps |
| Tailwind CSS and `@tailwindcss/postcss` | 4.3.5 | Shared semantic color utilities and responsive layouts in both apps |
| shadcn/ui | Workspace source | Existing customized button, card, field, alert, and sheet plus added reusable controls in the renter app |
| Radix UI Tooltip | 1.4.4 | Tooltip provider in both apps |
| Radix UI Dialog, Alert Dialog, Slot | 1.3.4, 1.2.4, 1.5.3 | Accessible modals, confirmations, sheets, and button composition in the renter app |
| Radix UI Dropdown Menu, Select, Popover | 2.2.4, 2.4.4, 1.3.4 | Menu, form selection, and popover primitives in the renter app |
| Radix UI Tabs, Checkbox, Switch | 1.2.4, 1.4.4, 1.4.4 | Navigation tabs and choice controls in the renter app |
| Lucide React | 1.93.0 | Icons in both apps |
| next-themes | 0.4.6 | Persisted class-based themes in both apps |
| clsx, tailwind-merge, class-variance-authority | 2.1.1, 3.7.3, 0.7.1 | Class composition and button variants in the renter app |
| Motion for React | 15.0.3 | Reduced-motion configuration in both apps and entrance/feedback effects in the renter app |
| Sonner | 2.0.8 | Global toast rendering in both apps |
| TanStack Query | 5.108.7 | Existing requests and client caching in both apps |
| nuqs | 2.10.3 | App Router adapter in both apps and URL-backed preview tabs in the renter app |
| React Hook Form, resolvers, Zod | 7.93.0, 3.10.0, 3.25.76 | Existing form and validation stack in both apps |
| Vaul | 1.1.2 | Preview drawer in the renter app |
| React DayPicker and date-fns | 9.14.0, 4.4.0 | Reusable date range selector in the renter app |
| Embla Carousel React | 8.6.0 | Swipeable, direction-aware image gallery in the renter app |
| Recharts and react-is | 3.11.3, 19.1.0 | Lazy-loaded chart and its React peer in the renter app |
| Fontsource Inter and Plus Jakarta Sans | 5.3.2, 5.3.1 | Local body and heading fonts in both apps |
| Geist | 1.10.0 | Geist Mono for numerical references in both apps |
| Noto Naskh Arabic | Bundled regular and bold font files | Local Urdu typography in both apps |

## Configuration

- App Router layouts remain Server Components. They read the locale cookie and set `lang` and `dir` before hydration. The existing typed locale providers handle client-side switches.
- Each app mounts one theme provider, query client, locale provider, Motion config, tooltip provider, Nuqs adapter, and Sonner toaster. The theme defaults to light and persists per origin. Semantic foreground and surface tokens follow the selected theme. [shadcn theme setup](https://ui.shadcn.com/docs/dark-mode/next) · [nuqs adapters](https://nuqs.dev/docs/adapters)
- Tailwind v4 maps the shared CSS variables through `@theme inline`. The vivid palette swatches and the semantic text and status colors have separate tokens so foregrounds can retain contrast in both themes. [shadcn theming](https://ui.shadcn.com/docs/theming)
- The chart loads only when its preview tab is opened. Its table gives an equivalent readable breakdown. The calendar formats month names, weekdays, and date labels through `Intl.DateTimeFormat` for Urdu.
- Run package installation through pnpm. The repository uses `workspace:*` in package manifests and maintains a single pnpm lockfile. Run the root checks with `npm run`.

## Usage examples

Use the renter primitives in interactive Client Components. Use presentational components directly in Server Components where they need no client state.

```tsx
import { Button, LoadingButton } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/surfaces";

<Button variant="outline">View equipment</Button>
<LoadingButton loading={isSaving} onClick={save}>Save</LoadingButton>
<StatusBadge tone="pending">Pending</StatusBadge>
```

```tsx
import { FormField, TextInput } from "@/components/ui/controls";

<FormField label="Equipment name" error={error}>
  {(field) => <TextInput {...field} name="title" required />}
</FormField>
```

Run `npm run dev:userapp` and open `/ui-preview?view=data` to see the date range picker, gallery, chart, and table. The preview and its URL state require no API or database.

## Storefront catalog

The renter home requests public categories, listings, and kits concurrently on the server with a two-second deadline. Successful responses populate the matching React Query caches. Browser catalog requests have a six-second deadline and a manual retry action. The default local API uses the storefront’s same-origin `/api/v1` rewrite. Set `RENTSATHI_API_URL` to an absolute internal API base when the Next server reaches the API at a different address.

## Remaining issues and deferred scope

- The attached library inventory is broader than this showcase. The remaining shadcn registry components, optional animation kits, alternate form and upload controls, additional state and table packages, image editing, scheduling engines, exports, and mapping libraries were deferred. The showcase exercises the installed primitives without pulling in those stacks.
- The existing locale dictionaries remain the source for interface translations. A next-intl migration is deferred.
- Business workflows, backend endpoints, and payment integrations are outside this foundation pass.

## Verification

| Check | Result |
|---|---|
| `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` | Passed |
| `npm run test:ui` | 5 tests passed, including a stalled storefront request followed by a successful retry. Verified 9 viewport widths, 2 locales, 2 themes, three preview sections, keyboard overlays, mobile navigation, and the assistant header and footer. |
| `pnpm test:e2e` | All 12 existing app journeys passed on a disposable PostgreSQL test stack. |
| Production smoke check | `/` returned 200 and `/ui-preview` returned 404. |

See [RentSathi-Roadmap.md](RentSathi-Roadmap.md) for verified progress and remaining work.
