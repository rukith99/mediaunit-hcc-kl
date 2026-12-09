/**
 * Preview stand-in for the slip reader: inside a claude.ai artifact there is no server,
 * so the slip is read by Claude through the artifact's `sample` capability instead.
 * Same prompt, same JSON shape, same matching code as the real site.
 */
import type { Slip } from "@/lib/lab/donations"
import { SLIP_PROMPT, SLIP_SCHEMA, toReading, type SlipReading } from "@/lib/lab/slip-check"

export interface SlipReadResult {
  enabled: boolean
  reading: SlipReading | null
  token?: string
}

type Sample = {
  json: (input: string, opts?: { images?: Blob[]; modelTier?: string }) => Promise<unknown>
  limits?: () => Promise<{ images?: boolean }>
}
type ClaudeHost = { use: (name: string) => Promise<unknown> }

function toBlob(slip: Slip) {
  const bin = atob(slip.data)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: slip.type })
}

export async function readSlipOnline(slip: Slip): Promise<SlipReadResult> {
  const host = (window as unknown as { claude?: ClaudeHost }).claude
  if (!host?.use) return { enabled: false, reading: null }
  const sample = (await host.use("sample").catch(() => null)) as Sample | null
  if (!sample) return { enabled: false, reading: null }
  if (!slip.type.startsWith("image/")) return { enabled: true, reading: null } // the preview reads photos only
  try {
    const limits = await sample.limits?.()
    if (limits && !limits.images) return { enabled: true, reading: null }
    const prompt = `${SLIP_PROMPT}\n\nReply with only a JSON object that matches this JSON schema:\n${JSON.stringify(SLIP_SCHEMA)}`
    const value = await sample.json(prompt, { images: [toBlob(slip)], modelTier: "default" })
    return { enabled: true, reading: toReading(value) }
  } catch (e) {
    console.warn("Slip reading unavailable", e)
    return { enabled: true, reading: null }
  }
}
