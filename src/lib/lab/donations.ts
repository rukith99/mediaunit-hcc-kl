import { LAB_CONFIG, type ProductConfig } from "./config"
import type { SlipCheck, SlipReading } from "./slip-check"

export type DonationType = "general" | "sponsor"

/** A recorded donation as shown publicly (slip and contact details stay private). */
export interface Donation {
  type: DonationType
  amount: number
  name: string
  unitId?: string
  item?: string
  time?: string
  depositDate?: string
  /** verified (slip matched), review (waiting for the team) or approved (team confirmed) */
  status?: "verified" | "review" | "approved"
}

/** Only checked gifts count publicly; "review" ones wait for the team. */
export const isPublic = (d: Donation) => d.status !== "review"

/** Deposit slip attached when recording a donation. */
export interface Slip {
  name: string
  type: string
  /** base64 (no data: prefix) */
  data: string
  size: number
}

/** What the donor submits in step 2. */
export interface DonationRecord extends Donation {
  contact?: string
  slip: Slip
  /** what was read from the slip in the browser step (re-checked on the server) */
  reading?: SlipReading | null
  token?: string
  check?: SlipCheck
}

export interface AddResult {
  donations: Donation[]
  /** how the slip check came out: verified gifts show at once, others wait for the team */
  status: "verified" | "review"
  check?: SlipCheck
}

export type UnitStatus = "open" | "partial" | "funded" | "sponsored"

export interface Product extends ProductConfig {
  idx: number
  units: Unit[]
}

export interface Unit {
  id: string
  n: number
  product: Product
  price: number
}

export interface UnitState {
  status: UnitStatus
  funded: number
  sponsor: Donation | null
}

export interface LabState {
  units: Map<string, UnitState>
  /** money given beyond the full goal */
  extra: number
  total: number
  /** units in the order general gifts fill them (cheapest first) */
  order: Unit[]
}

/* ---------- catalogue ---------- */

export const PRODUCTS: Product[] = LAB_CONFIG.products.map((p, idx) => {
  const product: Product = { ...p, idx, units: [] }
  for (let n = 1; n <= p.qty; n++) product.units.push({ id: `${p.id}-${n}`, n, product, price: p.unitPrice })
  return product
})
export const UNITS: Unit[] = PRODUCTS.flatMap((p) => p.units)
export const GOAL = UNITS.reduce((s, u) => s + u.price, 0)
export const findUnit = (id?: string) => UNITS.find((u) => u.id === id)

/* ---------- formatting ---------- */

