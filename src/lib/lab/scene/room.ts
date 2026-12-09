import * as THREE from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { at, box, canvasTexture, cyl, G, lathe, mesh, plane, rand, rbox, rod, shade } from "./helpers"
import type { Look } from "./materials"

/* little line icons for the patterned mats (like IKEA's rugs) */
type Icon = (g: CanvasRenderingContext2D) => void
const ICONS: Record<string, Icon> = {
  camera(g) {
    g.beginPath(); g.roundRect(-18, -10, 36, 24, 5); g.moveTo(-8, -10); g.lineTo(-5, -16); g.lineTo(5, -16); g.lineTo(8, -10); g.stroke()
    g.beginPath(); g.arc(0, 2, 7, 0, 7); g.stroke()
  },
  lens(g) {
    for (const r of [15, 8, 2.5]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke() }
  },
  flash(g) {
    g.beginPath(); g.moveTo(4, -17); g.lineTo(-9, 3); g.lineTo(0, 3); g.lineTo(-4, 17); g.lineTo(10, -4); g.lineTo(1, -4); g.closePath(); g.stroke()
  },
  play(g) {
    g.beginPath(); g.moveTo(-7, -11); g.lineTo(11, 0); g.lineTo(-7, 11); g.closePath(); g.stroke()
  },
  tele(g) {
    g.beginPath(); g.roundRect(-20, -7, 30, 14, 3); g.stroke(); g.beginPath(); g.roundRect(10, -10, 10, 20, 3); g.stroke()
  },
  cabinet(g) {
    g.beginPath(); g.roundRect(-11, -16, 22, 32, 3); g.moveTo(-11, -3); g.lineTo(11, -3); g.moveTo(-11, 7); g.lineTo(11, 7); g.stroke()
  },
  sparkle(g) {
    g.beginPath(); g.moveTo(0, -16); g.quadraticCurveTo(2, -2, 16, 0); g.quadraticCurveTo(2, 2, 0, 16); g.quadraticCurveTo(-2, 2, -16, 0); g.quadraticCurveTo(-2, -2, 0, -16); g.stroke()
  },
  battery(g) {
    g.beginPath(); g.roundRect(-16, -9, 30, 18, 3); g.stroke(); g.beginPath(); g.moveTo(17, -4); g.lineTo(17, 4); g.moveTo(-6, 0); g.lineTo(4, 0); g.moveTo(-1, -5); g.lineTo(-1, 5); g.stroke()
  },
  plug(g) {
    g.beginPath(); g.roundRect(-11, -6, 22, 16, 4); g.moveTo(-5, -6); g.lineTo(-5, -15); g.moveTo(5, -6); g.lineTo(5, -15); g.moveTo(0, 10); g.lineTo(0, 17); g.stroke()
  },
}
export type IconName = keyof typeof ICONS

export function patternMat(wm: number, dm: number, color: string, icons: string[], cell: number, thick = 0.012) {
  const ppm = 300, w = Math.round(wm * ppm), h = Math.round(dm * ppm), r = 0.08 * ppm, step = cell * ppm
  const tex = canvasTexture(w, h, (g) => {
    g.clearRect(0, 0, w, h)
    g.fillStyle = color; g.beginPath(); g.roundRect(0, 0, w, h, r); g.fill()
    g.save(); g.beginPath(); g.roundRect(0, 0, w, h, r); g.clip()
    g.strokeStyle = shade(color, 0.08); g.lineCap = "round"; g.lineJoin = "round"
    const nx = Math.floor(w / step), ny = Math.floor(h / step), ox = (w - nx * step) / 2, oy = (h - ny * step) / 2
    let k = 0
    for (let iy = 0; iy < ny; iy++)
      for (let ix = 0; ix < nx; ix++) {
        const cx = ox + step * (ix + 0.5), cy = oy + step * (iy + 0.5)
        g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, step * 0.36, 0, 7); g.stroke()
        g.save(); g.translate(cx, cy); g.scale(step / 120, step / 120); g.lineWidth = (3 * 120) / step
        ICONS[icons[k++ % icons.length]](g); g.restore()
      }
    g.restore()
  })
  const m = new THREE.Group()
  const slab = mesh(new RoundedBoxGeometry(wm, thick, dm, 3, Math.min(0.05, thick / 2)), new THREE.MeshStandardMaterial({ color: shade(color, -0.05), roughness: 0.9 }), false)
  slab.position.y = thick / 2
  m.add(slab)
  const top = plane(wm, dm, new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.5, roughness: 0.95 }))
  top.rotation.x = -Math.PI / 2
  top.position.y = thick + 0.001
  m.add(top)
  return m
}

