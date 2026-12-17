# FORMA

**Conversational AI website builder — Arabic-first, production-oriented.**

FORMA turns a one-sentence brief into a complete static website (HTML, CSS, JavaScript), then lets the owner refine it in a chat. It is built for the polish of a premium site builder and the conversational flow of an AI product: isolated live preview, version history, ZIP export, credit metering, and built-in publishing to a real URL.

> **Current activation state:** the application is fully implemented and passes build, type, lint, and unit tests. Real Supabase auth/database and Anthropic generation still require project credentials. See [`DEVELOPMENT_STATUS.md`](./DEVELOPMENT_STATUS.md) and the activation checklist below.

---

## What is implemented

### Product

- Premium Arabic-first marketing site with a full English locale and RTL/LTR switching.
- Email/password signup, sign-in, sign-out, password reset, and auth callback handling.
- Dashboard with project cards, abstract previews, credits/usage, transactions, and plan limits.
- New-project flow with prompt examples, cost preview, and automatic first build.
- Workspace with:
  - Streaming chat and progress states (planning → writing → saving).
  - Isolated `srcDoc` preview with desktop/tablet/mobile widths, fullscreen, page switcher, and live navigation.
  - Inline project rename/description editing and typed-confirmation delete.
  - Version history with one-click restore.
  - ZIP export.
  - Publish / republish / unpublish with a stable `/s/<slug>` URL.
- Account settings: name, password, language, plan, usage, and transaction history.
- Setup readiness page at `/setup` that reports missing configuration without exposing secrets.
- Built-in sharing page at `/s/<slug>` with sandboxed CSP.

### Engineering

- Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS v4, shadcn-style primitives, Lucide icons.
- Supabase Postgres + Auth + RLS. All authorization is derived server-side from the session.
- Anthropic Claude via server-only SDK with forced tool use and Zod validation.
- Provider abstraction (`src/lib/ai/`) so another model provider can be added without touching the workspace.
- Atomic credit spending, automatic refunds on failed generations, and Postgres-backed rate limiting.
- File validation and path-traversal protection for every generated or edited file.
- Snapshot-based versioning through an atomic Postgres function.
- Self-contained preview/public HTML builder with CSS/JS/SVG inlining and link rewriting.
- Vitest suite covering validation, merge behavior, preview building, ZIP output, slug rules, and plan/SQL parity.

---

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js `16.5.1` (App Router, Turbopack) |
| UI | React `19.3.1`, TypeScript `5.9.3`, Tailwind CSS `4.3.5` |
| Components | Local shadcn-style primitives on Radix UI, Lucide icons |
| Database/Auth | Supabase (`@supabase/ssr` `0.12.7`) |
| AI | Anthropic SDK `1.20.0`, Claude Sonnet (`claude-sonnet-4-5` by default) |
| Validation | Zod `4.6.7`, custom file validator |
| Export | JSZip `3.10.2` |
| Tests | Vitest `5.1.2` |
| Hosting | Vercel-compatible; built-in static publishing works on any Node host |

Requirements: **Node.js 20.9+** (developed on Node 26) and npm.

---

## Quick start

```bash
cd forma
npm install
cp .env.example .env.local
# fill in Supabase + Anthropic values (see below)
npm run dev
```

Open <http://localhost:3000>.

