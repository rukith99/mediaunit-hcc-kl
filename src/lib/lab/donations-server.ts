import "server-only"
import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { LAB_CONFIG } from "./config"
import type { Donation, DonationStatus, DonationType, Slip } from "./donations"

/**
 * Donations store on Supabase, used only on the server.
 * Donors don't sign in: the server writes with the project's secret key.
 * Every gift is saved as "pending"; the team approves or rejects it in the Supabase table.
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
  status: DonationStatus
}

/** Public view: only approved gifts, no contact details, no slips. */
export async function listPublicDonations(): Promise<Donation[]> {
  const { data, error } = await db()
    .from("donations")
    .select("created_at, name, amount, type, unit_id, item, deposit_date, status")
    .eq("status", "approved")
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
    .neq("status", "rejected")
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
  })
  if (error) {
    await db().storage.from(BUCKET).remove([path])
    // unique index: someone else sponsored this unit first
    if (error.code === "23505") throw new TakenError()
    throw error
  }
}

/* ---------- request helpers ---------- */

const MAX_B64 = Math.ceil(LAB_CONFIG.slip.maxMB * 1024 * 1024 * 1.4)

export function parseSlip(v: unknown): Slip | null {
  if (!v || typeof v !== "object") return null
  const s = v as Record<string, unknown>
  if (typeof s.data !== "string" || typeof s.type !== "string" || !s.data || s.data.length > MAX_B64) return null
  if (!(s.type in EXT)) return null
  return { data: s.data, type: s.type, name: String(s.name || "slip").slice(0, 80), size: Number(s.size) || 0 }
}

/** Very small per-instance rate limit, so the form can't be used to flood storage. */
const hits = new Map<string, number[]>()
export function rateLimited(req: Request, limit = 20, windowMs = 10 * 60_000) {
  // Cloudflare sets cf-connecting-ip; other hosts use x-forwarded-for
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "local").split(",")[0].trim()
  const now = Date.now()
  const list = (hits.get(ip) || []).filter((t) => now - t < windowMs)
  list.push(now)
  hits.set(ip, list)
  return list.length > limit
}
