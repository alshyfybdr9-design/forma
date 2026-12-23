# FORMA â€” Development Status

**Last updated:** 2026-12-19
**App root:** `forma/`
**Stage:** Feature-complete implementation deployed on Netlify; Gemini generation fix published; forma-studio visual style being ported into the real app. See section 12 for current status.

---

## 1. Executive summary

FORMA is implemented end-to-end: premium Arabic-first marketing site, Supabase authentication, dashboard, project management, conversational AI generation/editing, version restore, ZIP export, credit metering, rate limiting, isolated preview, and built-in public publishing.

The codebase currently passes:

| Check | Result |
| --- | --- |
| `npm run typecheck` | âœ… Pass |
| `npm run lint` | âœ… Pass, 0 errors / 0 warnings |
| `npm test` | âœ… 47 tests / 5 files pass |
| `npm run build` | âœ… Pass (Next.js 16.5.1, Turbopack) |
| Browser smoke test | âœ… Landing, setup, auth, locale switch, redirects, 404s |

The only thing preventing a real end-to-end run is **configuration**: no Supabase project and no Anthropic API key exist in this environment. Nothing was faked or stubbed in the product code. Activation steps are in Â§8.

---

## 2. Completed work by area

### 2.1 Foundation and design system

- Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS v4.
- Warm off-white canvas, near-black ink, lime accent; IBM Plex Sans Arabic + Instrument Serif.
- Full RTL/LTR layout using logical properties.
- UI primitives: button, input, textarea, label, card, badge, dialog, dropdown, tabs, tooltip, separator, skeleton.
- Cookie-based locale (`forma-locale`) with a server action; full `ar`/`en` dictionaries kept type-compatible.
- Landing page: header, hero composer, templates, how-it-works, principles, pricing, FAQ, footer, mobile nav.
- Template gallery shows eight real previews cropped from the supplied Arabic website-design collages (`public/templates/*.webp`) through `next/image`, matching the eight template names in both dictionaries.
- Hero and auth screens keep the decorative CSS mini-mocks (`SiteMock`, restaurant/portfolio/shop/company only) because they illustrate the product, not templates.

### 2.2 Authentication

- Server actions for sign-in, sign-up, forgot password, password reset, sign-out.
- Supabase SSR client with cookie refresh in `src/proxy.ts`.
- Auth callback route exchanges the code and redirects safely.
- Protected `/dashboard` routes redirect unauthenticated users.
- Profile bootstrap on first login (`ensureProfile`), with a service-role fallback when available.
- Friendly â€œneeds setupâ€ state when Supabase is absent.
- **Fixed during verification:** `src/lib/auth/actions.ts` exported a non-function (`initialAuthState`) from a `"use server"` module, which caused every auth submission to fail with `Invalid use server value`. The state type/constant now live in `src/lib/auth/state.ts`.

### 2.3 Database and security

Migration: `supabase/migrations/0001_init.sql` (idempotent).

- Tables: plans, profiles, projects, project_files, project_versions, conversations, messages, usage_transactions, project_publications, rate_limits.
- RLS on every user-owned table; server-only tables have no client policies.
- Atomic Postgres functions:
  - `spend_credits` â€” balance check + transaction in one call.
  - `admin_grant_credits` â€” service-role refunds/grants.
  - `commit_project_files` â€” atomic file upsert/delete + version snapshot.
  - `duplicate_project`, `ensure_credit_period`, `check_rate_limit`, `enforce_project_limit`.
  - `handle_new_user` profile bootstrap.
- Server-derived user IDs only; no trust in request-body user IDs.
- Rate limits: 10 project creates / 10 min, 20 chat calls / 5 min, 20 publishes / 10 min.

### 2.4 AI generation and editing

- Provider abstraction with Anthropic implementation using forced tool use.
- Tools: `create_website` (full file set) and `apply_changes` (surgical upserts/deletes).
- Zod validation of provider output + site-wide file validation.
- Prompt/context includes current files and recent messages; edits only return necessary files.
- Operation flow:
  - detect generate vs edit
  - acquire project lock (stale lock recovery)
  - enforce rate limit
  - spend credits atomically
  - stream `status` events (`planning`, `writing`, `saving`)
  - validate and commit
  - persist assistant summary
  - emit `done` with summary, version, balance, file count
  - refund credits and emit `error` details on failure
- Client supports stop/abort, optimistic messages, refund messaging, and auto-start of the first build.
- Generation = 25 credits; edit = 5.

### 2.5 Files, preview, and publishing

- Path normalization rejects traversal, absolute paths, Windows separators, hidden files, unsupported extensions, overlong paths.
- Limits: 60 files, 512 KB/file, 8 MB total.
- Edit merge validates the final site, refuses no-op edits, and prevents deleting `index.html`.
- Preview builder (`src/lib/preview/build.ts`):
  - inlines local CSS/JS and `@import`, inlines SVG assets
  - resolves root/relative asset paths
  - strips `<base>`, meta refresh, and CSP meta tags
  - rewrites internal links for preview messages or public URLs
  - hardens external links, removes `javascript:` hrefs
  - makes forms visual-only in preview and injects the bridge script
  - provides page list, entry resolution, and content types
