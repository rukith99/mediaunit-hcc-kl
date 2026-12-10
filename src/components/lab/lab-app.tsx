"use client"

import dynamic from "next/dynamic"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { findUnit, isDone, nextUnit, unitLabel, type Donation, type DonationRecord, type LabState, type Unit, type UnitStatus } from "@/lib/lab/donations"
import { LAB_CONFIG } from "@/lib/lab/config"
import type { LabScene } from "@/lib/lab/scene/lab-scene"
import { useDonations } from "@/lib/lab/use-donations"
import { DonateCard, parseAmount } from "./donate-card"
import { DonateDialog, type Pending } from "./donate-dialog"
import { Hotspots } from "./hotspots"
import { IntroScreen } from "./intro-screen"
import { ItemPanel } from "./item-panel"
import { ProductNav } from "./product-nav"
import { SiteHeader } from "./site-header"
import { ThankYouDialog } from "./thank-you-dialog"

const LabCanvas = dynamic(() => import("./lab-canvas"), { ssr: false })
const ENTERED_KEY = "crusaders-media-lab-entered"

const statusRecord = (state: LabState) => {
  const out: Record<string, UnitStatus> = {}
  state.units.forEach((s, id) => (out[id] = s.status))
  return out
}

export function LabApp() {
  const { state, loaded, add } = useDonations()
  const [scene, setScene] = useState<LabScene | null>(null)
  const [introOpen, setIntroOpen] = useState(true)
  const [selected, setSelected] = useState<string | null>(null)
  const [amount, setAmount] = useState("")
  const [invalid, setInvalid] = useState(false)
  const [pending, setPending] = useState<Pending | null>(null)
  const [thanks, setThanks] = useState<Donation | null>(null)
  const amountRef = useRef<HTMLInputElement>(null)
  const appliedOnce = useRef(false)

  const next = nextUnit(state)
  const allDone = useMemo(() => [...state.units.values()].every((s) => isDone(s)), [state])

  /* keep the 3D scene in step with the donation list */
  useEffect(() => {
    if (!scene || !loaded) return
    scene.setUnitStates(statusRecord(state), next?.id ?? null, appliedOnce.current)
    appliedOnce.current = true
  }, [scene, loaded, state, next])

  /* hold reveals while the thank-you message is open, so donors see their item arrive */
  useEffect(() => {
    scene?.setPaused(!!thanks)
  }, [scene, thanks])

  /* skip the intro when coming back from the supporters page */
  useEffect(() => {
    if (!scene) return
    let entered = false
    try { entered = sessionStorage.getItem(ENTERED_KEY) === "1" } catch { /* storage unavailable */ }
    const skip = entered || new URLSearchParams(window.location.search).has("skipintro") || window.location.hash === "#lab"
    if (skip) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIntroOpen(false)
      scene.enter(true)
    }
  }, [scene])

  const enter = useCallback(() => {
    setIntroOpen(false)
    try { sessionStorage.setItem(ENTERED_KEY, "1") } catch { /* ignore */ }
    scene?.enter()
  }, [scene])

  const select = useCallback((id: string | null) => {
    setSelected(id)
    scene?.focus(id)
  }, [scene])

  const openGive = useCallback(() => {
    const a = parseAmount(amount)
    if (a < LAB_CONFIG.minAmount) {
      setInvalid(true)
      setTimeout(() => setInvalid(false), 450)
      amountRef.current?.focus()
      return
    }
    setPending({ type: "general", amount: a, step: "deposit" })
  }, [amount])

  const openSponsor = useCallback((u: Unit) => {
    if (isDone(state.units.get(u.id))) {
      toast("This item has already been funded.")
      return
    }
    setPending({ type: "sponsor", unitId: u.id, step: "deposit" })
  }, [state])

  const submit = useCallback(async (d: DonationRecord) => {
    scene?.setPaused(true) // new items arrive after the thank-you message closes
    let status: "pending" | "approved" = "pending"
    try {
      status = (await add(d)).status
    } catch (e) {
      scene?.setPaused(false)
      throw e
    }
    setPending(null)
    setAmount("")
    setSelected(null)
    setThanks({ type: d.type, amount: d.amount, name: d.name, unitId: d.unitId, item: d.item, status })
  }, [add, scene])

  return (
    <main className="relative min-h-dvh bg-white lg:h-dvh lg:overflow-hidden">
      {/* phones and tablets: the 3D lab is a block at the top and the content follows below it;
          desktop: the lab fills the screen and the content floats over it */}
      <section className="relative h-[55svh] min-h-90 overflow-hidden lg:fixed lg:inset-0 lg:h-auto">
        <LabCanvas
        onReady={setScene}
        onRevealStart={(id) => { const u = findUnit(id); if (u) toast(`${unitLabel(u)} added to the lab`) }}
        onQueueDone={() => { if (allDone) toast("Every item is funded. Thank you!") }}
        onFocusChange={() => {}}
      />
        <Hotspots scene={scene} state={state} nextProductId={next?.product.id} onSelect={select} visible={!introOpen} />
        {!introOpen && (
          <ProductNav state={state} nextProductId={next?.product.id} selectedId={selected} onSelect={select} onOverview={() => select(null)} />
        )}
      </section>

      {!introOpen && (
        <>
          <SiteHeader />

          <DonateCard
            ref={amountRef}
            state={state}
            allDone={allDone}
            amount={amount}
            onAmount={setAmount}
            onContinue={openGive}
            onRecordExisting={() => setPending({ type: "general", step: "record" })}
            invalid={invalid}
          />
        </>
      )}

      <ItemPanel productId={selected} state={state} onClose={() => select(null)} onSponsor={openSponsor} />
      <DonateDialog pending={pending} state={state} onClose={() => setPending(null)} onRecorded={submit} />
      <ThankYouDialog donation={thanks} onClose={() => setThanks(null)} />
      <IntroScreen open={introOpen} onEnter={enter} />
    </main>
  )
}
