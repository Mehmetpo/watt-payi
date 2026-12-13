# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Watt Payı ("Watt's Share") — a Turkish-language mobile app that lets a household photograph its
electricity bill, pick which appliances they own, and see an estimated per-device breakdown of
the bill. React 18 + Vite + TypeScript, wrapped for Android/iOS via Capacitor 8, backed by
Supabase (Postgres + Auth + Edge Functions + Storage).

## Commands

```bash
npm run dev          # vite dev server (also runnable via the "watt-payi-dev" launch config, port 5173)
npm run build         # tsc -b && vite build — do this before trusting any TS change
npm run preview       # preview the production build
npm run test          # vitest run (single pass)
npm run test:watch    # vitest watch mode
```

Run a single test file: `npx vitest run src/lib/calc.test.ts`

There is no lint script configured — rely on `tsc -b` (via `npm run build`) for type safety.

Capacitor native shells: `android/` and `ios/` are both checked in (`npx cap sync android|ios`,
`npx cap open android|ios`); Codemagic builds the iOS release from `codemagic.yaml`.

All tests pass on `main` (38/38 as of 2026-10-02); the earlier failing proportional-allocation
assertion in `src/lib/calc.test.ts` is fixed.

## Environment

Copy `.env.example` to `.env.local` and fill `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.
Supabase project functions/migrations live in `supabase/` (see below) but are managed via the
Supabase MCP tools / dashboard, not via a local Supabase CLI workflow in this repo.

## Architecture

### Auth-gated single shell

[App.tsx](src/App.tsx) has no public routes. `AuthProvider` ([AuthContext.tsx](src/contexts/AuthContext.tsx))
resolves a Supabase session before anything renders; `AuthedShell` shows `LoginScreen`,
`ResetPasswordScreen` (password-recovery deep link), or the real `Routes` + `BottomNav` tree.
Password-reset arrives via a Capacitor `appUrlOpen` deep link
(`com.mehmetcebe.wattpayi://login-callback#access_token=...&type=recovery`) parsed in
`AuthContext`'s `handleAuthDeepLink`, not through a normal web route.

Session storage uses a custom Capacitor `Preferences`-backed adapter
([supabaseClient.ts](src/lib/supabaseClient.ts)) instead of `localStorage`, since this runs inside
a native WebView.

### The core domain calculation (`src/lib/`)

This is the part of the app most worth understanding before touching bill/device logic:

- **[calc.ts](src/lib/calc.ts)** — `calculateBreakdown()` splits one bill's TL total across the
  user's selected devices for that month, from each device's watt, hours/week and quantity, a rough
  duty cycle per appliance type, and the billing period length. At least 5% of the bill
  (`OTHER_RESERVE`) stays in an untracked "other" bucket; if the devices imply more than the rest,
  they are scaled down proportionally. Nothing is "learned" from past bills: a total can't say which
  appliance was overestimated (an earlier fitting layer gave order-dependent results and was removed).
  Every selected device starts at a typical weekly usage
  ([deviceCatalog.ts](src/data/deviceCatalog.ts)); washers, dishwashers and dryers are entered as
  cycles per week. A new catalog appliance also needs a `devices_catalog` row, or saving a changed
  wattage for it fails on the `user_devices` foreign key.
  Weather-driven appliances default by season ([season.ts](src/lib/season.ts)) and hours copied from
  another season are flagged; wash/dry programmes and lamp types just set the watt value
  ([programs.ts](src/lib/programs.ts); lighting = watt per lamp × lamp count). Appliances the user
  adds live in `user_devices` (`is_custom`) and appear in bills as `custom:<row id>`
  ([customDevices.ts](src/lib/customDevices.ts)). Device TL figures are shown with `≈`.
- **[billChange.ts](src/lib/billChange.ts)** — splits the difference between two bills into price,
  days billed and daily usage; needs the printed kWh (`bills.kwh`) on both.
- **[billExtraction.ts](src/lib/billExtraction.ts)** — takes a camera photo (via `@capacitor/camera`)
  and POSTs it to the `extract-bill` Supabase Edge Function, which OCRs/parses the bill total, unit
  rate, kWh, and period dates.
- **[trends.ts](src/lib/trends.ts)**, **[deviceDelta.ts](src/lib/deviceDelta.ts)** — month-over-month
  trend and per-device delta helpers used on Home/History.

### AddFlow: the 4-step bill wizard