- Preview iframe uses `srcDoc` with a sandbox that omits `allow-same-origin`.
- Public publishing:
  - `/s/[slug]` and `/s/[slug]/[...path]` routes
  - snapshot-based, so live content is stable until republished
  - CSP sandbox + `frame-ancestors 'none'`
  - slug validation aligned with the database constraint
  - unpublish keeps files/versions
- Custom domains and external deploy providers are explicitly **not configured**; the UI says so.

### 2.6 Dashboard and workspace

- Dashboard: welcome hero, credits/usage, transaction list, plan-limit warning, project grid.
- Project cards: deterministic abstract previews, rename, duplicate, typed-confirmation delete.
- New project: prompt, name, examples, credit cost, plan limit, AI-config warning, redirect to auto-start.
- Workspace:
  - streaming chat with progress and stop
  - preview panel with page selector, desktop/tablet/mobile widths, refresh, fullscreen, live link
  - publish dialog with slug, publish/republish/unpublish, copy link, custom-domain unavailable state
  - versions dialog with inline restore confirmation
  - project settings dialog
  - ZIP export, mobile chat/preview tabs, credits/cost display
- Settings: profile name, password, language, current plan, plan comparison, transaction history; billing disabled and clearly labeled.

### 2.7 Setup and documentation

- `/setup` readiness page and `/api/setup/status`.
- Env checklist shows present/missing without exposing keys.
- Database check reads one row from `plans`.
- `README.md` and this status file document setup, activation, security, and limitations.

---

## 3. Verification details

### 3.1 Automated checks

```text
npm run typecheck  â†’ pass (tsc --noEmit)
npm run lint       â†’ pass (eslint ., 0 problems)
npm test           â†’ 5 files, 47 tests passed
npm run build      â†’ pass
```

Production build routes:

```text
/                              /
/api/account                   /api/projects
/api/projects/[id]             /api/projects/[id]/chat
/api/projects/[id]/duplicate   /api/projects/[id]/export
/api/projects/[id]/preview     /api/projects/[id]/publish
/api/projects/[id]/versions/[versionId]/restore
/api/setup/status              /auth/callback
/dashboard                     /dashboard/new
/dashboard/projects/[id]       /dashboard/settings
/forgot-password               /login
/reset-password                /s/[slug]
/s/[slug]/[...path]            /setup
/signup
```

### 3.2 Test coverage

`tests/files.test.ts`
- path acceptance/rejection (traversal, absolute, Windows, hidden, extension, length)
- index requirement, file-count limit, duplicate handling, binary/oversize rejection
- edit merge: only changed files, no-op rejection, index protection, delete dedupe
- snapshot parsing

`tests/preview.test.ts`
- asset resolution (relative/root/query/fragment/external/traversal)
- CSS/JS/SVG inlining, external asset preservation
- head hardening (base, refresh, CSP), viewport/charset injection
- preview link messages, external link hardening, form bridge
- public link rewriting, fallbacks, page ordering, entry/content-type helpers

`tests/plans.test.ts`
- TS plan config parity with the SQL seed (price, credits, projects)
- expected product values, self-serve flags, fallback plan, credit costs

`tests/zip.test.ts`
- archive contents, file contents, README, empty archive

`tests/slug.test.ts`
- slugify, Arabic/short fallback, length limits
- DB pattern validity
- input normalization and client slug parity

### 3.3 Manual browser checks

Verified on the local dev server (port 3001 because 3000 was occupied):

- Landing page renders Arabic RTL, correct fonts, full content, no console errors.
- `/setup` reports missing env and database `unchecked`; no secrets exposed.
- `/login` and `/signup` render the setup banner and forms.
- Submitting login without credentials returns the localized setup error in an alert (no crash).
- Language toggle sets `forma-locale=en`, flips `lang`/`dir` to `en`/`ltr`, and updates copy.
- Template gallery: eight cards render in a 4:3 grid (405Ã—393 at 1280px, 444Ã—333 at 1440px) with the correct Arabic names in order (ØªØ§ÙÙˆÙ„Ø§ØŒ Ø±ÙŠØ³ØªØ±ÙŠØªÙˆØŒ Ø¨Ø¯Ø±ØŒ Ø¯Ø§Ø±ÙƒØŒ ÙÙˆØºØŒ Ù†ÙˆÙØ§+ØŒ Ø°Ø§ Ø¬ÙˆØ±Ù†Ø§Ù„ØŒ Ù†Ø¨Ø¶) and no horizontal overflow.
- All eight `public/templates/*.webp` crops were decoded in the browser through their exact `/_next/image` URLs and returned real intrinsic sizes (e.g. tavola 486Ã—415, pulse 481Ã—278), confirming the collage pixelsâ€”not CSS recreationsâ€”are what the cards display.
- Every template image URL and its optimizer variant returns HTTP 200 (`image/webp` for the source files, `image/jpeg` from `/_next/image`).
- The restaurant mini-mock used in the hero and auth sidebar is rebranded from â€œAuroraâ€ to â€œØªØ§ÙÙˆÙ„Ø§ / Tavolaâ€ (browser chrome shows `forma.site / tavola`), so the hero example matches the restaurant template card. No â€œAuroraâ€ strings remain.
- `/dashboard` redirects to `/login` when unauthenticated.
- `/api/setup/status` returns non-secret JSON.
- Unknown public slug `/s/abc` returns 404.
- Added `data-scroll-behavior="smooth"` to `<html>` to silence Nextâ€™s smooth-scroll warning.

