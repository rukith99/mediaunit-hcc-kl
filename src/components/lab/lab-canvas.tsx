"use client"

import { useEffect, useRef } from "react"
import { BRAND_ASSETS } from "@/lib/lab/config"
import { PRODUCTS } from "@/lib/lab/donations"
import { LabScene } from "@/lib/lab/scene/lab-scene"

export interface LabCanvasEvents {
  onReady: (scene: LabScene) => void
  onRevealStart: (unitId: string) => void
  onQueueDone: () => void
  onFocusChange: (focused: boolean) => void
}

/** Mounts the Three.js lab on a full-screen canvas. Loaded only in the browser. */
export default function LabCanvas(events: LabCanvasEvents) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const handlers = useRef(events)
  useEffect(() => {
    handlers.current = events
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const scene = new LabScene({
      canvas,
      products: PRODUCTS.map((p) => ({ id: p.id, model: p.model, qty: p.qty })),
      assets: { crest: BRAND_ASSETS.crest, mediaPrint: BRAND_ASSETS.mediaPrint },
      mobileBreakpoint: 1023,
      onRevealStart: (id) => handlers.current.onRevealStart(id),
      onQueueDone: () => handlers.current.onQueueDone(),
      onFocusChange: (f) => handlers.current.onFocusChange(f),
    })
    handlers.current.onReady(scene)
    return () => scene.dispose()
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-label="3D view of the Crusaders' Media lab. Drag to look around; tap the dots to see each item."
      className="absolute inset-0 block size-full cursor-grab touch-none active:cursor-grabbing"
    />
  )
}
