"use client"

import { useEffect, useRef, useState } from "react"
import { CheckIcon, XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { LAB_CONFIG } from "@/lib/lab/config"
import { ANON, DonationError, findUnit, isDone, money, prepareSlip, unitLabel, type DonationRecord, type LabState, type Slip } from "@/lib/lab/donations"
import { checkSlip, type FieldStatus, type SlipCheck } from "@/lib/lab/slip-check"
import { readSlipOnline, type SlipReadResult } from "@/lib/lab/slip-reader-client"
import { cn } from "@/lib/utils"

export type FlowStep = "deposit" | "record"
export type Pending =
  | { type: "general"; amount?: number; step: FlowStep }
  | { type: "sponsor"; unitId: string; step: FlowStep }

const nf = new Intl.NumberFormat("en-US")
const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}
const field = "h-12 rounded-xl border-border text-base shadow-none focus-visible:border-primary focus-visible:ring-0"

/**
 * Two calm steps:
 * 1. Deposit: where to send the money and the reference to use.
 * 2. Record: amount, name, date and the slip.
 */
export function DonateDialog({ pending, state, onClose, onRecorded }: {
  pending: Pending | null
  state: LabState
  onClose: () => void
  onRecorded: (r: DonationRecord) => Promise<void>
}) {
  return (
    <Dialog open={!!pending} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-16px)] max-w-[420px] gap-0 overflow-y-auto rounded-3xl border border-border/80 p-0 shadow-[0_24px_60px_-28px_rgba(20,17,20,.25)] [scrollbar-width:none] sm:max-w-[420px]"
      >
        {pending && (
          <div className="w-full min-w-0 overflow-hidden p-7 sm:p-8">
            <Flow key={pending.type === "sponsor" ? pending.unitId : "general"} pending={pending} state={state} onRecorded={onRecorded} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Flow({ pending, state, onRecorded }: { pending: Pending; state: LabState; onRecorded: (r: DonationRecord) => Promise<void> }) {
  const [step, setStep] = useState<FlowStep>(pending.step)
  const [mode, setMode] = useState<"general" | "sponsor">(pending.type)
  const unit = pending.type === "sponsor" ? findUnit(pending.unitId) : undefined
  const sponsor = mode === "sponsor" && !!unit
  const [amountText, setAmountText] = useState(() => {
    const a = pending.type === "sponsor" ? unit?.price : pending.amount
    return a ? nf.format(a) : ""
  })
  const amount = sponsor ? unit!.price : Math.round(Number(amountText.replace(/[^\d]/g, "")) || 0)

  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <span className="text-[13px] text-muted-foreground">Step {step === "deposit" ? 1 : 2} of 2</span>
        <DialogClose className="-mr-2 grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" aria-label="Close">
          <XIcon className="size-4" />
        </DialogClose>
      </div>
      <div key={step} className="animate-rise [animation-duration:.6s]">
        {step === "deposit" ? (
          <DepositStep amount={amount} what={sponsor ? unitLabel(unit!) : undefined} onNext={() => setStep("record")} />
        ) : (
          <RecordStep
            sponsorUnitId={sponsor ? unit!.id : undefined}
            what={sponsor ? unitLabel(unit!) : undefined}
            amountText={amountText}
            onAmountText={setAmountText}
            amount={amount}
            unitTaken={!!unit && mode === "sponsor" && isDone(state.units.get(unit.id))}
            showBack={pending.step === "deposit"}
            onBack={() => setStep("deposit")}
            onAsGeneral={() => setMode("general")}
            onRecorded={onRecorded}
          />
        )}
      </div>
    </>
  )
}

/* ---------- step 1: deposit ---------- */

function BankRow({ label, value, copy, strong }: { label: string; value: string; copy?: boolean; strong?: boolean }) {
  const [copied, setCopied] = useState(false)
  const t = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(t.current), [])
  async function doCopy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.clearTimeout(t.current)
      t.current = window.setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard blocked: the value is visible to copy by hand */
    }
  }
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <div className="min-w-0">
        <dt className="text-[13px] text-muted-foreground">{label}</dt>
        <dd className={cn("mt-0.5 break-words text-[15px]", strong ? "font-semibold text-primary" : "font-medium")}>{value}</dd>
      </div>
      {copy && (
        <button type="button" onClick={doCopy} className="shrink-0 text-[13px] font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-primary hover:underline" aria-label={`Copy ${label}`}>
          {copied ? "Copied" : "Copy"}
        </button>
      )}
    </div>
  )
}