**Not manually testable without credentials:** dashboard with data, workspace chat/preview, real generation/edit, ZIP from a project, publish/unpublish, version restore, account updates, RLS isolation.

---

## 4. Important implementation decisions

- **Database is the plan authority.** `src/lib/plans.ts` mirrors prices/credits/limits for UI and tests; the migration seeds the enforcement data.
- **No fake billing.** Pro/Business CTAs are contact-based or disabled. There is no checkout integration.
- **No fake AI.** Without `ANTHROPIC_API_KEY`, the UI explains generation is unavailable; it never returns canned sites.
- **No fake auth.** Without Supabase, auth actions return a setup error instead of creating local sessions.
- **No fake publishing.** The built-in `/s/<slug>` publisher is real; custom domains/external deploy are labeled unavailable.
- **Static-site model.** Generated projects are HTML/CSS/JS/text files. This keeps preview, export, and publishing deterministic and safe.
- **SSE emits status, not raw tokens.** This avoids leaking partial provider output and keeps the UI stable.
- **Snapshots over mutable live files.** Publishing points at a version; live sites do not change until republished.
- **Real template previews, not recreations.** Gallery cards use the supplied collage artwork cropped per panel (`public/templates/*.webp`) instead of rebuilding each design in CSS; `SiteMock` is now limited to the four decorative hero/auth mini-mocks.
- **Server actions vs `"use server"` constraints.** Types/constants must live outside action modules (this caused and fixed the auth bug above).

---

## 5. Known limitations

1. **No live external validation yet.** Supabase, Anthropic, and the full authenticated flow are untested end-to-end.
2. **No billing/checkout.** Plans are display/enforcement only; upgrades are manual/contact.
3. **No custom domains.** Only `${APP_URL}/s/<slug>`.
4. **No external deploy provider.** Vercel/Netlify deployment is via ZIP/manual; token env vars are reserved but unused.
5. **Static sites only.** No server-side forms, databases, or dynamic APIs in generated sites. Forms are visual-only in preview.
6. **Assets are text-based.** Only SVG images are supported; no PNG/JPEG/WebP upload pipeline.
7. **No collaborative editing.** One owner per project; no real-time multi-user presence.
8. **No email templates.** Supabase default emails are used.
9. **No automated E2E suite.** Unit tests + build + manual smoke tests only.
10. **Arabic slug fallback.** Arabic-only project names get a random `site-xxxxxxxx` slug unless the owner edits it.

---

## 6. Security posture

- Service-role and Anthropic keys are server-only; no client import path.
- RLS on all user tables; server-only tables hidden from clients.
- User identity derived from the Supabase session, never the request body.
- Atomic credit spending prevents race-based overspending.
- Refunds use the service role and are recorded as transactions.
- File paths and extensions are allow-listed before storage.
- Preview/public content is sandboxed without same-origin access.
- External links hardened; `javascript:` URLs removed.
- Public pages use CSP `sandbox` + `frame-ancestors 'none'`.
- API errors are sanitized; unexpected errors are logged server-side only.

Remaining hardening ideas (not required for activation):

- Add a nonce-based CSP for the main app shell.
- Add CSRF/origin checks on mutating API routes (currently same-origin cookies + JSON + Supabase auth).
- Add audit logging for publish/unpublish and plan changes.
- Add per-user IP limits in addition to per-user limits.

---

## 7. Repository state

- App root: `C:\Users\badr\Documents\Default Project\forma`
- Git repository linked to `https://github.com/alshyfybdr9-design/forma.git` (`main`).
- Netlify site `clinquant-swan-81178a` deploys `main` to `https://forma.busna1.com`.
- `node_modules` installed; `AGENTS.md` is generated by `next dev` and is not product documentation.
- No `.env.local` or secrets are kept in this workspace; production env lives in Netlify.

---

## 8. Activation checklist (historical local setup)

This was the original local activation checklist. Live deployment is covered in section 12.

Do these when credentials are available. No code changes should be needed for steps 1â€“7.

