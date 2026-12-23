# NEXOVATE'27 — Enter the Next Level

A small, playable neo-arcade website for **NEXOVATE'27**, the symposium by the
Department of Computer Science and Design, Kongu Engineering College, Erode.

The whole site is one flow: **Hero → NEX CATCH arcade game → Scoreboard**, with
an invitation popup that appears on its own when a round ends.

Built with Next.js (App Router) 16, React 19, TypeScript, Tailwind CSS v4,
Three.js + React Three Fiber + drei, Canvas 2D, and Postgres (`pg`).

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000 (admin console: http://localhost:3000/admin).

```bash
npm run build   # production build
npm run start   # serve the production build
npm run lint    # ESLint
```

## What's inside

| Piece | What it does |
| --- | --- |
| **Arcade header** | Fixed HUD control deck: scrolling LED ticker, spinning coin brand mark, pill nav (`HOME / PLAY / SCORES`) with scroll-spy, live **HI-SCORE** readout, sound toggle and a physical-arcade **INSERT COIN** register button. The mobile menu is a pixel stage-select sheet. |
| **Hero** | 3D WebGL orb (R3F) with orbit rings + shapes, chrome/volt headline, live system status and `PRESS START` → game. The WebGL loop pauses when the hero scrolls out of view and falls back to animated CSS art if WebGL is unavailable. |
| **Ticker** | Slim dual-row marquee bridging the hero and the arcade. |
| **NEX CATCH arcade** | A full 40-second original mini-game in Canvas 2D. Catch idea orbs (`+10`), grab the gold NEX orb (`+25`), snag a cyan **clock orb** to trigger ~4.5s of slow-mo (`+10`), and dodge bugs (`−15`). Chained catches build a multiplier up to ×5. Keys: `←/→` or `A/D`, or point / drag on pointer + touch. Saves your high score, shows your placement on the board, and can share the score or download a score card PNG. |
| **Invitation popup** | Opens automatically ~1.5s after a round ends (or from any invite CTA). Shows your last run summary, the top-5 live mini scoreboard, and the invite form → a player pass ticket. Already-registered visitors land straight on their saved ticket. |
| **Scoreboard** | Hall of Fame with a champion card and a 10-slot table. Shows each **registered player's best run** from the shared board, live. A run finished before claiming an invite stays cached on that device (tagged `THIS DEVICE`) until the player registers. |
| **Admin console** (`/admin`) | Login-protected dashboard showing how many people gave their details, who they are (name, email, class, player ID, score, runs, real registration timestamp), class breakdown, CSV export and per-entry removal. Not indexed by search engines. |
| **Footer** | Marquee, venue, quick links and an invite shortcut. |

Other touches: dark chrome design system with volt/coral/cyan/violet accents
driven by your chosen player class, desktop cursor glow + click sparks, scroll
progress bar, reveal-on-scroll, synthesized Web Audio sound effects (off by
default, toggle in the header or the arcade cabinet), reduced-motion support,
and a mobile menu.

## How scores and registrations work

- **Unregistered visitor plays a round** → the run is cached only on their
  device (`localStorage`) and shown on *their* board, tagged `THIS DEVICE`.
  Nobody else sees it.
- **Claiming the invite** (name + email + class) → saved to the shared store
  together with their latest run. They get a player pass (`NEX-27-XXXX`), and
  the run goes live on the public scoreboard under their name.
- **Registered player plays again** → each new run is submitted automatically
  for their player ID. Only their **best score** is shown on the board; total
  runs still tick up. If the upload fails offline, the run is retried the next
  time the board syncs.
- **Public scoreboard / `GET /api/scores`** → only the top 10 registered
  players, with name, class, score, stats and timestamp. **Emails are never
  exposed publicly.**
- **`/admin`** → shows everyone who gave their details, including emails.
  Removing an entry deletes that player and their score from the shared board.

## Shared storage

The app needs one Postgres database for the shared board. It picks storage from
`DATABASE_URL`:

| `DATABASE_URL` | Where data lives |
| --- | --- |
| **Set** | Postgres (e.g. **Supabase**). The table `nex_players` and its index are created automatically on first use — no SQL to run. |
| **Not set** | Local fallback file `./data/players.json` (git-ignored). Great for trying things on localhost, but it lives only on that machine and **will not persist on Vercel/Netlify** — set `DATABASE_URL` before publishing. |

### Using Supabase (recommended)

1. Create a free project at [supabase.com](https://supabase.com).
2. In the project, click **Connect** (top bar) → **Connection string** →
   choose the **Transaction pooler** (port `6543`) URI. It looks like
   `postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres`.
   Replace `<password>` with your database password if it isn't filled in.
   If your password has special characters (`@`, `#`, `%`, …), URL-encode them.
3. Create `.env.local` in this folder:

   ```bash
   DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres
   ```

4. Restart `npm run dev` and reload the site. The first registration creates
   the `nex_players` table automatically. You can see the rows under
   **Table Editor → nex_players** in Supabase.
5. For production, add the same `DATABASE_URL` in your host's environment
   variables (Vercel: **Project → Settings → Environment Variables**), then
   redeploy.

The pooler URI works for serverless hosts; the driver connects with SSL
enabled automatically for remote hosts. The same `DATABASE_URL` approach also
works with Neon, Railway, Render, or any Postgres host.

## Admin console (`/admin`)

- **Default login:** username `123`, password `123` (can be changed with env
  vars — see below).
- **What it shows:** a big count of **people who gave their details**, how many
  of them have a score, total runs, top score, class breakdown, and a table of
  name / email / class / player ID / best score / runs / registered at / last
  played. It refreshes every 30 seconds, on tab focus, and via **Refresh**.
- **Actions:** search the table, **Export CSV** (`/api/admin/export`),
  remove an entry (two-step confirm), log out.
- **Security:** credentials are compared in constant time; the session is a
  signed, `HttpOnly`, `SameSite=Lax` cookie (`nex_admin`) lasting 12 hours and
  marked `Secure` on HTTPS. Write/delete requests reject cross-origin browser
  calls. `/admin` sends `noindex` robots metadata.

### Change these before publishing

The `123` / `123` defaults are for local use. Set strong values in `.env.local`
(and in your host's env settings) before the site goes public:

| Variable | Purpose | Default |
| --- | --- | --- |
| `DATABASE_URL` | Postgres connection string for the shared board | *(empty → local file)* |
| `ADMIN_USER` | `/admin` username | `123` |
| `ADMIN_PASSWORD` | `/admin` password | `123` |
| `ADMIN_SESSION_SECRET` | Long random string used to sign the admin cookie | dev fallback string |
| `NEXT_PUBLIC_REGISTER_URL` | Optional external registration form (Google Form, etc.) | *(empty)* |

Generate a session secret with something like
`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

## Optional: external registration form

If you'd rather send visitors to an official form, set:

```bash
NEXT_PUBLIC_REGISTER_URL=https://forms.gle/your-official-form-id
```

or set `siteConfig.registerUrl` directly in `src/lib/content.ts`. Once set:

- Header, hero, footer and scoreboard **invite CTAs** open that URL in a new tab.
- The invitation popup still appears after a run (with your run summary and
  mini scoreboard) and swaps its form for an **OPEN OFFICIAL FORM** button.
- The built-in invite popup's name/email collection (and therefore `/admin`
  registrations) is bypassed, though `/admin` still loads whatever the shared
  store holds.

## API routes

| Method | Route | Who | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/scores` | Public | Top 10 registered players + total registrations (no emails). |
| `POST` | `/api/register` | Public | Save name, email, class + optional latest run; returns player ID, placement and board. |
| `POST` | `/api/scores` | Public (player ID) | Submit another run for an existing player; updates best score + run count. |
| `POST` | `/api/admin/login` | Admin | Check username/password, set the signed session cookie. |
| `POST` | `/api/admin/logout` | Admin | Clear the session cookie. |
| `GET` | `/api/admin/players` | Admin | Everyone who gave details + stats + storage mode. |
| `GET` | `/api/admin/export` | Admin | CSV download of all registrations. |
| `DELETE` | `/api/admin/players/[id]` | Admin | Remove one player and their score. |

All write routes are same-origin only for browsers and return JSON with
`Cache-Control: no-store`.

## Editing content

Editable copy, classes and site config live in
[`src/lib/content.ts`](src/lib/content.ts).

- `siteConfig` — name, year, host college, department, location, registration URL, socials.
- `playerClasses` — the three playable classes, their colours, stats, taglines and icons.
- `tickerWords`, `navLinks` — marquee words and header/footer links.

### Placeholders to replace before launch

No schedule, lineup, speaker names or competition specifics were provided for
this build, so none are shown:

- **Shared storage** — local file preview until `DATABASE_URL` is set (see above).
- **Admin credentials** — change `ADMIN_USER`, `ADMIN_PASSWORD` and
  `ADMIN_SESSION_SECRET` from the `123` defaults.
- **Registration** — if you use an external form, set `NEXT_PUBLIC_REGISTER_URL`.
- **Socials** — `siteConfig.socials` is empty, so the footer shows "Official
  handles dropping soon." Add `{ label, href }` entries to enable the links.
- **Year only** — the site mentions the year 2027 and nothing about dates,
  clock times, schedules or prizes.

## Design system

- Fonts: **Unbounded** (display), **Space Grotesk** (body), **Press Start 2P**
  (HUD / pixel labels), loaded with `next/font` in `src/app/layout.tsx`.
- Colours: obsidian `#07070c`, chrome cream `#f4f1ff`, volt `#d9ff3f`, coral
  `#ff5c9a`, violet `#7c5cff`, cyan `#5ce1ff`.
- Stylesheets are split into partials under `src/app/styles/` and imported from
  `src/app/globals.css` (Tailwind v4 entry). `admin.css` only styles `/admin`.

## Project map

```
src/
  app/
    layout.tsx, page.tsx, globals.css, icon.svg
    admin/page.tsx            (/admin console page, noindex)
    api/
      scores/route.ts         (GET public board, POST new run)
      register/route.ts       (POST claim invite)
      admin/login|logout|export|players/...
    styles/   base.css, header.css, hero.css, arcade.css,
              scoreboard.css, register.css, footer.css, admin.css
  components/
    Hero.tsx, HeroScene.tsx, SceneFallback.tsx, Marquee.tsx
    NexCatchGame.tsx, Scoreboard.tsx, RegisterModal.tsx
    AdminConsole.tsx          (/admin login + dashboard UI)
    Navbar.tsx, Footer.tsx, CursorFX.tsx, Reveal.tsx, ui.tsx
    providers/ExperienceProvider.tsx
  lib/
    content.ts    (editable content + config)
    api-types.ts  (shared request/response shapes)
    scoreboard.ts (local pending runs, saved pass, board merge)
    sync.ts       (browser fetch helpers for the API)
    useBoard.ts   (live shared board hook + local pending merge + retry)
    scorecard.ts  (canvas-rendered NEX CATCH score card PNG)
    sfx.ts        (Web Audio synth sound effects)
    server/
      store.ts      (Postgres + local-file store, auto schema)
      adminAuth.ts  (signed admin session + credential check)
      validation.ts (input parsing for names, emails, runs, IDs)
      http.ts       (JSON helpers, same-origin check)
```

## Notes

- `next.config.ts` enables Cache Components, partial prefetching and the
  Tailwind v4 Turbopack CSS loader; `devIndicators` is off for clean visuals.
- Route handlers are dynamic and call `await connection()` before data access,
  then return `no-store` responses. Because Cache Components is enabled, route
  files don't use the old `dynamic` / `runtime` / `revalidate` segment configs.
- The hero 3D scene uses `IntersectionObserver` to stop rendering off-screen,
  and the arcade game clock follows wall time, so both stay well-behaved on
  low-end devices and background tabs.
- `data/` (local fallback registrations and scores) is git-ignored and should
  never be committed.
