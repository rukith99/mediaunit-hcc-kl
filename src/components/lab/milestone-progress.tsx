"use client"

import { useEffect, useRef, useState } from "react"
import { CheckIcon } from "lucide-react"
import { GOAL, money } from "@/lib/lab/donations"
import { cn } from "@/lib/utils"

const MILESTONES = [25, 50, 75, 100]

/** Counts smoothly from the last value to the new one. */
function useCountUp(target: number, ms = 1400) {
  const [value, setValue] = useState(target)
  const from = useRef(target)
  useEffect(() => {
    const start = performance.now(), a = from.current
    let raf = 0
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / ms), e = 1 - Math.pow(1 - p, 4)
      const v = a + (target - a) * e
      setValue(v)
      from.current = v
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return value
}

/**
 * The single fundraising progress indicator: amount raised, a thick animated bar with
 * 25 / 50 / 75 / 100% milestones that light up when passed, and items funded.
 */
export function MilestoneProgress({ total, itemsDone, itemsTotal }: { total: number; itemsDone: number; itemsTotal: number }) {
  const shown = useCountUp(total)
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    const t = requestAnimationFrame(() => setMounted(true))
    return () => cancelAnimationFrame(t)
  }, [])
  const pct = Math.min(100, (total / GOAL) * 100)
  const barPct = mounted ? Math.max(pct, total > 0 ? 1.5 : 0) : 0

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <b className="figures block text-[28px] font-semibold leading-none">{money(shown)}</b>
          <span className="mt-1 block text-xs text-muted-foreground">raised of {money(GOAL)}</span>
        </div>
        <span className="figures rounded-full bg-accent px-2.5 py-1 text-[13px] font-semibold text-primary">{Math.floor((shown / GOAL) * 100)}%</span>
      </div>

      <div className="relative pt-1.5 pb-5" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(pct)} aria-label="Funds raised">
        <div className="relative h-2.5 overflow-hidden rounded-full bg-secondary">
          <div className="milestone-fill absolute inset-y-0 left-0 rounded-full transition-[width] duration-[1600ms] ease-soft" style={{ width: `${barPct}%` }} />
        </div>
        {MILESTONES.map((m) => {
          const hit = pct >= m
          return (
            <div key={m} className="absolute top-0 -translate-x-1/2" style={{ left: m === 100 ? "calc(100% - 11px)" : `${m}%` }}>
              <span
                className={cn(
                  "grid size-[22px] place-items-center rounded-full border-2 border-white text-white shadow-[0_1px_4px_rgba(20,17,20,.15)] transition-all duration-500 ease-soft",
                  hit ? "milestone-hit scale-100 bg-primary" : "scale-[.72] bg-border",
                )}
                aria-hidden
              >
                {hit && <CheckIcon className="size-3" strokeWidth={3} />}
              </span>
              <span className={cn("figures absolute left-1/2 top-[25px] -translate-x-1/2 whitespace-nowrap text-[10.5px] font-medium", hit ? "text-primary" : "text-muted-foreground")}>
                {m === 100 ? "Goal" : `${m}%`}
              </span>
            </div>
          )
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        <b className="figures font-semibold text-foreground">{itemsDone} of {itemsTotal}</b> items funded
      </p>
    </div>
  )
}