1. **Create a Supabase project.**
2. **Run** `supabase/migrations/0001_init.sql` in the SQL Editor.
3. **Fill `.env.local`:**
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
   SUPABASE_SERVICE_ROLE_KEY=<service role key>
   ANTHROPIC_API_KEY=<anthropic key>
   ANTHROPIC_MODEL=claude-sonnet-4-5
   APP_URL=http://localhost:3000
   ```
4. **Configure Supabase Auth URLs:**
   - Site URL: `http://localhost:3000`
   - Redirect: `http://localhost:3000/auth/callback`
5. **Optionally disable email confirmation** for immediate local signup.
6. **Restart** `npm run dev` and open `/setup`; confirm env + database are ready.
7. **Run the end-to-end smoke test:**
   - sign up â†’ dashboard
   - create a project â†’ auto-generation â†’ preview
   - send an edit â†’ only affected files change
   - export ZIP and inspect `index.html`
   - restore a prior version
   - publish â†’ open `/s/<slug>` â†’ unpublish
   - rename/duplicate/delete a project
   - check credits and transaction history
8. **Only if requested/authorized:** deploy to Vercel with production env, update `APP_URL`, add the production callback URL, and re-run the smoke test.

No credentials were invented, no paid services were created, and nothing was deployed publicly.

---

## 9. Suggested next steps after activation

1. Add Playwright E2E coverage for auth, generation (mocked provider), publish, and export.
2. Add a real billing provider (Stripe/Paddle) with webhook-driven plan changes; keep the DB as authority.
3. Add custom-domain verification and TLS provisioning.
4. Add raster image uploads and an asset pipeline.
5. Add an external deploy adapter (Vercel/Cloudflare) behind the existing provider boundary.
6. Add observability: structured logs, error tracking, and generation latency/cost metrics.
7. Add admin tooling for manual plan grants and abuse review.

## 10. Advanced feature update (2026-12-14)

- **Redesign My Website**: added a new dashboard flow (New Website -> Redesign a URL). Server validates URL, blocks localhost/private/internal/metadata targets, resolves DNS to prevent SSRF, follows limited redirects, and fetches HTML only (no script execution). FORMA extracts structure/content/style signals, shows an analysis report (strengths, weaknesses, improvements, SEO/UX notes, proposed direction), then creates a redesign project and generates an original static redesign in the existing preview/chat workflow. Rate-limited and auth-protected.
- **Screenshot to Website**: added a new dashboard flow (New Website -> Screenshot to website). User uploads 1-4 screenshots (PNG/JPG/WebP, size-limited), chooses reproduce closely / inspired original / improve design, adds notes. Images are passed to Gemini as multimodal input for generation; result opens in the existing workspace for conversational edits and preview.
- **AI provider**: Gemini (`gemini-3.1-flash-lite` default) is the active provider; Anthropic remains supported by config. Gemini schema sanitization, long-request timeout, and fallback model retries are applied so a busy/unavailable configured model does not block generation.
- **Pricing**: product set to free in app config (zero credit cost, no plan limits in code). Supabase live DB must also run the free-plan SQL if it was initialized with old limits.
- **Verification (2026-12-14)**: typecheck pass, lint pass, tests 46/46 pass.

### Known follow-ups
- Run free-plan SQL on the live Supabase project (if not already applied).
- Confirm production env vars / Supabase Auth redirect URLs for https://forma.busna1.com.
- Run a real end-to-end Gemini generation in the deployed environment (provider/model/key/network dependent).
- Consider storing screenshot uploads in Supabase Storage instead of message metadata for very large images / long-term history.
- Consider adding URL analysis caching and stronger bot/abuse protection for public deployment.


## 11. Advanced features batch 2 (2026-12-15)

- **3 design variations**: describe-mode option creates 3 projects (A minimal luxury / B modern editorial / C dark premium) via `/api/projects/variations`, then `/dashboard/variations` auto-generates and previews each using the existing chat pipeline; user can open any variant and continue editing.
- **Brand memory**: added `brand_profiles` migration (`supabase/migrations/0002_brand_profile.sql`), `/api/brand` GET/PUT, settings UI, and automatic brand-context injection into generation/edit prompts (with per-project opt-out toggle on new project form).
- **Design improvement review**: added `/api/projects/[id]/review` (Gemini JSON review) and workspace "Design review" dialog; suggestions can be inserted into the editor for user-approved apply (no automatic overwrite).

### Notes / follow-ups
- Apply `0002_brand_profile.sql` on the live Supabase DB.
- Variations currently create 3 separate projects (simple/reliable). Can be optimized later to shared-content multi-variant generation.
- Review "apply" inserts prompt into composer for explicit user confirmation; can be extended to batch-apply with preview diff.

---

## 12. Current state (2026-12-19)

### 12.1 Deployment and generation