function DepositStep({ amount, what, onNext }: { amount: number; what?: string; onNext: () => void }) {
  const b = LAB_CONFIG.bank
  return (
    <>
      <DialogTitle className="display-title text-[28px]">Make your deposit</DialogTitle>
      <DialogDescription className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
        {amount ? (
          <>Deposit <span className="figures font-semibold text-foreground">{money(amount)}</span> {what ? <>for the {what}</> : "to our fundraiser account"} at any bank or by online transfer.</>
        ) : (
          "Deposit to our fundraiser account at any bank or by online transfer."
        )}
      </DialogDescription>

      <dl className="mt-6 divide-y divide-border/80 border-y border-border/80">
        <BankRow label="Bank" value={`${b.bankName}, ${b.branch}`} />
        <BankRow label="Account name" value={b.accountName} copy />
        <BankRow label="Account number" value={b.accountNumber} copy />
        <BankRow label="Reference" value={LAB_CONFIG.depositReference} copy strong />
      </dl>

      <p className="mt-4 text-[13px] leading-relaxed text-muted-foreground">Keep your slip or a screenshot of the transfer. In the next step we check it against this account.</p>

      <Button onClick={onNext} className="mt-7 h-12 w-full rounded-full text-[15px] font-semibold hover:bg-purple-dark">
        I&apos;ve made the deposit
      </Button>
    </>
  )
}

/* ---------- step 2: record ---------- */

type Reading = { state: "idle" } | { state: "reading" } | ({ state: "done" } & SlipReadResult)

const groupDigits = (v: string) => v.replace(/\s+/g, "").replace(/(.{4})(?=.)/g, "$1 ")

function CheckLine({ label, value, status, action }: { label: string; value: string; status: FieldStatus; action?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-3 py-2 text-[13.5px]">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="flex min-w-0 items-baseline gap-2 text-right">
        {action}
        <span className={cn("figures truncate font-medium", status === "mismatch" && "text-destructive")}>{value}</span>
        {status === "match" ? <CheckIcon className="size-3.5 shrink-0 translate-y-0.5 text-primary" strokeWidth={2.5} /> : status === "mismatch" ? <XIcon className="size-3.5 shrink-0 translate-y-0.5 text-destructive" strokeWidth={2.5} /> : <span className="size-3.5 shrink-0" />}
      </span>
    </div>
  )
}

