"use client"

import Link from "next/link"
import { UsersIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BrandLockup } from "./brand"

export function SiteHeader() {
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-30 lg:fixed grid grid-cols-[1fr_auto] items-center px-4 py-3 lg:grid-cols-[1fr_auto_1fr] md:px-9 md:py-4 animate-rise [animation-delay:.25s]">
      <div className="pointer-events-auto lg:invisible"><BrandLockup /></div>
      <p className="hidden pl-[400px] text-[12.5px] font-medium text-muted-foreground lg:block">Drag to look around · Tap the dots to explore</p>
      <div className="pointer-events-auto flex justify-end">
        <Button asChild variant="outline" className="h-11 rounded-full border-primary/25 bg-white px-4 font-semibold text-primary shadow-none transition-all duration-300 ease-soft hover:-translate-y-0.5 hover:border-primary hover:bg-accent hover:text-primary md:px-5">
          <Link href="/supporters">
            <UsersIcon />
            <span className="hidden sm:inline">Who Already Donated</span>
            <span className="sm:hidden">Donors</span>
          </Link>
        </Button>
      </div>
    </header>
  )
}
