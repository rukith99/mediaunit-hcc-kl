# Crusaders' Media Lab · Holy Cross College, Kalutara

A fundraising website for the Crusaders' Media lab. Visitors walk into a 3D media room, give any amount or sponsor a whole piece of equipment, and watch it arrive on its display podium.

Built with **Next.js 16 (App Router)**, **TypeScript**, **Three.js**, **Supabase** and **shadcn/ui** (Tailwind CSS v4, Radix UI). Fonts: **Google Sans** (main) and **Geist** (figures), both self-hosted under the SIL Open Font License.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm start          # serve the production build
```

Node.js 20.9 or newer is required. The site needs a server, because donations are saved through it. It's set up for **Cloudflare Workers** (see [Deploying to Cloudflare](#deploying-to-cloudflare)); any other Next.js host works too.

## What to edit

| What | Where |
| --- | --- |
| Bank account (shown to donors), deposit reference, contact, items, prices | `src/lib/lab/config.ts` |
| Logos and the framed print in the room | `public/brand/` |
| Theme colours (purple `#60004B`, gold `#FFD800`) | `src/app/globals.css` |
| Equipment 3D models | `src/lib/lab/scene/models.ts` |
| Podium layout, colours and sizes | `src/lib/lab/scene/podium.ts` |
| Room, rug and decor | `src/lib/lab/scene/room.ts` |
| Camera moves, reveals, lighting | `src/lib/lab/scene/lab-scene.ts` |

Prices come from Cameralk quotation HCQD003121 and include 18% VAT, so the goal is Rs 2,202,470. Keep each item's `model` value: it links the item to its 3D model.

## How donating works

1. **Deposit.** The donor enters an amount (or picks an item to sponsor) and clicks *Continue to Donate*. They see the college account details, each with a Copy button, and the reference to use: **Media Lab Fundraiser**.
2. **Record.** After depositing, they click *I've made the deposit*, enter the amount they deposited, their name and the deposit date, and add a photo or PDF of the slip (or a screenshot of the transfer). Donors who deposited earlier can jump straight here with *Already deposited? Record it*.
3. **Review.** The gift is saved as **pending** and the slip is stored privately. The team checks it against the bank statement and approves it; only then does it count on the site (total, milestones, the item arriving on its podium, the supporters page). A pending sponsorship already holds its item, so nobody else can sponsor it meanwhile.

Photos are resized to about 1600 px before upload. Slips and contact details are never shown on the website.

## Saving donations for everyone (Supabase)

Out of the box the site runs in **preview mode**: donations are saved only in the visitor's own browser and count at once (there is no team to review them). To share one list between all visitors, keep every slip and lock sponsored items for everyone, connect a Supabase project. Donors never sign in.

1. Create a project at https://supabase.com.
2. Open **SQL Editor → New query**, paste the whole of `supabase/schema.sql` and click **Run**. This creates the `donations` table and a private `slips` storage bucket.
   It's the only SQL file, and it's safe to run again at any time: on a project set up with an older version it upgrades the table and keeps every recorded gift; on an up-to-date project it changes nothing. If this file changes in a future update, just run it again.