- The live app is the Git-linked Netlify site `clinquant-swan-81178a`, serving `https://forma.busna1.com` from `main` of `https://github.com/alshyfybdr9-design/forma.git`.
- The static `forma-studio/` prototype was **not** deployed over the live app. Its visual language is being ported into the real `forma/` app instead.
- The generation blocker was `gemini-flash-latest` returning HTTP 503/high demand. Code now prefers `gemini-3.1-flash-lite` with fallbacks (`17fe4f3`, `793a7c8`). Netlify published `main@793a7c8` for the generation fix, then `main@a14a5ef` for the UI restyle.
- `/api/setup/status` may still report `GEMINI_MODEL` as `gemini-flash-latest` from Netlify env; the runtime fallback chain still selects a working model. Setting Netlify env `GEMINI_MODEL=gemini-3.1-flash-lite` is optional but removes the misleading status label.
- Production end-to-end generation is still not confirmed 100 percent: that requires an authenticated live session and cannot be faked locally.

### 12.2 UI restyle

- Ported the `forma-studio` palette, typography, and component shapes into `forma/`: indigo/violet accent, yellow/orange highlights, Rubik + Alexandria fonts, rounded cards and pills, softer shadows, gradient hero/CTA panels, and refreshed header, mobile nav, auth shell, buttons, inputs, textareas, cards, and badges.
- Also restyled marketing sections (how/pricing/FAQ/footer), dashboard header/cards/new-project form/setup page, and workspace chat/preview surfaces.
- Preserved behavior, Arabic-first copy, RTL/LTR parity, template collage previews, Tavola hero example, redesign, screenshot-to-site, 3 variations, Brand Memory, and Design Improvement Review. No paid gating was added.
- Untracked prototype helpers under `src/components/library/` and `src/lib/library/` are not referenced by the app and were intentionally left out of the commit.
- Encoding fixes: restored Arabic "My Projects" labels in `site-header.tsx` and curly quotes in `auth-shell.tsx` after PowerShell mangled them during styling edits; removed a duplicate `font-feature-settings` declaration from `globals.css`.

### 12.3 Verification after restyle

- `npm run typecheck`, `npm run lint`, `npm test` (46/46), and `npm run build` all pass locally.
- `git diff --check` is clean.
- The UI restyle was committed as `a14a5ef` and pushed to `main`; Netlify published it. Live HTML on `/`, `/signup`, `/login`, and `/setup` contains the new classes and no application-error markers.

---

## 13. Exact prototype copy with real backend (2026-12-19, local only)

### 13.1 Scope decision

- The user rejected the style-only port as an answer and chose **exact prototype copy**: the landing and studio must look like `forma-studio/` pixel-for-pixel, including the six template names, images, collage, order, and Tavola example.
- Extra product features (variations, screenshots, brand, review, full dashboard) remain in the codebase but are intentionally not exposed in the exact prototype UI.
- Nothing in this section has been pushed or deployed. The live site still serves the previously approved `a14a5ef` restyle. A fresh approval is required before push/deploy.

### 13.2 Implementation

- Copied `forma-studio/index.html`, `studio.html`, CSS, fonts, images, and `sites.js` unchanged into `public/forma-studio/`; only asset URLs were made absolute (`/forma-studio/assets/...`) and navigation links point to `/studio` or `/`.
- Serve the prototype HTML at `/` and `/studio`. Netlify's Next runtime did not honor `beforeFiles` rewrites that point at files under `public/` (live `/` returned 404 while `/forma-studio/index.html` returned 200), so `/` and `/studio` are now Node Route Handlers (`src/app/route.ts`, `src/app/studio/route.ts`) that return embedded copies of the two HTML files. `scripts/embed-proto-html.mjs` regenerates `src/generated/proto-html.ts` from `public/forma-studio/{index,studio}.html` on `prebuild`/`predev` (and via `npm run embed:html`). All CSS/JS/images stay in `public/forma-studio/assets/`. The React dashboard, auth, and API pages remain at their original routes.
- Added `GET /api/session` using `getAuthContext()`; `GET /api/projects` (list) and `GET /api/projects/[id]` (bundle including versions) were added as read APIs for the static studio.
- `src/proxy.ts` now redirects unauthenticated `/studio` to `/login?next=/studio`, and authenticated `/login?next=...` honors a safe internal `next` instead of always forcing `/dashboard`.
- Added `public/forma-studio/assets/js/forma-api.js`: same-origin adapter for session, create/list/get project, rename, chat SSE (status/done/error), preview, publish, and version restore.
- Replaced demo actions in `app.js`: hero build creates a real project and streams initial Gemini generation, then redirects to `/studio?project=<id>`; edit chips call the real chat endpoint. Template filters, FAQ, pricing toggle, and the six static previews remain exactly as in the prototype.
- Replaced demo actions in `studio.js`: real chat/generation/edits, real preview refresh in a sandboxed iframe (no innerHTML injection of generated HTML), real publish with canonical URL, real project rename, and real undo/redo through project versions. Template switching and section toggles issue real chat edits while keeping the prototype DOM and labels.
- Static template previews remain local prototype data; generated projects use the server-built preview from `/api/projects/[id]/preview`.

### 13.3 Verification

