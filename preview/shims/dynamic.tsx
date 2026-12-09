import { lazy, Suspense, type ComponentType } from "react"

/** Preview stand-in for next/dynamic (browser-only anyway). */
export default function dynamic<P extends object>(loader: () => Promise<{ default: ComponentType<P> }>) {
  const C = lazy(loader)
  return function Dynamic(props: P) {
    return <Suspense fallback={null}><C {...props} /></Suspense>
  }
}
