/**
 * Single-page preview build of the app (no Next.js server needed).
 * Same components and 3D scene; routes become #lab and #supporters.
 */
import { useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import { Toaster } from "@/components/ui/sonner"
import { LabApp } from "@/components/lab/lab-app"
import { SupportersView } from "@/components/lab/supporters-view"
import { BRAND_ASSETS } from "@/lib/lab/config"
import crest from "../public/brand/crest.webp"
import mediaLogo from "../public/brand/crusaders-media.webp"
import mediaPrint from "../public/brand/media-print.jpg"
import googleSans from "../src/app/fonts/GoogleSans-Variable.woff2"
import geist from "../src/app/fonts/Geist-Variable.woff2"

Object.assign(BRAND_ASSETS, { crest, mediaLogo, mediaPrint })

const font = document.createElement("style")
font.textContent =
  `@font-face{font-family:"Google Sans";src:url(${googleSans}) format("woff2");font-weight:400 700;font-display:swap}` +
  `@font-face{font-family:"Geist";src:url(${geist}) format("woff2");font-weight:100 900;font-display:swap}` +
  `:root{--font-google-sans:"Google Sans";--font-geist:"Geist"}`
document.head.append(font)

function useHashRoute() {
  const read = () => (window.location.hash === "#supporters" ? "supporters" : "lab")
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const on = () => { setRoute(read()); window.scrollTo(0, 0) }
    window.addEventListener("hashchange", on)
    return () => window.removeEventListener("hashchange", on)
  }, [])
  return route
}

function App() {
  const route = useHashRoute()
  return (
    <>
      {route === "supporters" ? <div className="h-dvh overflow-auto"><SupportersView /></div> : <LabApp />}
      <Toaster position="bottom-center" offset={96} toastOptions={{ classNames: { toast: "!rounded-full !bg-foreground !text-white !border-0 !shadow-soft !py-2.5 !px-5 !w-auto !font-semibold" } }} />
    </>
  )
}

createRoot(document.getElementById("root")!).render(<App />)