- `node --check` passes for `sites.js`, `forma-api.js`, `app.js`, and `studio.js`.
- `npm run typecheck`, `npm run lint` (0 errors), `npm test` (46/46), and `npm run build` all pass locally.
- Local production smoke test on port 4310: `/` returns 200 with the prototype hero markup, `/forma-studio/assets/css/styles.css` returns 200, `/studio` returns 307 to `/login?next=%2Fstudio`, `/api/session` returns `{"authenticated":false,"user":null}`, and `/api/projects` returns 401 without a session.
- Remaining before deploy: authenticated end-to-end generation/edit/publish smoke test, then commit + fresh user approval for push and Netlify deploy.

### 13.4 Real-backend end-to-end verification (2026-12-22, local only)

- **Gemini reliability:** `src/lib/ai/gemini.ts` now gives each model its own attempt window (2 min per model, 10 min overall) and falls through to the next model on slow, overloaded, or malformed output instead of hanging on one request. Model order is `gemini-3.1-flash-lite` → `gemini-flash-lite-latest` → `gemini-3.5-flash` → `gemini-3.8-flash`; `gemini-flash-latest` is remapped to the first fallback, and the default in `env.ts` / `.env.local` was `gemini-3.1-flash-lite` at that point (later restored as described in section 13.6). Observed generation/edit times with `gemini-3.1-flash-lite`: 14–31 s.
- **Prototype wiring polish (no markup or CSS changes):** Arabic error mappings for `INVALID_INPUT`, `ALREADY_RUNNING`, `AI_INVALID_OUTPUT`, `FILE_VALIDATION_FAILED`; template switching and section pills update local UI state (active template, pill on/off) only after the backend edit succeeds; section prompts describe each section explicitly.
- **Headless Chrome (CDP) authenticated E2E** against `next start -p 3000` with a temporary Supabase user (created via admin API, deleted after):
  - Landing `/` rendered the prototype hero dock. Submitting a prompt while logged out saved the draft and redirected to `/login?next=/studio`; after login, `/studio` picked up the draft, generated a real site (31 s), and redirected to `/studio?project=<id>` with a sandboxed preview iframe.
  - Studio chat edit (`أضف زر واتساب عائم...`) took 15 s and refreshed the preview from 4,695 to 6,679 chars with the WhatsApp button. Publish returned `https://forma.busna1.com/s/<slug>` and the page was reachable (HTTP 200).
  - Undo restored the first version and redo restored the edited version (~5 s each), both refreshing the preview.
  - Project rename persisted via `PATCH /api/projects/[id]`; `/studio` without a query auto-opened the most recent project, and a full reload restored the preview, chat history, and local UI state.
  - Template menu switch (`عَبق`) completed in 14 s; hiding a section via its pill completed in 17 s and removed the target section from the preview.
  - Browser console: 0 errors. `node --check` passes for all four prototype scripts; `npm run typecheck`, `npm run lint` (0 errors), `npm test` (46/46), and `npm run build` pass.
  - The temporary user, project, versions, files, publication, and published URL were deleted afterwards (`/s/<slug>` returns 404).
- **Local deploy blocker found:** after pushing `e004974`, Netlify built and served `/forma-studio/assets/*`, `/api/session`, `/login`, and the `/studio` auth redirect, but `beforeFiles` rewrites in `next.config.ts` did not map `/` or `/studio` to the HTML files in `public/` (live `/` returned 404, authenticated `/studio` returned 404). This was fixed in `fb3d7f6` as described in section 13.1.

### 13.5 Live deployment verification (2026-12-22)

- Pushed `fb3d7f6` (`Serve prototype HTML via route handlers for Netlify`) to `origin/main`; Netlify deployed it. `https://forma.busna1.com/` now returns 200 with the prototype landing (`heroDock`), and `/studio` redirects logged-out visitors to `/login?next=%2Fstudio`.
- Headless Chrome (CDP) authenticated E2E against the live site with a temporary Supabase user (deleted after): landing loaded in 1.3 s; logged-out prompt saved the draft and redirected to `/login?next=%2Fstudio`; login led to `/studio?project=<id>` and real generation finished in 37.3 s (4,526-char preview, `مسودة` badge); chat edit (`أضف زر واتساب عائم...`) finished in 16.2 s and refreshed the preview to 5,008 chars containing WhatsApp; publish finished in 4.1 s and returned `https://forma.busna1.com/s/forma-xz6b2jb`, which was reachable (HTTP 200, 4,166 bytes, contains WhatsApp). Browser console: 0 errors. Database had versions `Initial generation` and `Edit`.
- The temporary user and all related projects, versions, files, and publication were deleted; `/s/forma-xz6b2jb` and the earlier test slug both return 404.
- Final checks after the route-handler change: `node --check` on prototype scripts, `npm run typecheck`, `npm run lint` (0 errors, 16 prototype warnings), `npm test` (46/46), and `npm run build` pass. At that point the model default was still `gemini-3.1-flash-lite`; see section 13.6.

### 13.6 Restore the original Gemini model (2026-12-22)