[AddFlow.tsx](src/screens/add/AddFlow.tsx) drives `BillStep → DevicesStep → UsageStep → ResultStep`
([src/screens/add/steps/](src/screens/add/steps/)) as one component holding all wizard state (not
routed per-step). On reaching the result step it loads up to the last 12 bills
(`HISTORY_WINDOW`), runs `calculateBreakdown`, and `saveBill()`
writes one `bills` row + one `bill_items` row per device (plus an "Other" row when
`otherTl > 1`) and upserts any watt values the user overrode into `user_devices` so the next
Add flow starts from them. A best-effort `suggest-tip` Edge Function call (LLM-generated savings
tip for the priciest device) fires after save without blocking or failing it.

Step navigation is a `role="tablist"`: only steps `<= furthest-visited` are clickable/focusable,
enforced both via `disabled` and arrow-key handling — don't let a user jump ahead of data they
haven't entered.

### Data model (Supabase, see `supabase/migrations/`)

`profiles` (1:1 with `auth.users`, reminder day + budget), `devices_catalog` (public read-only
appliance reference data — wattages, Turkish names, icon keys), `user_devices` (per-user watt
overrides and custom devices, RLS-scoped), `bills` (one per user per `period_month`), `bill_items`
(per-device breakdown of a bill, `device_key` nullable for the "Other" pseudo-row). Every
user-owned table is RLS-scoped to `auth.uid()`. Bill photos live in the `bill-photos` storage
bucket under a per-user folder.

Edge Functions ([supabase/functions/](supabase/functions/)): `extract-bill` (OCR/parse a photo),
`suggest-tip` (LLM savings tip), `delete-account` (full account + data teardown, invoked from
ProfileScreen's delete flow).

### Styling: token-driven CSS, not a component library skin

Design tokens live in [tokens.css](src/styles/tokens.css) (`--accent`/`--coral`/`--good` +
`-soft`/`-strong` variants, `--ink*`, `--surface*`, `--chart-1..8`). The app is **dark-only**
(near-black ground, lime `--accent`); there is no light variant. Anything on a solid `--accent` fill
must use `--on-accent` (black) — white on lime is unreadable. Comments in that file document *why*
certain tokens are pinned for WCAG contrast.

Two conventions coexist and are both intentional:
- **`src/components/ui/*`** — shadcn-style atoms (`button`, `card`, `input`, `label`, `skeleton`,
  `slider`) built on `@base-ui/react` primitives (not Radix) + `class-variance-authority` + the
  `cn()` helper ([lib/utils.ts](src/lib/utils.ts): `clsx` + `tailwind-merge`).
- **Screen-level components** (`src/screens/**`, most of `src/components/*`) — each has a
  dedicated hand-written `.css` file using the token custom properties directly, `@keyframes`
  animations, and a `--i` stagger variable for list entrance animation, not Tailwind utility
  soup.

No `framer-motion` and no animation library — all motion is plain CSS transitions/`@keyframes`
gated behind `--dur-fast/base/slow` + `--ease-out` tokens, and every animated rule has a
`prefers-reduced-motion: reduce` fallback. Keep new animated UI consistent with this: don't
introduce a JS animation library for something CSS already handles elsewhere in the codebase.

Icons are `lucide-react` throughout — don't mix in another icon set.

### Routing/navigation shape

Bottom nav ([BottomNav.tsx](src/components/BottomNav.tsx)) is a fixed tab bar with a sliding pill
indicator (position measured via `getBoundingClientRect` in a `useLayoutEffect`) and a floating
"add bill" pill linking to `/add` (hidden on `/add` itself) that is not one of the tracked tabs. `BottomNav` renders as a sibling
of `<Routes>` in `AuthedShell`, so it stays visible on every route including `/add` — it doesn't
hide itself inside the wizard. Screens: `/` (Home), `/history` + `/history/:billId` (list + detail),
`/profile`, `/add` (wizard).

## Product/UX conventions worth preserving

- All user-facing copy is Turkish.
- 21st.dev (when used) is a *pattern/interaction* reference only, never a visual-style reference —
  rebuild ideas using this app's own token/CSS conventions rather than importing the source's
  dependencies (framer-motion, Radix, HeroUI, etc. do not belong in this codebase).
- When the user wants to pull a component from 21st.dev, use the **`get_component`** tool
  (21st.dev's MCP server is named **magic** in this environment) — **never** use the `generate` tool.
- Destructive actions (account deletion) use a two-step reveal (link → confirm panel with a
  cancel escape hatch) plus a press-and-hold confirm button
  ([HoldToConfirmButton.tsx](src/components/HoldToConfirmButton.tsx)), not a single tap.
