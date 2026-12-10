"use client";

import { LAB_CONFIG } from "@/lib/lab/config";
import { cn } from "@/lib/utils";
import { BrandLogos, Eyebrow } from "./brand";

/** Click-to-enter welcome screen. */
export function IntroScreen({
  open,
  onEnter,
}: {
  open: boolean;
  onEnter: () => void;
}) {
  return (
    <div
      role="button"
      tabIndex={open ? 0 : -1}
      aria-label="Enter the media lab"
      aria-hidden={!open}
      onClick={onEnter}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onEnter()}
      className={cn(
        "fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center bg-white px-6 text-center transition-[opacity,visibility] duration-1200 ease-soft",
        open ? "visible opacity-100" : "invisible opacity-0",
      )}
    >
      <BrandLogos size={128} divider className="mb-9 animate-rise gap-6" />
      <Eyebrow className="animate-rise [animation-delay:.1s]">
        {LAB_CONFIG.schoolName}&nbsp;·&nbsp;{LAB_CONFIG.brandName}
      </Eyebrow>
      <h1 className="display-title mt-4 animate-rise text-[clamp(40px,6vw,84px)] [animation-delay:.2s]">
        Welcome to the{" "}
        <span className="text-primary">{`Crusaders' Media Unit`}</span>
      </h1>
      <span className="mx-auto mt-8 h-1 w-11 animate-rise rounded-full bg-gold [animation-delay:.3s]" />
      <p className="mt-5 max-w-130 text-base leading-relaxed">
        {`Fundraising initiative to upgrade equipment as part of our 10th Anniversary.`}
      </p>
      <span className="mt-4 animate-rise text-sm font-bold text-primary [animation-delay:.4s]">
        <span className="animate-pulse">{`Click to Contribute`}</span>
      </span>
    </div>
  );
}
