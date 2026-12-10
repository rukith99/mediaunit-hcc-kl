"use client"

import { CheckIcon, ChevronUpIcon, LayoutGridIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { isDone, PRODUCTS, type LabState } from "@/lib/lab/donations"
import { cn } from "@/lib/utils"

/** Bottom-right dropdown listing the lab items; the menu opens upwards. */
export function ProductNav({ state, nextProductId, selectedId, onSelect, onOverview }: {
  state: LabState
  nextProductId?: string
  selectedId: string | null
  onSelect: (id: string) => void
  onOverview: () => void
}) {
  const current = PRODUCTS.find((p) => p.id === selectedId)
  return (
    <div className="absolute bottom-4 right-4 z-20 hidden animate-rise [animation-delay:.85s] md:block lg:bottom-8 lg:right-9">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            className="group h-12 min-w-[220px] justify-between gap-3 rounded-full border-0 bg-white pl-5 pr-4 text-[13px] font-bold shadow-soft transition-all duration-300 ease-soft hover:-translate-y-0.5 hover:bg-white data-[state=open]:bg-white"
          >
            <span className="flex items-center gap-2.5">
              <LayoutGridIcon className="size-4 text-primary" />
              {current ? current.short : "Lab items"}
            </span>
            <ChevronUpIcon className="size-4 text-muted-foreground transition-transform duration-300 ease-soft group-data-[state=open]:rotate-180" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side="top"
          align="end"
          sideOffset={10}
          className="w-[300px] rounded-2xl border-0 p-2 shadow-[0_18px_50px_-18px_rgba(20,17,20,.35)]"
        >
          <DropdownMenuLabel className="px-3 pb-1 pt-2 text-xs font-bold text-muted-foreground">Media lab items</DropdownMenuLabel>
          <DropdownMenuItem onSelect={onOverview} className={cn("rounded-xl px-3 py-2.5 text-[13px] font-semibold", !selectedId && "bg-accent text-primary")}>
            Whole lab
          </DropdownMenuItem>
          <DropdownMenuSeparator className="mx-2" />
          {PRODUCTS.map((p) => {
            const done = p.units.filter((u) => isDone(state.units.get(u.id))).length
            const all = done === p.qty
            const next = p.id === nextProductId
            return (
              <DropdownMenuItem
                key={p.id}
                onSelect={() => onSelect(p.id)}
                className={cn("flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold", selectedId === p.id && "bg-accent text-primary")}
              >
                <span className="flex items-center gap-2.5">
                  <span className={cn("size-2 rounded-full bg-border", next && "bg-primary", all && "bg-gold")} />
                  {p.short}
                </span>
                <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  {all ? <CheckIcon className="size-3.5 text-primary" /> : `${done}/${p.qty}`}
                </span>
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
