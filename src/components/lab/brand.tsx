import Image from "next/image"
import { BRAND_ASSETS, LAB_CONFIG } from "@/lib/lab/config"
import { cn } from "@/lib/utils"

export function BrandLogos({ size = 46, divider = false, className }: { size?: number; divider?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      {/* college crest at 0.8x so it sits level with the media unit logo */}
      <Image src={BRAND_ASSETS.crest} alt="Holy Cross College, Kalutara crest" width={Math.round(size * 0.8 * 0.72)} height={Math.round(size * 0.8)} style={{ height: size * 0.8, width: "auto" }} priority />
      {divider && <span className="w-px self-stretch bg-border" aria-hidden />}
      <Image src={BRAND_ASSETS.mediaLogo} alt="Crusaders' Media logo" width={Math.round(size * 0.53)} height={size} style={{ height: size * 0.92, width: "auto" }} priority />
    </div>
  )
}

export function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <BrandLogos size={compact ? 36 : 50} />
      <span className="hidden h-7 w-px bg-border md:block" aria-hidden />
      <div className="leading-tight">
        <b className="block text-sm font-bold tracking-tight">{LAB_CONFIG.brandName}</b>
        <span className="hidden text-xs text-muted-foreground md:block">{LAB_CONFIG.schoolName}</span>
      </div>
    </div>
  )
}

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("inline-flex items-center gap-2 text-[13px] font-semibold text-primary", className)}>
      {children}
    </div>
  )
}