- Per the user's request, the AI model was returned to the one used before the reliability change: `gemini-flash-latest`. Updated `src/lib/env.ts` (both defaults), `.env.local`, `.env.example`, and the setup snippet in `src/app/setup/page.tsx` to `gemini-flash-latest`.
- `src/lib/ai/gemini.ts` no longer remaps `gemini-flash-latest` to `gemini-3.1-flash-lite`; the configured model (or `DEFAULT_MODEL = "gemini-flash-latest"` when unset) is now tried first. The existing fallback chain (`gemini-3.1-flash-lite`, `gemini-flash-lite-latest`, `gemini-3.5-flash`, `gemini-3.8-flash`) and per-attempt timeout remain as a safety net if the primary model is slow or unavailable.
- Direct API probe on 2026-12-22: `gemini-flash-latest` did not reply to a minimal request within 45 s, while `gemini-3.1-flash-lite` replied in 0.4 s. Netlify's `GEMINI_MODEL` was already `gemini-flash-latest`, so deploying this change makes the live site try that model first and fall back automatically if needed.
- Re-ran `npm run typecheck`, `npm run lint` (0 errors), `npm test` (46/46), and `npm run build`; all pass.

### 13.7 Switch primary model to Gemini 3.8 Flash (2026-12-23)

- Per the user's request, the primary model is now `gemini-3.8-flash`. Updated `src/lib/env.ts`, `src/lib/ai/gemini.ts` (`DEFAULT_MODEL`), `.env.local`, `.env.example`, the setup snippet, and `public/forma-studio/README.md`.
- Netlify still has `GEMINI_MODEL=gemini-flash-latest` pinned in its environment, which cannot be edited from this workspace. `getGeminiModel()` in `env.ts` therefore maps both an empty value and the legacy `gemini-flash-latest` alias to `gemini-3.8-flash`; any other explicit `GEMINI_MODEL` value is still respected. Both `getGeminiConfig()` and `getConfigurationStatus()` use this helper so the runtime and `/api/setup/status` agree.
- The fallback chain (`gemini-3.1-flash-lite`, `gemini-flash-lite-latest`, `gemini-3.5-flash`) remains in `gemini.ts` as a safety net if `gemini-3.8-flash` is slow or unavailable.
- `npm run typecheck`, `npm run lint` (0 errors), `npm test` (46/46), and `npm run build` pass.

---

## 14. Phase 1: guided Arabic onboarding, voice note, and one-click publishing (2026-12-23)

### 14.1 What was built

- **Guided start flow at `/start` (auth-gated):** unauthenticated visitors are redirected to `/login?next=%2Fstart`; `/start` is also protected in `src/proxy.ts`. After login, one clear step per screen in Arabic RTL, mobile-first:
  1. **نوع النشاط** — 8 tappable business types (including “شيء ثاني” with a short custom label).
  2. **هدف الزوار** — 7 tappable goals. Goals that need a phone number (call / WhatsApp) reveal an optional phone field; phone input is normalized and validated.
  3. **تفاصيل إضافية (اختياري)** — free text plus an optional voice note. The recorder uses `MediaRecorder` (about 60 s max) with an upload fallback, shows “جاري التسجيل / جاري التفريغ” states, appends the transcript to the details text, and gives a simple Arabic message if the mic is denied, unsupported, or times out. The owner can always edit the text or skip.
  4. **تأكيد الملخص** — editable summary (business type, goal, business name, phone, details) with “تعديل” links that jump back to the matching step and return. Submitting creates the project and streams generation progress in Arabic.
- **Shared onboarding model** (`src/lib/onboarding.ts`): zod schema, option lists/labels, `normalizePhone`, `composeOnboardingPrompt`, `deriveOnboardingProjectName`, `describeOnboarding`, and `formatOnboardingUserMessage`.
- **Server-side prompt composition:** `POST /api/projects` accepts either `{ onboarding }` (new path) or legacy `{ prompt }` (landing hero free text, unchanged). The onboarding path composes the technical generation prompt on the server; it is never sent from or shown to the client.
- **Storage without schema changes:** the user message keeps a short friendly Arabic summary in `messages.content` (what the owner sees in studio chat) and stores `{ kind: "onboarding", useBrand, onboarding, prompt }` in `messages.metadata`. `src/lib/ai/execute.ts` reads `metadata.prompt` when present for generation and later chat turns, so studio edits still see the full brief while the visible chat stays readable. Legacy messages still use `content`.
- **Voice transcription API** (`POST /api/voice/transcribe`): authenticated, rate-limited (`voice:<userId>`, 15 per 10 minutes), validates MIME allowlist and size/base64 (`src/lib/voice.ts`), then calls Gemini with `inlineData` (`src/lib/ai/transcribe.ts`).
- **Fast transcription model order:** `gemini-3.8-flash` was too slow for short voice notes (live 504 after ~32 s). Transcription now uses its own ordered list in `src/lib/env.ts` (`getTranscribeModels`): `gemini-3.1-flash-lite`, `gemini-flash-lite-latest`, `gemini-3.5-flash`, with optional `GEMINI_TRANSCRIBE_MODEL` override; per-attempt timeout 20 s, overall 50 s so the route finishes inside hosting/gateway limits. Main site generation still uses `gemini-3.8-flash` via `getGeminiModel()`.
- **Landing and studio:** `/` keeps its hero free-text prompt and `/studio` prototype behavior; primary CTAs now open `/start` and header auth links open `/login`. Studio publish success now shows the real published URL as a clickable link, a copy-link button (with `execCommand` fallback), a WhatsApp share button (`wa.me`), and updated Arabic copy.
- **No changes** to `forma-project.zip` or the root `forma-studio/` prototype. The pre-existing untracked `src/components/library/` and `src/lib/library/` directories were left untouched and excluded from commits and the refresh zip.

