import { connection } from "next/server"
import { listPublicDonations, supabaseEnabled } from "@/lib/lab/donations-server"

/** Public list of confirmed gifts (no contact details or slips), read fresh on every request. */
export async function GET() {
  await connection()
  if (!supabaseEnabled()) return Response.json({ ok: false, error: "backend" }, { status: 500 })
  try {
    return Response.json({ ok: true, donations: await listPublicDonations() }, { headers: { "Cache-Control": "no-store" } })
  } catch (e) {
    console.error("Could not load donations", e)
    return Response.json({ ok: false, error: "load" }, { status: 502 })
  }
}
