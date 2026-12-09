import { LAB_CONFIG } from "@/lib/lab/config"
import { checkSlip } from "@/lib/lab/slip-check"
import { parseSlip, rateLimited, readSlip, signReading, slipReaderEnabled } from "@/lib/lab/slip-server"

export const maxDuration = 60

/**
 * Step 2 of the donate flow: read the slip as soon as it's chosen, so the donor
 * sees straight away whether the amount and account match.
 * Body: { slip: Slip, amount: number } → { enabled, reading, check, token }
 */
export async function POST(req: Request) {
  if (!slipReaderEnabled()) return Response.json({ enabled: false })
  if (rateLimited(req)) return Response.json({ error: "rate" }, { status: 429 })
  const body = (await req.json().catch(() => null)) as { slip?: unknown; amount?: unknown } | null
  const slip = parseSlip(body?.slip)
  if (!slip) return Response.json({ error: "slip" }, { status: 400 })
  const reading = await readSlip(slip)
  const amount = Math.round(Number(body?.amount) || 0)
  return Response.json({
    enabled: true,
    reading,
    check: checkSlip(reading, amount, LAB_CONFIG.bank.accountNumber),
    token: signReading(slip, reading),
  })
}
