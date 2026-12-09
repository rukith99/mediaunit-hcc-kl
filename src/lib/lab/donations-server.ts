import "server-only"
import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import type { Donation, DonationType, Slip } from "./donations"

/**
 * Donations store on Supabase, used only on the server.
 * Donors don't sign in: the server writes with the project's secret key after checking the slip.
 * Table and bucket are set up by supabase/schema.sql.
 */

const BUCKET = "slips"
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" }

export const supabaseEnabled = () => !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SECRET_KEY)

let client: SupabaseClient | null = null
function db() {
  client ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return client
}

interface Row {
  created_at: string
  name: string
  amount: number
  type: DonationType
  unit_id: string | null
  item: string | null
  deposit_date: string
  status: "verified" | "review" | "approved"
}

/** Public view: only confirmed gifts, no contact details, no slips. */
export async function listPublicDonations(): Promise<Donation[]> {
  const { data, error } = await db()
    .from("donations")
    .select("created_at, name, amount, type, unit_id, item, deposit_date, status")
    .eq("hidden", false)
    .in("status", ["verified", "approved"])
    .order("created_at", { ascending: true })
  if (error) throw error
  return (data as Row[]).map((r) => ({
    time: r.created_at,
    name: r.name,
    amount: Number(r.amount) || 0,
    type: r.type,
    unitId: r.unit_id ?? "",
    item: r.item ?? "",
    depositDate: r.deposit_date,
    status: r.status,
  }))
}

export async function sponsorTaken(unitId: string) {
  const { count, error } = await db()
    .from("donations")
    .select("id", { count: "exact", head: true })
    .eq("type", "sponsor")
    .eq("unit_id", unitId)
    .eq("hidden", false)
  if (error) throw error
  return (count ?? 0) > 0
}

export interface NewDonation {
  type: DonationType
  amount: number
  name: string
  unitId: string | null
  item: string | null
  depositDate: string
  contact: string | null
  status: "verified" | "review"
  slipAmount: number | null
  slipAccount: string | null
  checkNote: string
}

export class TakenError extends Error {}

/** Upload the slip to the private bucket, then add the row. The slip is removed again if the row can't be saved. */
export async function saveDonation(d: NewDonation, slip: Slip) {
  const bytes = Buffer.from(slip.data, "base64")
  const safeName = d.name.replace(/[^\p{L}\p{N} _-]/gu, "").trim().slice(0, 40).replace(/\s+/g, "-") || "donor"
  const path = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}-${safeName}-Rs${d.amount}.${EXT[slip.type] ?? "bin"}`

  const up = await db().storage.from(BUCKET).upload(path, bytes, { contentType: slip.type, upsert: false })
  if (up.error) throw up.error

  const { error } = await db().from("donations").insert({
    type: d.type,
    amount: d.amount,
    name: d.name,
    unit_id: d.unitId,
    item: d.item,
    deposit_date: d.depositDate,
    contact: d.contact,
    slip_path: path,
    status: d.status,
    slip_amount: d.slipAmount,
    slip_account: d.slipAccount,
    check_note: d.checkNote,
  })
  if (error) {
    await db().storage.from(BUCKET).remove([path])
    // unique index: someone else sponsored this unit first
    if (error.code === "23505") throw new TakenError()
    throw error
  }
}