const nf = new Intl.NumberFormat("en-US")
export const money = (n: number) => `${LAB_CONFIG.currency} ${nf.format(Math.round(n))}`
export const unitLabel = (u: Unit) => (u.product.qty > 1 ? `${u.product.name} (${u.n} of ${u.product.qty})` : u.product.name)
export const listNames = (a: string[]) => (a.length < 2 ? a[0] ?? "" : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`)
export const isDone = (s?: UnitState) => s?.status === "sponsored" || s?.status === "funded"
export const ANON = "Anonymous supporter"

/* ---------- state ---------- */

/**
 * Work out every unit's state from the donation list.
 * Sponsorships lock a unit at full price (first sponsor wins).
 * General gifts form one pool that fills the remaining units, cheapest first.
 */
export function derive(list: Donation[]): LabState {
  const units = new Map<string, UnitState>(UNITS.map((u) => [u.id, { status: "open", funded: 0, sponsor: null }]))
  let pool = 0
  for (const d of list) {
    const amount = Number(d.amount) || 0
    const unit = d.type === "sponsor" ? findUnit(d.unitId) : undefined
    if (unit && !units.get(unit.id)!.sponsor) {
      units.set(unit.id, { status: "sponsored", funded: unit.price, sponsor: d })
      pool += Math.max(0, amount - unit.price)
    } else pool += amount
  }
  const order = UNITS.filter((u) => units.get(u.id)!.status !== "sponsored").sort(
    (a, b) => a.price - b.price || a.product.idx - b.product.idx || a.n - b.n,
  )
  for (const u of order) {
    const take = Math.min(u.price, pool)
    pool -= take
    units.set(u.id, { status: take >= u.price ? "funded" : take > 0 ? "partial" : "open", funded: take, sponsor: null })
  }
  return { units, extra: pool, total: list.reduce((s, d) => s + (Number(d.amount) || 0), 0), order }
}

export const nextUnit = (state: LabState) => state.order.find((u) => !isDone(state.units.get(u.id)))

/** What a general gift of `amount` would do, as a short sentence (plain text parts for safe rendering). */
export function impactOf(state: LabState, donations: Donation[], amount: number): { lead: string; strong?: string; tail?: string } {
  if (!amount || amount < LAB_CONFIG.minAmount) return { lead: `Enter any amount from ${money(LAB_CONFIG.minAmount)}.` }
  const sim = derive([...donations, { type: "general", amount, name: "" }])
  const newly = UNITS.filter((u) => !isDone(state.units.get(u.id)) && isDone(sim.units.get(u.id)))
  if (newly.length) return { lead: "Your gift completes the ", strong: listNames([...new Set(newly.map((u) => u.product.name))]), tail: "." }
  const nx = nextUnit(state)
  if (!nx) return { lead: "Every item is funded. Your gift goes beyond our goal, thank you." }
  return { lead: "Your gift covers ", strong: `${Math.max(1, Math.round((amount / nx.price) * 100))}%`, tail: ` of the ${nx.product.name}.` }
}

/* ---------- storage: Google Sheet (Apps Script) or this browser (preview) ---------- */

const LS_KEY = "crusaders-media-lab-donations-v1"
export const isRemote = () => /^https:\/\//.test(LAB_CONFIG.backendUrl)

export class DonationError extends Error {
  constructor(public code: string) {
    super(code)
  }
}

function readLocal(): Donation[] {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || "[]") as Donation[]
  } catch {
    return []
  }
}

export async function listDonations(): Promise<Donation[]> {
  if (isRemote()) {
    const url = LAB_CONFIG.backendUrl + (LAB_CONFIG.backendUrl.includes("?") ? "&" : "?") + "action=list&t=" + Date.now()
    const res = await fetch(url)
    const json = (await res.json()) as { ok: boolean; donations?: Donation[]; error?: string }
    if (!json.ok) throw new DonationError(json.error || "load")
    return json.donations ?? []
  }
  return readLocal()
}

export async function addDonation(record: DonationRecord): Promise<AddResult> {
  if (isRemote()) {
    // goes through our server, which checks the slip before saving it
    const res = await fetch("/api/donate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(record),
    })
    const json = (await res.json().catch(() => ({ ok: false }))) as { ok: boolean; donations?: Donation[]; error?: string; check?: SlipCheck; status?: string }
    if (!json.ok) throw new DonationError(json.error || "save")
    // the sheet has the final say (it only accepts "verified" from our own server)
    return { donations: json.donations ?? [], status: json.status === "verified" ? "verified" : "review", check: json.check }
  }
  // preview mode: keep the public fields in this browser (the slip itself is not stored)
  const list = readLocal()
  // a sponsorship waiting for review still holds the item
  if (record.type === "sponsor" && list.some((x) => x.type === "sponsor" && x.unitId === record.unitId)) throw new DonationError("taken")
  const status = record.check?.verdict === "verified" ? "verified" : "review"
  const { type, amount, name, unitId, item, depositDate } = record
  list.push({ type, amount, name, unitId, item, depositDate, status, time: new Date().toISOString() })
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(list))
    window.dispatchEvent(new StorageEvent("storage", { key: LS_KEY }))
  } catch {
    /* storage unavailable: keep going in memory */
  }
  return { donations: list, status, check: record.check }
}

/** Turn a chosen file into a slip: photos are resized to a sharp ~1600px JPEG, PDFs are kept as they are. */
export async function prepareSlip(file: File): Promise<Slip> {
  const maxBytes = LAB_CONFIG.slip.maxMB * 1024 * 1024
  const toBase64 = (blob: Blob) =>
    new Promise<string>((res, rej) => {
      const r = new FileReader()
      r.onload = () => res(String(r.result).split(",")[1] ?? "")
      r.onerror = () => rej(new DonationError("read"))
      r.readAsDataURL(blob)
    })
  if (file.type === "application/pdf") {
    if (file.size > maxBytes) throw new DonationError("too-big")
    return { name: file.name, type: file.type, data: await toBase64(file), size: file.size }
  }
  if (!file.type.startsWith("image/")) throw new DonationError("type")
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new DonationError("type")
  }
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new DonationError("read"))), "image/jpeg", 0.82))
  if (blob.size > maxBytes) throw new DonationError("too-big")
  return { name: file.name.replace(/\.[^.]+$/, "") + ".jpg", type: "image/jpeg", data: await toBase64(blob), size: blob.size }
}

export function clearLocalDonations() {
  try {
    localStorage.removeItem(LS_KEY)
    window.dispatchEvent(new StorageEvent("storage", { key: LS_KEY }))
  } catch {
    /* ignore */
  }
}

export const STORAGE_KEY = LS_KEY
