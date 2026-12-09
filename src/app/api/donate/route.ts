import { LAB_CONFIG } from "@/lib/lab/config"
import { ANON, findUnit, unitLabel } from "@/lib/lab/donations"
import { parseSlip, rateLimited, saveDonation, sponsorTaken, supabaseEnabled, TakenError } from "@/lib/lab/donations-server"

const clean = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max)

/**
 * Records a donation. No sign-in: the slip goes to the private "slips" bucket and the gift to
 * the donations table in Supabase as "pending". It shows on the site once the team approves it.
 */
export async function POST(req: Request) {
  if (!supabaseEnabled()) return Response.json({ ok: false, error: "backend" }, { status: 500 })
  if (rateLimited(req)) return Response.json({ ok: false, error: "rate" }, { status: 429 })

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
    // checked first so a taken item doesn't upload a slip for nothing (the database enforces it too)
    if (unit && (await sponsorTaken(unit.id))) return Response.json({ ok: false, error: "taken" })
    await saveDonation(
      {
        type,
        amount,
        name: name || ANON,
        unitId: unit?.id ?? null,
        item: unit ? unitLabel(unit) : null,
        depositDate,
        contact: clean(d.contact, 80) || null,
      },
      slip,
    )
    return Response.json({ ok: true, status: "pending" })
  } catch (e) {
    if (e instanceof TakenError) return Response.json({ ok: false, error: "taken" })
    console.error("Could not save the donation", e)
    return Response.json({ ok: false, error: "server" }, { status: 502 })
  }
}