### 14.2 Commits and deployment

- `1a039eb` — “Add guided Arabic onboarding with voice input and one-click publishing” (feature).
- `a6c2b33` — “Keep voice notes fast and show a friendly onboarding chat message” (transcription model order/timeouts, friendly studio chat message separated from hidden prompt, tests).
- Both pushed to `origin/main`; Netlify deployed the live site at `https://forma.busna1.com`. `/api/setup/status` reports `model: gemini-3.8-flash`, `provider: gemini`, `database: ready`.

### 14.3 Verification

- Local: `npm run typecheck`, `npm run lint` (0 errors, 17 warnings), `npm test` (70/70), `npm run build` all pass. `node --check` passes for the prototype scripts.
- Live headless Chrome (CDP) mobile-viewport (390×844) E2E against `https://forma.busna1.com` with a temporary Supabase user (created with the admin API and deleted afterwards):
  - Logged-out guards: `/start` → 307 `/login?next=%2Fstart`, `/studio` → 307 `/login?next=%2Fstudio`, `/api/voice/transcribe` and `/api/projects` → 401. Landing `/` has 8 `/start` links, hero dock, and hero prompt.
  - Login lands on `/start`; step 1 shows 8 options; step 2 shows 7 options; selecting “يتصلون فيني” reveals the phone field; step 3 shows recorder + upload controls. No horizontal overflow on any step at 390 px.
  - Voice: recording via fake mic stops, transcribes in ~5–6 s, and appends the transcript to the details field; WAV upload fallback also appends a transcript. Direct `POST /api/voice/transcribe` with the test WAV returns 200 in ~5.4 s; unsupported MIME returns 415 `UNSUPPORTED_AUDIO`.
  - Review screen shows the edited choices/phone/details; jumping back to business type and saving returns to review with the selection preserved. Added business name `مقهى رشفة الاختباري`, generated in ~52.9 s, and redirected to `/studio?project=<id>`.
  - Studio loaded the project name, “مسودة” badge, and sandboxed preview iframe. Studio chat displayed the friendly message (business type, goal, name, details) and did not expose the hidden prompt. Preview HTML contained the exact `tel:966501234567` link and the business name, with no AI/tool mentions.
  - Publish showed the canonical `https://forma.busna1.com/s/<slug>` link, a `wa.me` share link containing the URL, and the updated note. The copy button showed “تم نسخ الرابط ✨” and changed its label to “تم النسخ ✓” (the test harness could not read the headless clipboard back due to a browser permission restriction, which is a harness limitation, not an app failure).
  - Database: project `published`, publication row with slug/version, first user message `metadata.kind = "onboarding"` with answers, friendly `content`, and `metadata.prompt` containing the composed brief (`tel:966501234567`, business name).
  - Public site returned 200 with `tel:966501234567` and the name; mobile render showed the correct title, heading, tel links, and zero horizontal overflow.
  - Browser console: 0 errors. Cleanup: temporary user deleted (HTTP 200), projects/publications remaining 0, published URL returns 404.

### 14.4 How to test from a phone

1. Open `https://forma.busna1.com` on a phone and tap the main start button (or open `/start` directly). If you are not logged in, sign in or create an account and you will be returned to `/start`.
2. Tap your business type, then your visitor goal. For “يتصلون فيني” / “يراسلونك واتساب”, enter your phone number (optional for testing).
3. On the optional details step, tap “سجّل رسالة صوتية”, describe your business in Arabic, then tap stop and wait for the text to appear (or upload an audio file / type details). You can edit the text or skip.
4. Review the summary; tap “تعديل” to adjust any answer, set the business name, then tap “ابنِ موقعي الآن”. Wait about 30–60 seconds for the Arabic progress steps.
5. In the studio, check the live preview and chat. Tap publish, open the published `https://forma.busna1.com/s/...` link on your phone, copy it, or send it via WhatsApp.

### 14.5 Phase 1 boundary

- Included: login-gated guided onboarding, tappable answers, optional voice note, editable summary, server-side prompt composition + generation, studio preview, and one-click publishing to a Forma subdomain.
- Not in Phase 1 (planned next): point-and-say, Fix-it, pre-publish checks, section-library refactor, plan limits/cost tracking, admin model-switch UI, and custom domains.