function RecordStep({ sponsorUnitId, what, amountText, onAmountText, amount, unitTaken, showBack, onBack, onAsGeneral, onRecorded }: {
  sponsorUnitId?: string
  what?: string
  amountText: string
  onAmountText: (v: string) => void
  amount: number
  unitTaken: boolean
  showBack: boolean
  onBack: () => void
  onAsGeneral: () => void
  onRecorded: (r: DonationRecord) => Promise<void>
}) {
  const sponsor = !!sponsorUnitId
  const [name, setName] = useState("")
  const [date, setDate] = useState(today)
  const [dateTouched, setDateTouched] = useState(false)
  const [slip, setSlip] = useState<Slip | null>(null)
  const [read, setRead] = useState<Reading>({ state: "idle" })
  const [busy, setBusy] = useState<"" | "slip" | "save">("")
  const [error, setError] = useState("")
  const [taken, setTaken] = useState(unitTaken)
  const pickId = useRef(0)

  // the comparison is plain code, so it updates instantly as the amount changes
  const check: SlipCheck | null = read.state === "done" && read.enabled ? checkSlip(read.reading, amount, LAB_CONFIG.bank.accountNumber) : null
  const verdict = check?.verdict ?? "review"

  async function pick(file?: File) {
    if (!file) return
    const id = ++pickId.current
    setError("")
    setBusy("slip")
    setRead({ state: "idle" })
    let s: Slip
    try {
      s = await prepareSlip(file)
    } catch (e) {
      const code = e instanceof DonationError ? e.code : ""
      setError(code === "too-big" ? `That file is over ${LAB_CONFIG.slip.maxMB} MB. Try a smaller photo or PDF.` : "Please add a photo or PDF of your slip.")
      setBusy("")
      return
    }
    setSlip(s)
    setBusy("")
    setRead({ state: "reading" })
    const result = await readSlipOnline(s)
    if (id !== pickId.current) return // a newer slip was chosen meanwhile
    setRead({ state: "done", ...result })
    const d = result.reading?.date
    if (d && !dateTouched && d <= today()) setDate(d)
  }

  async function submit() {
    setError("")
    if (!sponsor && amount < LAB_CONFIG.minAmount) return setError(`Enter the amount you deposited (at least ${money(LAB_CONFIG.minAmount)}).`)
    if (!slip) return setError("Add your deposit slip.")
    if (sponsor && !name.trim()) return setError("Add your name. It's shown with the item you sponsored.")
    if (!date) return setError("Add the date of your deposit.")
    if (read.state === "reading") return
    const unit = findUnit(sponsorUnitId)
    const extra = read.state === "done" ? { reading: read.reading, token: read.token, check: check ?? undefined } : {}
    const record: DonationRecord = sponsor && unit
      ? { type: "sponsor", amount: unit.price, unitId: unit.id, item: unitLabel(unit), name: name.trim().slice(0, 60), depositDate: date, slip, ...extra }
      : { type: "general", amount, name: name.trim().slice(0, 60) || ANON, depositDate: date, slip, ...extra }
    setBusy("save")
    try {
      await onRecorded(record)
    } catch (e) {
      setBusy("")
      if (e instanceof DonationError && e.code === "taken") setTaken(true)
      else setError("Couldn't save just now. Please check your connection and try again.")
    }
  }

  const summary =
    read.state === "reading" ? null
    : !check ? null
    : verdict === "verified" ? "Your slip matches. Your gift will show straight away."
    : verdict === "mismatch" ? (check.account.status === "mismatch" ? "This slip shows a different account. Check you chose the right slip." : check.reading && !check.reading.isPaymentProof ? "This doesn't look like a deposit slip or transfer receipt." : "The amount doesn't match your slip. Check the amount, or choose the right slip.")
    : "We couldn't read everything on this slip. You can still record it, and our team will confirm it."

  return (
    <>
      <DialogTitle className="display-title text-[28px]">Record your donation</DialogTitle>
      <DialogDescription className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
        {sponsor ? <>For the {what}, <span className="figures font-semibold text-foreground">{money(amount)}</span>.</> : "We check your slip against our account."}
      </DialogDescription>

      {taken ? (
        <div className="mt-6">
          <p className="text-[15px] leading-relaxed">Someone has just sponsored this item. Your deposit still counts towards the lab.</p>
          <Button onClick={() => { setTaken(false); onAsGeneral() }} className="mt-5 h-12 w-full rounded-full text-[15px] font-semibold hover:bg-purple-dark">
            Record it as a general gift
          </Button>
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4">
            {!sponsor && (
              <div className="grid gap-2">
                <Label htmlFor="rec-amount" className="text-[13px] font-normal text-muted-foreground">Amount you deposited</Label>
                <div className="flex h-12 items-center gap-2 rounded-xl border border-border px-4 transition-colors focus-within:border-primary">
                  <span className="text-[15px] text-muted-foreground">{LAB_CONFIG.currency}</span>
                  <Input
                    id="rec-amount"
                    inputMode="numeric"
                    autoComplete="off"
                    value={amountText}
                    onChange={(e) => { const raw = e.target.value.replace(/[^\d]/g, ""); onAmountText(raw ? nf.format(Number(raw)) : "") }}
                    className="figures h-11 border-0 px-0 text-base font-semibold shadow-none focus-visible:ring-0"
                  />
                </div>
              </div>
            )}

            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
              <span className="text-[13px] text-muted-foreground">Deposit slip</span>
              <input type="file" id="rec-slip" accept={LAB_CONFIG.slip.accept} className="sr-only" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = "" }} />
              <label
                htmlFor="rec-slip"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); void pick(e.dataTransfer.files?.[0]) }}
                className="flex h-12 min-w-0 cursor-pointer items-center justify-between gap-3 rounded-xl border border-border px-4 transition-colors hover:border-primary/50"
              >
                <span className={cn("min-w-0 truncate text-[15px]", slip ? "font-medium" : "text-muted-foreground")}>
                  {busy === "slip" ? "Preparing…" : slip ? slip.name : "Photo or PDF"}
                </span>
                <span className="shrink-0 text-[13px] font-semibold text-primary">{slip ? "Change" : "Choose file"}</span>
              </label>

              {read.state === "reading" && (
                <p className="flex items-center gap-2 pt-1 text-[13px] text-muted-foreground" role="status">
                  <span className="size-1.5 animate-pulse rounded-full bg-primary" /> Checking your slip…
                </p>
              )}
              {check && (
                <div className="animate-rise [animation-duration:.5s]" role="status">
                  <div className="divide-y divide-border/80">
                    <CheckLine
                      label="Amount on slip"
                      value={check.amount.found != null ? money(check.amount.found) : "Not readable"}
                      status={check.amount.status}
                      action={!sponsor && check.amount.status === "mismatch" && check.amount.found ? (
                        <button type="button" onClick={() => onAmountText(nf.format(Math.round(check.amount.found!)))} className="text-[12.5px] font-semibold text-primary hover:underline">
                          Use this
                        </button>
                      ) : undefined}
                    />
                    <CheckLine label="Paid into" value={check.account.found ? groupDigits(check.account.found) : "Not readable"} status={check.account.status} />
                  </div>
                  {summary && <p className={cn("pt-1.5 text-[13px] leading-relaxed", verdict === "mismatch" ? "text-destructive" : "text-muted-foreground")}>{summary}</p>}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0">
            <div className="grid gap-2">
              <Label htmlFor="rec-name" className="text-[13px] font-normal text-muted-foreground">
                Your name{!sponsor && <span className="text-muted-foreground/70"> · optional</span>}
              </Label>
              <Input id="rec-name" value={name} maxLength={60} autoComplete="name" onChange={(e) => setName(e.target.value)} className={field} />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="rec-date" className="text-[13px] font-normal text-muted-foreground">Deposit date</Label>
              <Input id="rec-date" type="date" value={date} max={today()} onChange={(e) => { setDate(e.target.value); setDateTouched(true) }} className={field} />
            </div>
            </div>
          </div>

          {error && <p className="mt-4 text-[13px] text-destructive" role="alert">{error}</p>}

          <Button onClick={submit} disabled={!!busy || read.state === "reading"} className="mt-6 h-12 w-full rounded-full text-[15px] font-semibold hover:bg-purple-dark">
            {busy === "save" ? "Recording…" : read.state === "reading" ? "Checking your slip…" : slip && verdict !== "verified" ? "Send to our team to check" : "Record my donation"}
          </Button>
          <div className="mt-4 flex items-center justify-between gap-3 text-[12.5px] text-muted-foreground">
            {showBack ? (
              <button type="button" onClick={onBack} className="font-medium underline-offset-4 hover:text-foreground hover:underline">Back</button>
            ) : <span />}
            <span className="text-right">Your slip is only seen by our team.</span>
          </div>
        </>
      )}
    </>
  )
}
