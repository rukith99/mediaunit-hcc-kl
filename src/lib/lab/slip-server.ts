import "server-only"
import { createHash, createHmac, timingSafeEqual } from "node:crypto"
import Anthropic from "@anthropic-ai/sdk"
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema"
import { LAB_CONFIG } from "./config"
import type { Slip } from "./donations"
import { SLIP_PROMPT, SLIP_SCHEMA, toReading, type SlipReading } from "./slip-check"

/** Model used to read slips. Sonnet reads handwriting well; Haiku is cheaper. */
const MODEL = process.env.SLIP_MODEL || "claude-sonnet-5-5"
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const

export const slipReaderEnabled = () => !!process.env.ANTHROPIC_API_KEY

/** Ask Claude to read the slip. Returns null if it can't be read (or no API key is set). */
export async function readSlip(slip: Slip): Promise<SlipReading | null> {
  if (!slipReaderEnabled()) return null
  const client = new Anthropic()
  const doc =
    slip.type === "application/pdf"
      ? ({ type: "document", source: { type: "base64", media_type: "application/pdf", data: slip.data } } as const)
      : IMAGE_TYPES.includes(slip.type as (typeof IMAGE_TYPES)[number])
        ? ({ type: "image", source: { type: "base64", media_type: slip.type as (typeof IMAGE_TYPES)[number], data: slip.data } } as const)
        : null
  if (!doc) return null
  try {
    const res = await client.messages.parse({
      model: MODEL,
      max_tokens: 1024,
      messages: [{ role: "user", content: [doc, { type: "text", text: SLIP_PROMPT }] }],
      output_config: { format: jsonSchemaOutputFormat(SLIP_SCHEMA) },
    })
    return toReading(res.parsed_output)
  } catch (e) {
    console.error("Slip reading failed", e)
    return null
  }
}

/* ---------- signed readings: read once in step 2, trust it again on submit ---------- */

const secret = () => process.env.DONATIONS_SECRET || ""
const slipHash = (slip: Slip) => createHash("sha256").update(slip.data).digest("hex")

export function signReading(slip: Slip, reading: SlipReading | null) {
  if (!secret()) return undefined
  return createHmac("sha256", secret()).update(slipHash(slip) + "|" + JSON.stringify(reading)).digest("base64url")
}

export function verifySignedReading(slip: Slip, reading: unknown, token: unknown): SlipReading | null | undefined {
  if (!secret() || typeof token !== "string") return undefined
  const r = reading === null ? null : toReading(reading)
  const expected = createHmac("sha256", secret()).update(slipHash(slip) + "|" + JSON.stringify(r)).digest()
  const given = Buffer.from(token, "base64url")
  return given.length === expected.length && timingSafeEqual(given, expected) ? r : undefined
}

/* ---------- request helpers ---------- */

const MAX_B64 = Math.ceil(LAB_CONFIG.slip.maxMB * 1024 * 1024 * 1.4)

export function parseSlip(v: unknown): Slip | null {
  if (!v || typeof v !== "object") return null
  const s = v as Record<string, unknown>
  if (typeof s.data !== "string" || typeof s.type !== "string" || !s.data || s.data.length > MAX_B64) return null
  if (s.type !== "application/pdf" && !IMAGE_TYPES.includes(s.type as (typeof IMAGE_TYPES)[number])) return null
  return { data: s.data, type: s.type, name: String(s.name || "slip").slice(0, 80), size: Number(s.size) || 0 }
}

/** Very small per-instance rate limit so the slip reader can't be used as a free OCR service. */
const hits = new Map<string, number[]>()
export function rateLimited(req: Request, limit = 12, windowMs = 10 * 60_000) {
  const ip = (req.headers.get("x-forwarded-for") || "local").split(",")[0].trim()
  const now = Date.now()
  const list = (hits.get(ip) || []).filter((t) => now - t < windowMs)
  list.push(now)
  hits.set(ip, list)
  return list.length > limit
}