Without credentials the marketing site, auth screens, and `/setup` still render. Auth submissions show a clear “needs setup” message instead of failing silently.

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm run start` | Run the production build |
| `npm run typecheck` | TypeScript strict check |
| `npm run lint` | ESLint (Next core-web-vitals + TypeScript) |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Watch tests |

---

## Environment variables

Copy `.env.example` to `.env.local`. Never commit `.env.local`.

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL, `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon/publishable key (safe for browsers under RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only key for refunds and reading published sites. **Never expose to the client.** |
| `ANTHROPIC_API_KEY` | Yes | Server-only Anthropic key |
| `ANTHROPIC_MODEL` | No | Defaults to `claude-sonnet-4-5` |
| `APP_URL` | No | Public origin, e.g. `https://forma.example.com`. Defaults to `http://localhost:3000`. Used for auth emails and published URLs. |
| `AI_PROVIDER` | No | Defaults to `anthropic` |
| `NEXT_PUBLIC_SALES_EMAIL` | No | Contact shown for Pro/Business (billing checkout is not enabled) |
| `VERCEL_TOKEN`, `VERCEL_TEAM_ID` | No | Reserved for an external deploy provider; not used by the built-in publisher |

`NEXT_PUBLIC_*` values are visible to the browser. All secrets are read only in server code.

---

## Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste the contents of [`supabase/migrations/0001_init.sql`](./supabase/migrations/0001_init.sql), and run it once. The migration is idempotent.
3. In **Project Settings → API**, copy:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - anon/publishable key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - service_role key → `SUPABASE_SERVICE_ROLE_KEY`
4. In **Authentication → URL Configuration**:
   - Site URL: your `APP_URL`
   - Redirect URLs: `${APP_URL}/auth/callback`
   - For local development, also add `http://localhost:3000/auth/callback`.
5. For quick local testing, disable **Confirm email** under **Authentication → Providers → Email**. Otherwise signup returns “check your email” and the callback confirms the address.
6. Visit `/setup` and click **Re-check** to confirm the configuration and migration.

### What the migration creates

- `plans` — the enforcement source of truth for prices, credits, and project limits.
- `profiles` — plan, credit balance, billing period.
- `projects`, `project_files`, `project_versions`.
- `conversations`, `messages`.
- `usage_transactions` — every grant/spend/refund/reset.
- `project_publications` — slug, version, status, URL.
- `rate_limits` — server-only fixed-window counters.
- RLS policies for every user-owned table.
- Atomic functions:
  - `spend_credits` (balance check + spend in one transaction)
  - `admin_grant_credits` (server-only refunds/grants)
  - `commit_project_files` (file upserts/deletes + version snapshot)
  - `duplicate_project`
  - `ensure_credit_period`
  - `check_rate_limit`
  - `enforce_project_limit`
  - `handle_new_user` (profile bootstrap)

Only `duplicate_project`, `ensure_credit_period`, and `check_rate_limit` are exposed to authenticated users.

---

## Anthropic setup

1. Create a key at [console.anthropic.com](https://console.anthropic.com).
2. Set `ANTHROPIC_API_KEY` in `.env.local` (server only).
3. Optionally set `ANTHROPIC_MODEL`. The default is `claude-sonnet-4-5`.
4. Restart the dev server.

The key is never sent to the browser. `/setup` only reports whether it exists.

---

## How generation works

1. The workspace posts a prompt to `/api/projects/[id]/chat` (server-sent events).
2. The server enforces rate limits, then atomically spends credits.
3. FORMA sends the current project files and conversation to Anthropic using **forced tool use**:
   - `create_website` for a first build.
   - `apply_changes` for an edit (only upserts/deletes the files that change).
4. The provider response is validated with Zod and the file validator:
   - Allowed extensions only: `html`, `css`, `js`, `mjs`, `svg`, `json`, `txt`, `xml`, `webmanifest`.
   - Max 60 files, 512 KB per file, 8 MB total.
   - No absolute paths, traversal, hidden files, backslashes, or binary content.
   - `index.html` is required.
5. Valid files are committed atomically, a version snapshot is created, and the assistant summary is stored.
6. The client reloads the preview and reconciles credits. A failed provider/validation run refunds the credits and reports it.

Generation costs **25 credits**; an edit costs **5**. Costs live in [`src/lib/plans.ts`](./src/lib/plans.ts).

### Preview security

- Preview HTML is built server-side into a self-contained document.
- The iframe uses `srcDoc` with `sandbox="allow-scripts allow-forms allow-popups"` and **no** `allow-same-origin`, so generated code cannot read app cookies or storage.
- External links are hardened (`target="_blank"`, `rel="noopener noreferrer"`); `javascript:` links are removed; forms become visual-only.
- Internal page links post a message to the parent, which fetches the next page through the authenticated preview API.
- Published pages are served with `Content-Security-Policy: sandbox ...` and `frame-ancestors 'none'`.

---

## Publishing

FORMA includes a real built-in static publisher:

- **Publish** stores the current version and returns `${APP_URL}/s/<slug>`.
- Public pages are built from the saved snapshot, so later edits do not silently change a live site until **Republish**.
- **Unpublish** removes public access while keeping files and versions.
- Slugs are validated against the same pattern as Postgres (`^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$`).

**Not implemented:** custom domains and external deployment. The UI labels these as unavailable instead of pretending. The Pro/Business CTAs are contact-based (or disabled when no sales email is configured); there is no fake checkout.

To deploy the app itself on Vercel:

1. Import the `forma` directory as a project.
2. Add every variable from the environment table; set `APP_URL` to the Vercel URL.
3. Run the migration in the production Supabase project.
4. Add `${APP_URL}/auth/callback` to Supabase redirect URLs.

---

## Plans and credits

| Plan | Price | Monthly credits | Projects |
| --- | --- | --- | --- |
| Free | 0 SAR | 60 | 1 |
| Pro | 99 SAR | 700 | 10 |
| Business | 199 SAR | 2500 | 30 |

- The database `plans` table is the enforcement source of truth.
- `src/lib/plans.ts` mirrors it for display and is checked against the SQL by `tests/plans.test.ts`.
- Credits reset lazily per billing period via `ensure_credit_period`.
- Spending is atomic; refunds use the service role only after a failed operation.
- Billing/checkout is **disabled** by design in this build. Paid-plan activation is manual/contact-based.

---

## Project structure

```text
forma/
├─ src/
│  ├─ app/
│  │  ├─ (auth)/                 login, signup, forgot/reset password
│  │  ├─ api/                    account, projects, chat SSE, preview, export, publish, restore
│  │  ├─ dashboard/              dashboard, new project, workspace, settings
│  │  ├─ s/[slug]/               built-in public publishing
│  │  ├─ setup/                  readiness page
│  │  ├─ layout.tsx              locale, fonts, RTL/LTR
│  │  └─ page.tsx                marketing site
│  ├─ components/                marketing, auth, dashboard, workspace, UI primitives
│  ├─ lib/
│  │  ├─ ai/                     provider abstraction, prompts, Anthropic, orchestration
│  │  ├─ files/                  file types, validation, merge, snapshots
│  │  ├─ preview/                self-contained HTML builder
│  │  ├─ projects/               repository + project service
│  │  ├─ publish/                slugs, publishing service, public response
│  │  ├─ supabase/               server/admin clients, types, auth helpers
│  │  └─ i18n/                   dictionaries, locale helpers/actions
│  └─ proxy.ts                   session refresh + route protection
├─ supabase/migrations/0001_init.sql
├─ tests/
├─ .env.example
└─ DEVELOPMENT_STATUS.md
```

---

## Verification

Latest local results:

- `npm run typecheck` — passes.
- `npm run lint` — passes with no warnings.
- `npm test` — **47 tests pass** across 5 files.
- `npm run build` — passes; all routes compile.
- Manual browser checks: landing, `/setup`, `/login`, `/signup`, language switching, auth-without-credentials error handling, dashboard redirect, and 404 for unknown public slugs.

What is **not** live-tested yet: real Supabase signup/login/session/RLS, a real Anthropic generation/edit, ZIP download from a populated project, publishing to the database, and workspace/dashboard UI with real data. Those require credentials and are the remaining activation steps.

---

## Troubleshooting

- **“FORMA needs setup”** — `.env.local` is missing values. Check `/setup`.
- **Port 3000 in use** — Next prints the alternate port; set `APP_URL` to the same origin, including the port.
- **Auth emails point to the wrong host** — set `APP_URL` and add the callback URL in Supabase.
- **`Invalid use server value`** — a `"use server"` module export was not an async function. Keep constants/types in separate modules (see `src/lib/auth/state.ts`).
- **AI timeout on Vercel** — the chat route sets `maxDuration = 300`; ensure your plan allows it.
- **Fonts fail to fetch at build time** — the app uses `next/font/google`; a network-restricted build needs cached fonts or a local-font fallback.

---

## Security notes

- No service-role key or Anthropic key is imported into client components.
- All project reads/writes derive the user ID from the session, never from request bodies.
- Path traversal and MIME allow-listing are enforced before storage.
- Preview and public HTML run without same-origin access.
- RLS is enabled on all user tables; server-only tables are not readable by clients.
- Rate limits are defense-in-depth; credits are enforced atomically in Postgres.
- Error responses never include internal stack traces.

---

## License

Private project. All rights reserved.
