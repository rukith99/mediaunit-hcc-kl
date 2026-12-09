import { LAB_CONFIG } from "@/lib/lab/config"
import { findUnit, unitLabel } from "@/lib/lab/donations"
import { checkSlip } from "@/lib/lab/slip-check"
import { parseSlip, rateLimited, readSlip, verifySignedReading } from "@/lib/lab/slip-server"

export const maxDuration = 60

/**
 * Records a donation. The slip is checked here on the server (a signed reading from
 * /api/verify-slip is reused, otherwise it is read again), so a donation is only marked
 * "verified" when the amount and our account number really are on the slip.
 * Verified gifts show on the site straight away; anything else waits for the team.
 */
export async function POST(req: Request) {
  const backend = process.env.NEXT_PUBLIC_DONATIONS_URL || ""
  if (!/^https:\/\//.test(backend)) return Response.json({ ok: false, error: "backend" }, { status: 500 })
  if (rateLimited(req, 20)) return Response.json({ ok: false, error: "rate" }, { status: 429 })

  const d = (await req.json().catch(() => null)) as Record<string, unknown> | null
  const slip = parseSlip(d?.slip)
  if (!d || !slip) return Response.json({ ok: false, error: "slip" })

  const type = d.type === "sponsor" ? "sponsor" : "general"
  const unit = type === "sponsor" ? findUnit(String(d.unitId || "")) : undefined
  if (type === "sponsor" && !unit) return Response.json({ ok: false, error: "unit" })
  const amount = unit ? unit.price : Math.round(Number(d.amount) || 0)

  const signed = verifySignedReading(slip, d.reading, d.token)
  const reading = signed !== undefined ? signed : await readSlip(slip)
  const check = checkSlip(reading, amount, LAB_CONFIG.bank.accountNumber)

  let res: Response
  try {
    res = await fetch(backend, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      action: "donate",
      secret: process.env.DONATIONS_SECRET || "",
      type,
      amount,
      unitId: unit?.id ?? "",
      item: unit ? unitLabel(unit) : "",
      name: String(d.name || ""),
      depositDate: String(d.depositDate || ""),
      contact: String(d.contact || ""),
      slip,
      status: check.verdict === "verified" ? "verified" : "review",
      slipAmount: check.amount.found ?? "",
      slipAccount: check.account.found ?? "",
      checkNote: `amount ${check.amount.status}, account ${check.account.status}${reading ? `, ${reading.legibility}` : ", not read"}`,
    }),
    })
  } catch (e) {
    console.error("Could not reach the donations sheet", e)
    return Response.json({ ok: false, error: "server" }, { status: 502 })
  }
  const json = (await res.json().catch(() => ({ ok: false, error: "server" }))) as Record<string, unknown>
  return Response.json({ ...json, check })
}