export interface RoomRefs {
  room: THREE.Group
  z0: number
  signMat: THREE.MeshStandardMaterial
  signGlow: THREE.PointLight
}

/** The media room: a bright, isometric-friendly cut-away with birch floor, white walls and soft decor. The gear sits on podiums (see podium.ts). */
export function buildRoom(scene: THREE.Scene, { MAT, textures }: Look, assets: { crest?: string; mediaPrint?: string }): RoomRefs {
  const loader = new THREE.TextureLoader()
  const img = (src: string) => { const t = loader.load(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }

  const RW = 4.8, RD = 3.8, RH = 2.6, WT = 0.14
  const X0 = -RW / 2, Z0 = -RD / 2, Z1 = RD / 2
  const room = new THREE.Group()
  scene.add(room)
  const paint = new THREE.MeshStandardMaterial({ color: "#FBFAF7", roughness: 0.92 })
  const paintBack = new THREE.MeshStandardMaterial({ color: "#F7F2EA", roughness: 0.92 })
  const cap = new THREE.MeshStandardMaterial({ color: "#E9E3DA", roughness: 0.8 })
  const birch = new THREE.MeshStandardMaterial({ color: "#E4CFAE", roughness: 0.7 })
  const white = new THREE.MeshStandardMaterial({ color: "#FFFFFF", roughness: 0.45 })

  room.add(at(rbox(RW + WT, 0.16, RD + WT, birch, 0.03), -WT / 2, -0.08, -WT / 2))
  const floor = plane(RW, RD, MAT.oak(RW / 2, RD / 2))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = 0.001
  room.add(floor)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.07 }))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.17
  ground.receiveShadow = true
  scene.add(ground)

  room.add(at(box(RW + WT, RH, WT, [paint, paint, cap, paint, paintBack, paint]), -WT / 2, RH / 2, Z0 - WT / 2))
  const WIN = { z0: -0.45, z1: 1.25, y0: 0.85, y1: 2.2 }
  const wallPiece = (z0: number, z1: number, y0: number, y1: number) =>
    room.add(at(box(WT, y1 - y0, z1 - z0, [paint, paint, cap, paint, paint, paint]), X0 - WT / 2, (y0 + y1) / 2, (z0 + z1) / 2))
  wallPiece(Z0, WIN.z0, 0, RH)
  wallPiece(WIN.z1, Z1, 0, RH)
  wallPiece(WIN.z0, WIN.z1, 0, WIN.y0)
  wallPiece(WIN.z0, WIN.z1, WIN.y1, RH)
  const wx = X0 - WT / 2, wz = (WIN.z0 + WIN.z1) / 2
  for (const y of [WIN.y0, WIN.y1, (WIN.y0 + WIN.y1) / 2 + 0.15]) room.add(at(box(0.05, 0.04, WIN.z1 - WIN.z0, white), wx, y, wz))
  for (const z of [WIN.z0, WIN.z1, wz]) room.add(at(box(0.05, WIN.y1 - WIN.y0, 0.04, white), wx, (WIN.y0 + WIN.y1) / 2, z))
  const glass = at(plane(WIN.z1 - WIN.z0, WIN.y1 - WIN.y0, new THREE.MeshPhysicalMaterial({ color: "#D6E7F5", roughness: 0.05, transparent: true, opacity: 0.25 })), wx, (WIN.y0 + WIN.y1) / 2, wz)
  glass.rotation.y = Math.PI / 2
  room.add(glass)
  room.add(at(rbox(0.1, 0.035, WIN.z1 - WIN.z0 + 0.12, birch, 0.01), X0 + 0.03, WIN.y0 - 0.015, wz))
  room.add(at(box(RW, 0.07, 0.012, white), 0, 0.035, Z0 + 0.006))
  room.add(at(box(0.012, 0.07, RD, white), X0 + 0.006, 0.035, 0))

  // gold patterned runner under the front row of podiums
  room.add(at(patternMat(3.4, 1.15, "#FFE45C", ["camera", "lens", "play"], 0.3, 0.012), 0, 0, 0.4))

  // birch shelf with books in college colours
  {
    const shelf = G(rbox(0.8, 0.03, 0.2, MAT.oak(0.4, 0.1), 0.006))
    let bx = -0.34
    for (const c of ["#60004B", "#FFFFFF", "#FFD800", "#E8D6E4", "#A64D8F", "#F2E3B3"]) {
      const h = rand(0.19, 0.25), t = rand(0.03, 0.05)
      shelf.add(at(rbox(t, h, 0.16, new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 }), 0.005), bx + t / 2, h / 2 + 0.015, 0))
      bx += t + 0.004
    }
    shelf.add(at(lathe([[0, 0], [0.05, 0], [0.06, 0.06], [0.04, 0.14], [0.03, 0.18], [0.034, 0.2], [0, 0.2]], new THREE.MeshStandardMaterial({ color: "#FFD800", roughness: 0.45 })), 0.25, 0.015, 0))
    shelf.position.set(1.15, 1.95, Z0 + 0.1)
    room.add(shelf)
  }
  // college crest on the back wall
  if (assets.crest) room.add(at(plane(0.42, 0.585, new THREE.MeshStandardMaterial({ map: img(assets.crest), transparent: true, alphaTest: 0.4, roughness: 0.6 })), -1.55, 1.85, Z0 + 0.008))
  // Crusaders' Media print in a birch frame
  if (assets.mediaPrint) {
    const print = G(rbox(0.03, 0.74, 0.54, birch, 0.008))
    const pp = at(plane(0.48, 0.68, new THREE.MeshStandardMaterial({ map: img(assets.mediaPrint), roughness: 0.8 })), 0.016, 0, 0)
    pp.rotation.y = Math.PI / 2
    print.add(pp)
    room.add(at(print, X0 + 0.02, 1.45, -1.2))
  }
  // plant in a white pot
  {
    const plant = new THREE.Group()
    plant.position.set(-1.95, 0, 1.45)
    plant.add(lathe([[0, 0], [0.16, 0], [0.2, 0.05], [0.21, 0.42], [0.2, 0.44], [0, 0.44]], new THREE.MeshStandardMaterial({ color: "#FFFFFF", roughness: 0.55 })))
    plant.add(at(cyl(0.19, 0.19, 0.01, new THREE.MeshStandardMaterial({ color: "#6B4E36", roughness: 1 })), 0, 0.43, 0))
    plant.add(rod([0, 0.4, 0], [0.04, 1.55, 0.02], 0.018, new THREE.MeshStandardMaterial({ color: "#7A5C40", roughness: 0.9 })))
    const leafMat = new THREE.MeshPhysicalMaterial({ color: "#3E8E4A", roughness: 0.5, clearcoat: 0.25, side: THREE.DoubleSide })
    const leafGeo = new THREE.SphereGeometry(0.1, 16, 10)
    leafGeo.scale(1, 0.12, 1.45)
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4, r = 0.13 + (1 - i / 24) * 0.06
      const leaf = at(mesh(leafGeo, leafMat), Math.cos(a) * r + 0.02, 0.75 + i * 0.033 + rand(-0.02, 0.02), Math.sin(a) * r)
      leaf.rotation.set(rand(-0.6, -0.2), -a + Math.PI / 2, rand(-0.3, 0.3))
      plant.add(leaf)
    }
    room.add(plant)
  }
  // ON AIR light box (lights up when everything is funded)
  const signMat = new THREE.MeshStandardMaterial({ map: textures.signOff, emissive: "#000000", roughness: 0.3 })
  room.add(at(G(rbox(0.62, 0.21, 0.06, white, 0.012), at(plane(0.56, 0.16, signMat), 0, 0, 0.031)), -0.2, 2.25, Z0 + 0.035))
  const signGlow = new THREE.PointLight("#FF3A2E", 0, 2, 2)
  signGlow.position.set(-0.2, 2.25, Z0 + 0.35)
  scene.add(signGlow)
  return { room, z0: Z0, signMat, signGlow }
}
