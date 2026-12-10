"use client"

import { isDone, PRODUCTS, type LabState } from "@/lib/lab/donations"
import type { LabScene } from "@/lib/lab/scene/lab-scene"
import { cn } from "@/lib/utils"

/** White dots over each product; the 3D scene moves them every frame. */
export function Hotspots({ scene, state, nextProductId, onSelect, visible }: {
  scene: LabScene | null
  state: LabState
  nextProductId?: string
  onSelect: (id: string) => void
  visible: boolean
}) {
  return (
    <div className={cn("pointer-events-none absolute inset-0 z-10 transition-opacity duration-1000 ease-soft", visible ? "opacity-100" : "opacity-0")}>
      {PRODUCTS.map((p) => {
        const open = p.units.filter((u) => !isDone(state.units.get(u.id))).length
        const status = open === 0 ? "done" : p.id === nextProductId ? "next" : "open"
        return (
          <button
            key={p.id}
            ref={(el) => scene?.registerHotspot(p.id, el)}
            type="button"
            aria-label={p.name}
            data-state={status}
            onClick={() => onSelect(p.id)}
            className="hs pointer-events-auto absolute left-0 top-0 size-0 cursor-pointer"
            style={{ display: "none" }}
          >
            <span
              className={cn(
                "hs-dot absolute -left-2 -top-2 size-4 rounded-full bg-white",
                status === "next" && "border-2 border-gold bg-primary",
                status === "done" && "border-2 border-white bg-gold shadow-[0_1px_6px_rgba(0,0,0,.22)]",
              )}
            />
            <span className={cn("hs-label absolute left-4 -top-[15px] whitespace-nowrap rounded-full bg-white px-3 py-1.5 text-xs font-semibold shadow-soft", status === "next" && "text-primary !opacity-100 !transform-none")}>
              {open === 0 ? p.short : `${p.short} · ${open} open`}
            </span>
          </button>
        )
      })}
    </div>
  )
}