3. In **Project Settings → API keys**, copy the project URL and a **secret key** (or the legacy `service_role` key).
4. Put the values in `.env.local` (see `.env.example`), or in your host's environment variables:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   SUPABASE_SECRET_KEY=sb_secret_...
   ```
5. Restart or redeploy the site.

**How it stays safe without sign-in:** the browser never talks to Supabase. It sends the gift to this site's server (`/api/donate`), which uploads the slip to the private `slips` bucket and adds the row as `pending` using the secret key. The table has row level security on and no public policies, so nobody can read slips or contact details, or add an approved gift, with the public key. The public list (`/api/donations`) returns only approved gifts, without slips or contact details. Keep `SUPABASE_SECRET_KEY` server-side only (never prefix it with `NEXT_PUBLIC_`).

**Reviewing gifts** (Supabase **Table Editor → donations**):
- Open the slip: `slip_path` is the file in **Storage → slips**.
- If the money is in the bank statement, set `status` to **approved**. The gift shows on the site within 30 seconds.
- If it isn't, set `status` to **rejected**. A rejected sponsorship frees that item again.
- `note` is free text for the team.

**Items:** the `items` table lists every piece of equipment that can be sponsored, with its price. A sponsorship's `unit_id` must be one of them; in the Table Editor it's a pick-from-list field, and the amount and item name fill themselves in. If you change prices or items in `src/lib/lab/config.ts`, update the list near the top of `supabase/schema.sql` too and run it again.

Only one person can sponsor each unit: the database refuses a second sponsor (unless the first is rejected), and the website offers to record that deposit as a general gift instead.

## How it works

- `/`: the 3D lab (`src/components/lab/lab-app.tsx`). The Three.js scene (`LabScene`) loads only in the browser via `next/dynamic` with `ssr: false`.
- `/supporters`: "Thanks for your generous support". Item sponsors are shown with name, item and price; other donors by name only; anonymous gifts are counted.
- Donation rules (`src/lib/lab/donations.ts`): a sponsorship locks one unit at full price. General gifts form one pool that fills the remaining items from the cheapest up.

## shadcn/ui components used

Button, Card, Dialog, DropdownMenu, Input, Label, Progress, Badge, Table and Sonner (toasts), in `src/components/ui/`. Add more with `npx shadcn@latest add <component>`.

## Deploying to Cloudflare

The site runs on Cloudflare Workers through the [OpenNext adapter](https://opennext.js.org/cloudflare) (`@opennextjs/cloudflare`). The files involved:

| File | What it does |
| --- | --- |
| `wrangler.jsonc` | The Worker: its name (`crusadersmedia`), the `nodejs_compat` flag and the static files. The `WORKER_SELF_REFERENCE` service must use the same name as the Worker. |
| `open-next.config.ts` | Serves the prerendered pages from Workers static assets (no R2 or KV needed). |
| `public/_headers` | Long cache for the hashed files in `/_next/static`. |
| `.dev.vars.example` | Copy to `.dev.vars` for `npm run preview`. |

### Deploying from GitHub (Workers Builds)

In the Cloudflare dashboard, open **Workers & Pages → crusadersmedia → Settings**:

1. **Build → Build configuration**
   - Build command: `npx opennextjs-cloudflare build`
   - Deploy command: `npx opennextjs-cloudflare deploy`
2. **Build → Variables and secrets** (used while building): add `NEXT_PUBLIC_SUPABASE_URL`. `NEXT_PUBLIC_` values are baked in at build time, so it must be here.
3. **Variables and Secrets** (used while running): add `NEXT_PUBLIC_SUPABASE_URL` as text, and `SUPABASE_SECRET_KEY` as a **Secret**.
4. Push to `main` (or click **Retry build**). The site is at the `*.workers.dev` address shown under **Domains**, where you can also add your own domain.

If you rename the Worker in Cloudflare, change both names in `wrangler.jsonc` to match, or the deploy fails with "Service binding 'WORKER_SELF_REFERENCE' references Worker … which was not found".

### Deploying from your computer

```bash
npx wrangler login
npx wrangler secret put SUPABASE_SECRET_KEY     # paste the key when asked
npm run deploy                                  # reads NEXT_PUBLIC_SUPABASE_URL from .env.local
```

`npm run preview` builds the same Worker and runs it locally at http://localhost:8787 (put the values in `.dev.vars`). `next dev` still works as usual for day-to-day changes.

Notes:
- `cacheComponents` is off in `next.config.ts`, because the adapter doesn't fully support Cache Components yet and the site doesn't use them.
- The Worker is about 1.1 MB gzipped, under the 3 MB limit of the free Workers plan.
- On another host (such as Vercel), deploy as a normal Next.js app with the variables from `.env.example`.

## Preview build

`node preview/build.mjs` (after `npm run build`) bundles the same app into one self-contained `preview/dist/index.html`, with routes as `#lab` and `#supporters`. It's handy for sharing a quick look without a server.
