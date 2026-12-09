"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { LAB_CONFIG } from "@/lib/lab/config"
import { ANON, money, type Donation } from "@/lib/lab/donations"
import { BrandLogos } from "./brand"

/** Thank-you message shown straight after a gift is recorded. */
export function ThankYouDialog({ donation, onClose }: { donation: Donation | null; onClose: () => void }) {
  const named = donation?.name && donation.name !== ANON ? donation.name : ""
  return (
    <Dialog open={!!donation} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-w-[420px] gap-0 rounded-3xl border border-border/80 p-8 text-center shadow-[0_24px_60px_-28px_rgba(20,17,20,.25)] sm:max-w-[420px]"
      >
        {donation && (
          <div className="animate-rise [animation-duration:.6s]">
            <BrandLogos size={56} className="mx-auto mb-6 w-fit" />
            <DialogTitle className="display-title text-[30px]">{named ? `Thank you, ${named}.` : "Thank you."}</DialogTitle>
            <DialogDescription className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
              {donation.status === "review" ? (
                donation.type === "sponsor"
                  ? <>We&apos;ve received your slip. The {donation.item} is held for you while our team checks it, and your name will show once it&apos;s confirmed.</>
                  : <>We&apos;ve received your slip for <span className="figures font-semibold text-foreground">{money(donation.amount)}</span>. Your gift will show on the site once our team has checked it.</>
              ) : donation.type === "sponsor"
                ? <>Your slip matches. You&apos;ve sponsored the {donation.item}, and it&apos;s now reserved in your name. Watch it arrive in the lab.</>
                : <>Your slip matches. Your gift of <span className="figures font-semibold text-foreground">{money(donation.amount)}</span> brings the {LAB_CONFIG.brandName} lab one step closer.</>}
            </DialogDescription>
            <Button onClick={onClose} className="mt-7 h-12 w-full rounded-full text-[15px] font-semibold hover:bg-purple-dark">Back to the lab</Button>
            <Button asChild variant="link" className="mt-2 h-auto text-[13px] font-medium text-muted-foreground hover:text-primary">
              <Link href="/supporters">See who already donated</Link>
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
