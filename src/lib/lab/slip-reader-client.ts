"use client"

import type { Slip } from "./donations"
import { toReading, type SlipReading } from "./slip-check"

export interface SlipReadResult {
  /** false when slip reading isn't set up: the gift is then simply checked by the team */
  enabled: boolean
  reading: SlipReading | null
  /** server signature so the reading can be trusted again when the gift is submitted */
  token?: string
}

/** Ask the server (Claude vision) to read a slip. */
export async function readSlipOnline(slip: Slip): Promise<SlipReadResult> {
  try {
    const res = await fetch("/api/verify-slip", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slip, amount: 0 }),
    })
    if (!res.ok) return { enabled: res.status !== 404, reading: null }
    const json = (await res.json()) as { enabled?: boolean; reading?: unknown; token?: string }
    return { enabled: !!json.enabled, reading: json.reading ? toReading(json.reading) : null, token: json.token }
  } catch {
    return { enabled: false, reading: null }
  }
}
