# Crusaders' Media Lab · Holy Cross College, Kalutara

A fundraising website for the Crusaders' Media lab. Visitors walk into a 3D media room, give any amount or sponsor a whole piece of equipment, and watch it arrive on its display podium.

Built with **Next.js 16 (App Router)**, **TypeScript**, **Three.js** and **shadcn/ui** (Tailwind CSS v4, Radix UI). Fonts: **Google Sans** (main) and **Geist** (figures), both self-hosted under the SIL Open Font License.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm start          # serve the production build
```

Node.js 20.9 or newer is required. The site needs a Node host (such as Vercel), because slips are checked on the server.

## What to edit

| What | Where |
| --- | --- |
| Bank account (shown to donors and checked on every slip), deposit reference, contact, items, prices | `src/lib/lab/config.ts` |
| What Claude is asked to read from a slip, and the matching rules | `src/lib/lab/slip-check.ts` |
| Logos and the framed print in the room | `public/brand/` |
| Theme colours (purple `#60004B`, gold `#FFD800`) | `src/app/globals.css` |
| Equipment 3D models | `src/lib/lab/scene/models.ts` |
| Podium layout, colours and sizes | `src/lib/lab/scene/podium.ts` |
| Room, rug and decor | `src/lib/lab/scene/room.ts` |
| Camera moves, reveals, lighting | `src/lib/lab/scene/lab-scene.ts` |

Prices come from Cameralk quotation HCQD003121 and include 18% VAT, so the goal is Rs 2,202,470. Keep each item's `model` value: it links the item to its 3D model.

## How donating works

1. **Deposit.** The donor enters an amount (or picks an item to sponsor) and clicks *Continue to Donate*. They see the college account details, each with a Copy button, and the reference to use: **Media Lab Fundraiser**.
2. **Record.** After depositing, they click *I've made the deposit*, enter the amount they deposited and add a photo or PDF of the slip (or a screenshot of the transfer). Donors who deposited earlier can jump straight here with *Already deposited? Record it*.
3. **Slip check.** As soon as the slip is added, the server sends it to Claude, which reads the amount, the account the money went into, the date and the reference. Plain code then compares them (no AI judgement):
   - **Amount** must equal the amount entered (for a sponsorship, the item's price).
   - **Account number** must be ours. Full numbers must match exactly; masked ones (`XXXXXXXX5944`) must agree on every visible digit, with at least 4 shown.
   - The donor sees the result right away: ✓ or ✕ for each. If only the amount differs, *Use this* fills in the amount from the slip. The deposit date is filled in from the slip.
4. **Result.**
   - **Verified** (both match): the gift shows at once. The total and milestones update, the item arrives on its podium, and the name joins the supporters page.
   - **Anything else** (mismatch, unreadable, PDF the model couldn't read, slip reading switched off): the donor can still send it, labelled *Send to our team to check*. It's saved with status **review** and stays hidden until the team approves it. A sponsorship under review still holds the item.

The slip is checked again on the server when the gift is submitted (or a signed copy of the first reading is reused, so the slip is read only once), so a donor can't fake a "verified" result from the browser. Photos are resized to about 1600 px before upload. Slips and contact details are never shown on the website.

## Saving donations for everyone (Google Sheet)

Out of the box the site runs in **preview mode**: donations are saved only in the visitor's own browser. To share one list between all visitors and lock sponsored items for everyone:

1. With the college Google account, create a Google Sheet. Open **Extensions → Apps Script**, replace the code with `apps-script/Code.gs`, and save.
2. Click **Deploy → New deployment → Web app**. Set *Execute as* to **Me** and *Who has access* to **Anyone**. Deploy and approve.
3. In the Apps Script, open **Project Settings → Script properties** and add `DONATIONS_SECRET` with a long random value. The sheet then accepts records only from your website's server.
4. Create a Claude API key at https://platform.claude.com.
5. Put the values in `.env.local` (see `.env.example`), or in your host's environment variables:
   ```
   NEXT_PUBLIC_DONATIONS_URL=https://script.google.com/macros/s/XXXX/exec
   ANTHROPIC_API_KEY=sk-ant-...
   DONATIONS_SECRET=the-same-long-random-value
   ```
6. Rebuild and redeploy the site.

Without `ANTHROPIC_API_KEY`, nothing is checked automatically and every gift waits for the team. Without `DONATIONS_SECRET`, the sheet treats every record as *review*.

**Cost:** each slip is read once by Claude Sonnet 5.5, roughly a cent or two per slip. Set `SLIP_MODEL=claude-haiku-5-5` to make it cheaper (it is weaker on handwriting). A small per-visitor limit stops the slip reader being used for anything else.

Every gift then becomes a row in the **Donations** sheet, and each slip is saved to a private Google Drive folder called **Media Lab Fundraiser slips** (the Sheet's *Slip* column links to it). The first deployment asks for Drive permission so the script can save slips.

Only one person can sponsor each unit; the script refuses a second sponsor, and the website offers to record that deposit as a general gift instead.

**Reviewing gifts:** rows with Status **review** are hidden from the site. The *Slip amount*, *Slip account* and *Check note* columns show what was read. Open the slip, and if the money is in the bank statement, change Status to **approved**: the gift then shows on the site. To discard a row, set **Show** to `FALSE`; a discarded sponsorship frees that item again.

Even verified gifts are worth reconciling with the bank statement (tick **Checked**): a slip can be edited or reused, and the check reads the slip, not the bank. If you change prices in `config.ts`, update `UNIT_PRICES` in `Code.gs` to match.

## How it works

- `/`: the 3D lab (`src/components/lab/lab-app.tsx`). The Three.js scene (`LabScene`) loads only in the browser via `next/dynamic` with `ssr: false`.
- `/supporters`: "Thanks for your generous support". Item sponsors are shown with name, item and price; other donors by name only; anonymous gifts are counted.
- Donation rules (`src/lib/lab/donations.ts`): a sponsorship locks one unit at full price. General gifts form one pool that fills the remaining items from the cheapest up.

## shadcn/ui components used

Button, Card, Dialog, DropdownMenu, Input, Label, Progress, Badge, Table and Sonner (toasts), in `src/components/ui/`. Add more with `npx shadcn@latest add <component>`.

## Deploying

Any Next.js host works. On Vercel: import the project, add `NEXT_PUBLIC_DONATIONS_URL` under Environment Variables, and deploy.

## Preview build

In the claude.ai preview there is no server, so slips are read by Claude through the artifact itself; the matching rules are the same.


`node preview/build.mjs` (after `npm run build`) bundles the same app into one self-contained `preview/dist/index.html`, with routes as `#lab` and `#supporters`. It's handy for sharing a quick look without a server.

## Tests

`npx esbuild tests/slip-check.test.ts --bundle --platform=node --outfile=/tmp/t.cjs && node /tmp/t.cjs` runs the slip-matching tests (full and masked account numbers, amounts, verdicts).
