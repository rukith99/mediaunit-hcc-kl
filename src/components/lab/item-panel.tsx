"use client"

import { LockIcon, XIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { money, PRODUCTS, type LabState, type Unit } from "@/lib/lab/donations"
import { cn } from "@/lib/utils"

/** Details for one product: price, each unit's status, and a Sponsor button for open units. */
export function ItemPanel({ productId, state, onClose, onSponsor }: {
  productId: string | null
  state: LabState
  onClose: () => void
  onSponsor: (unit: Unit) => void
}) {
  const p = PRODUCTS.find((x) => x.id === productId)
  return (
    <Card
      aria-live="polite"
      className={cn(
        "fixed bottom-2 left-2 right-2 z-40 gap-0 rounded-2xl border-0 py-0 shadow-soft transition-transform duration-[900ms] ease-soft md:bottom-auto md:left-auto md:right-9 md:top-[120px] md:w-[330px]",
        p ? "translate-x-0 translate-y-0" : "translate-y-[calc(100%+40px)] md:translate-x-[calc(100%+60px)] md:translate-y-0",
      )}
    >
      {p && (
        <CardContent className="relative flex flex-col gap-3 p-6">
          <Button variant="outline" size="icon-sm" onClick={onClose} className="absolute right-4 top-4 rounded-full text-muted-foreground" aria-label="Close">
            <XIcon />
          </Button>
          <span className="text-[13px] font-bold text-primary">
            {String(p.idx + 1).padStart(2, "0")} / {String(PRODUCTS.length).padStart(2, "0")}
          </span>
          <h2 className="headline pr-9 text-[28px]">{p.name}</h2>
          <p className="text-[13.5px] leading-relaxed text-muted-foreground">{p.blurb}</p>
          <div className="flex flex-wrap items-baseline gap-2">
            <b className="text-[22px] font-bold tracking-[-0.035em]">{money(p.unitPrice)}</b>
            <span className="text-xs text-muted-foreground">{p.qty > 1 ? `each · ${p.qty} needed` : "1 needed"} · incl. VAT</span>
          </div>
          <ul className="border-t">
            {p.units.map((u) => {
              const s = state.units.get(u.id)
              const label = p.qty > 1 ? `Unit ${u.n}` : "This item"
              return (
                <li key={u.id} className="flex items-center justify-between gap-3 border-b py-3 text-sm">
                  <span className="flex shrink-0 flex-col font-semibold">
                    {label}
                    {s?.status === "partial" && <span className="text-[11px] font-normal text-muted-foreground">{money(s.funded)} already raised</span>}
                  </span>
                  {s?.status === "sponsored" ? (
                    <span className="flex items-start justify-end gap-1.5 text-right text-xs text-muted-foreground">
                      <LockIcon className="mt-0.5 size-3 shrink-0 text-primary" />
                      <span>Sponsored by <b className="font-bold text-foreground">{s.sponsor?.name}</b></span>
                    </span>
                  ) : s?.status === "funded" ? (
                    <Badge variant="secondary" className="gap-1 rounded-full font-semibold text-muted-foreground">
                      <LockIcon className="size-3 text-primary" /> Funded by supporters
                    </Badge>
                  ) : (
                    <Button size="sm" onClick={() => onSponsor(u)} className="rounded-full px-4 font-bold transition-all duration-300 ease-soft hover:-translate-y-0.5 hover:bg-purple-dark">
                      Sponsor
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Sponsoring pays for one whole item. It&apos;s then reserved in your name and shown on the supporters page.
          </p>
        </CardContent>
      )}
    </Card>
  )
}
