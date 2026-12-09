import { LAB_CONFIG } from "@/lib/lab/config"
import { ANON, findUnit, unitLabel } from "@/lib/lab/donations"
import { listPublicDonations, saveDonation, sponsorTaken, supabaseEnabled, TakenError } from "@/lib/lab/donations-server"
import { checkSlip } from "@/lib/lab/slip-check"
import { parseSlip, rateLimited, readSlip, verifySignedReading } from "@/lib/lab/slip-server"

export const maxDuration = 60

const clean = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max)

/**
 * Records a donation. No sign-in: anyone can send one, but the slip is checked here on the
 * server (a signed reading from /api/verify-slip is reused, otherwise it is read again), so a
 * donation is only marked "verified" when the amount and our account number really are on the slip.
 * The slip goes to the private "slips" bucket and the gift to the donations table in Supabase.
 * Verified gifts show on the site straight away; anything else waits for the team.
 */
export async function POST(req: Request) {
  if (!supabaseEnabled()) return Response.json({ ok: false, error: "backend" }, { status: 500 })
  if (rateLimited(req, 20)) return Response.json({ ok: false, error: "rate" }, { status: 429 })

  const d = (await req.json().catch(() => null)) as Record<string, unknown> | null
  const slip = parseSlip(d?.slip)
  if (!d || !slip) return Response.json({ ok: false, error: "slip" })

  const type = d.type === "sponsor" ? "sponsor" : "general"
  const unit = type === "sponsor" ? findUnit(String(d.unitId || "")) : undefined
  if (type === "sponsor" && !unit) return Response.json({ ok: false, error: "unit" })
  const amount = unit ? unit.price : Math.round(Number(d.amount) || 0)
  if (!unit && !(amount >= LAB_CONFIG.minAmount && amount <= 10_000_000)) return Response.json({ ok: false, error: "amount" })

  const name = clean(d.name, 60)
  if (unit && !name) return Response.json({ ok: false, error: "name" })

  // deposit date: yyyy-mm-dd, not in the future
  const depositDate = clean(d.depositDate, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(depositDate) || new Date(depositDate).getTime() > Date.now() + 30 * 3600_000)
    return Response.json({ ok: false, error: "date" })

  try {
    // checked before reading the slip, so a taken item doesn't cost a slip reading
    if (unit && (await sponsorTaken(unit.id))) return Response.json({ ok: false, error: "taken" })
  } catch (e) {
    console.error("Could not reach Supabase", e)
    return Response.json({ ok: false, error: "server" }, { status: 502 })
  }

  const signed = verifySignedReading(slip, d.reading, d.token)
  const reading = signed !== undefined ? signed : await readSlip(slip)
  const check = checkSlip(reading, amount, LAB_CONFIG.bank.accountNumber)
  const status = check.verdict === "verified" ? "verified" : "review"

  try {
    await saveDonation(
      {
        type,
        amount,
        name: name || ANON,
        unitId: unit?.id ?? null,
        item: unit ? unitLabel(unit) : null,
        depositDate,
        contact: clean(d.contact, 80) || null,
        status,
        slipAmount: check.amount.found,
        slipAccount: check.account.found?.slice(0, 40) ?? null,
        checkNote: `amount ${check.amount.status}, account ${check.account.status}${reading ? `, ${reading.legibility}` : ", not read"}`,
      },
      slip,
    )
    return Response.json({ ok: true, status, donations: await listPublicDonations(), check })
  } catch (e) {
    if (e instanceof TakenError) return Response.json({ ok: false, error: "taken" })
    console.error("Could not save the donation", e)
    return Response.json({ ok: false, error: "server" }, { status: 502 })
  }
}
