import * as THREE from "three"
import type { ModelId } from "../config"
import { at, cyl, rbox, V } from "./helpers"
import { patternMat, type IconName } from "./room"

/**
 * Showroom layout: every product gets its own display podium, like IKEA's product mats,
 * with a patterned top in college colours and a turntable the item spins on once funded.
 * Back row stands taller so it reads above the front row in the isometric view.
 */
export const SHOWROOM: Record<ModelId, { x: number; z: number; h: number; color: string; icons: IconName[]; size?: number }> = {
  tamron: { x: -1.0, z: -1.1, h: 0.9, color: "#E8D6E4", icons: ["tele", "lens"] },
  camera: { x: -0.05, z: -1.1, h: 1.0, color: "#FFD800", icons: ["camera"] },
  lens24: { x: 0.9, z: -1.1, h: 0.9, color: "#E8D6E4", icons: ["lens"] },
  drycab: { x: 1.8, z: -1.15, h: 0.1, color: "#FFE45C", icons: ["cabinet"], size: 0.72 },
  flash: { x: -1.45, z: 0.4, h: 0.6, color: "#FFE45C", icons: ["flash"] },
  kit: { x: -0.5, z: 0.4, h: 0.5, color: "#F0E2EC", icons: ["sparkle"] },
  battery: { x: 0.45, z: 0.4, h: 0.56, color: "#FFD800", icons: ["battery"] },
  charger: { x: 1.4, z: 0.4, h: 0.5, color: "#E8D6E4", icons: ["plug"] },
}

export interface Podium {
  group: THREE.Group
  /** spins with the product once funded */
  turntable: THREE.Group
  /** world y of the turntable surface */
  top: number
  led: THREE.MeshBasicMaterial
  spot: THREE.SpotLight
}

const LED_OFF = new THREE.Color("#ECE6EA")

export function buildPodium(scene: THREE.Scene, model: ModelId): Podium {
  const cfg = SHOWROOM[model]
  const size = cfg.size ?? 0.64
  const group = new THREE.Group()
  group.position.set(cfg.x, 0, cfg.z)

  const body = new THREE.MeshStandardMaterial({ color: "#FFFFFF", roughness: 0.55 })
  const plinth = rbox(size - 0.06, cfg.h, size - 0.06, body, 0.02)
  plinth.position.y = cfg.h / 2
  group.add(plinth)

  // glowing strip under the top's overhang: off, purple (next to fund), gold (funded)
  const led = new THREE.MeshBasicMaterial({ color: LED_OFF.clone(), toneMapped: false })
  const strip = rbox(size - 0.04, 0.014, size - 0.04, led, 0.006)
  strip.castShadow = false
  strip.position.y = cfg.h + 0.007
  group.add(strip)

  // patterned top (IKEA-style mat)
  const topThick = 0.03
  const top = patternMat(size, size, cfg.color, cfg.icons, size / 3, topThick)
  top.position.y = cfg.h + 0.014
  group.add(top)

  // turntable
  const surface = cfg.h + 0.014 + topThick + 0.002
  const disc = cyl(size * 0.4, size * 0.41, 0.014, new THREE.MeshPhysicalMaterial({ color: "#FAFAF8", roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.3 }), 64)
  disc.position.y = surface + 0.007
  group.add(disc)
  const turntable = new THREE.Group()
  turntable.position.y = surface + 0.014
  group.add(turntable)

  // display light, switched on when the item is funded
  const spot = new THREE.SpotLight("#FFF1D6", 0, 3.2, 0.42, 0.85, 1.2)
  spot.position.set(cfg.x + 0.35, cfg.h + 1.7, cfg.z + 0.45)
  spot.target.position.set(cfg.x, cfg.h, cfg.z)
  scene.add(spot, spot.target)

  scene.add(group)
  return { group, turntable, top: surface + 0.014, led, spot }
}

export const LED_COLORS = { off: LED_OFF, next: new THREE.Color("#8A1C6E"), funded: new THREE.Color("#FFD21F") }

/**
 * Lay out a product's units side by side on the turntable and scale the set to a
 * consistent display size, so a battery reads as clearly as a camera.
 */
export function arrangeOnTurntable(units: THREE.Group[], model: ModelId) {
  const holder = new THREE.Group()
  const n = units.length
  const single = new THREE.Box3().setFromObject(units[0]).getSize(V())
  units.forEach((g, i) => {
    const off = i - (n - 1) / 2
    g.position.set(off * single.x * 1.12, 0, off * single.z * -0.35)
    g.rotation.y = off * -0.35
    holder.add(g)
  })
  holder.updateMatrixWorld(true)
  const bx = new THREE.Box3().setFromObject(holder)
  const c = bx.getCenter(V())
  units.forEach((g) => { g.position.x -= c.x; g.position.z -= c.z })
  const sz = bx.getSize(V())
  const isCab = model === "drycab"
  const s = isCab ? Math.min(0.56 / Math.max(sz.x, sz.z), 1.0 / sz.y) : Math.min(0.54 / Math.max(sz.x, sz.z), 0.5 / sz.y)
  holder.scale.setScalar(s)
  return { holder, scale: s }
}

export const placeHolder = (p: Podium, holder: THREE.Group) => {
  p.turntable.add(at(holder, 0, 0, 0))
}
