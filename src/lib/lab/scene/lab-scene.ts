import * as THREE from "three"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js"
import { RenderPass } from "three/addons/postprocessing/RenderPass.js"
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js"
import { OutputPass } from "three/addons/postprocessing/OutputPass.js"
import type { ModelId } from "../config"
import type { UnitStatus } from "../donations"
import { PURPLE, rand, V } from "./helpers"
import { createLook } from "./materials"
import { createGearBuilders } from "./models"
import { buildRoom } from "./room"
import { arrangeOnTurntable, buildPodium, LED_COLORS, placeHolder, type Podium } from "./podium"

export interface SceneProduct {
  id: string
  model: ModelId
  qty: number
}

export interface LabSceneOptions {
  canvas: HTMLCanvasElement
  products: SceneProduct[]
  assets: { crest?: string; mediaPrint?: string }
  /** pixels the left-hand panel covers on desktop (the room is centred in the rest) */
  leftInset?: number
  mobileBreakpoint?: number
  onRevealStart?: (unitId: string) => void
  onQueueDone?: () => void
  onFocusChange?: (focused: boolean) => void
}

type Look = "ghost" | "next" | "solid"
interface SceneUnit {
  id: string
  productId: string
  /** display scale of the product set (units are modelled at real size) */
  scale: number
  group: THREE.Group
  base: THREE.Vector3
  meshes: THREE.Mesh[]
  box: THREE.Box3
  center: THREE.Vector3
  revealed: boolean
  look: Look
}
interface SceneProductRef {
  id: string
  box: THREE.Box3
  center: THREE.Vector3
  anchor: THREE.Vector3
  hotspot: HTMLElement | null
  podium: Podium
  state: "off" | "next" | "funded"
}
interface Tween {
  t0: number
  dur: number
  update: (e: number) => void
  res: () => void
}

const easeInOut = (t: number) => (t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2)
const easeOut = (t: number) => 1 - Math.pow(1 - t, 4)
const easeOutBack = (t: number, s = 1.25) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2)
const ISO = { phi: 0.98, theta: Math.PI / 4 }
const HOME_TARGET = V(0.05, 0.75, -0.2)
const CAM_DIST = 30

/**
 * The 3D media lab: an isometric room with the gear table. Items show as soft ghosts until funded,
 * then the camera glides to them and they pop in. React drives it through the public methods.
 */
export class LabScene {
  private opts: LabSceneOptions
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.OrthographicCamera(-3, 3, 3, -3, 0.1, 100)
  private aspect = 1
  private controls: OrbitControls
  private composer: EffectComposer
  private ao: GTAOPass
  private dpr: number
  private units: SceneUnit[] = []
  private products = new Map<string, SceneProductRef>()
  private ghostMat = new THREE.MeshBasicMaterial({ color: "#A79BB0", transparent: true, opacity: 0.42, depthWrite: false })
  private nextMat = new THREE.MeshBasicMaterial({ color: PURPLE, transparent: true, opacity: 0.35, depthWrite: false })
  private signMat: THREE.MeshStandardMaterial
  private signGlow: THREE.PointLight
  private signOn: THREE.Texture
  private signOff: THREE.Texture
  private roomBox: THREE.Box3
  private tweens: Tween[] = []
  private dust: THREE.Mesh[] = []
  private dustGeo = new THREE.SphereGeometry(0.008, 6, 4)
  private queue: SceneUnit[] = []
  private busy = false
  private paused = false
  private live = false
  private entered = false
  private atHome = false
  private dragging = false
  private selected: string | null = null
  private homeZoom = 1
  private frustumH = 3
  private pointer = { x: 0, y: 0 }
  private raf = 0
  private last = performance.now()
  private time = 0
  private disposed = false
  private sizeObserver!: ResizeObserver

  constructor(opts: LabSceneOptions) {
    this.opts = opts
    const { canvas } = opts
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" })
    this.renderer.setClearColor(0x000000, 0)
    this.dpr = Math.min(window.devicePixelRatio, this.isMobile() ? 1.5 : 1.75)
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 1.08

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environmentIntensity = 0.62

    this.controls = new OrbitControls(this.camera, canvas)
    Object.assign(this.controls, {
      enableDamping: true, dampingFactor: 0.06, enablePan: false, rotateSpeed: 0.45, zoomSpeed: 0.6,
      minPolarAngle: ISO.phi - 0.45, maxPolarAngle: ISO.phi + 0.3, minAzimuthAngle: ISO.theta - 0.6, maxAzimuthAngle: ISO.theta + 0.6,
    })
    this.controls.enabled = false
    this.controls.addEventListener("start", () => { this.dragging = true; this.atHome = false })
    this.controls.addEventListener("end", () => { this.dragging = false })

    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }))
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.ao = new GTAOPass(this.scene, this.camera, 1, 1)
    this.ao.blendIntensity = 0.7
    this.ao.updateGtaoMaterial({ radius: 0.28, distanceExponent: 1.3, thickness: 0.9, scale: 0.9, samples: 12 })
    this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 })
    this.composer.addPass(this.ao)
    this.composer.addPass(new OutputPass())

    this.addLights()
    const look = createLook()
    this.signOn = look.textures.signOn
    this.signOff = look.textures.signOff
    const room = buildRoom(this.scene, look, opts.assets)
    this.signMat = room.signMat
    this.signGlow = room.signGlow
    this.roomBox = new THREE.Box3().setFromObject(room.room)
    this.addGear(createGearBuilders(look))

    this.sizeObserver = new ResizeObserver(() => this.resize())
    this.sizeObserver.observe(opts.canvas)
    window.addEventListener("resize", this.resize)
    window.addEventListener("pointermove", this.onPointer, { passive: true })
    this.resize()
    // start high above for the entrance swoop
    this.camera.position.copy(HOME_TARGET).add(V().setFromSphericalCoords(CAM_DIST, 0.45, 0.25))
    this.camera.zoom = this.homeZoom * 0.6
    this.camera.updateProjectionMatrix()
    this.controls.target.copy(HOME_TARGET)
    this.loop()
  }

  /* ---------- public API ---------- */

  /** Play the entrance swoop (or jump straight in). */
  enter(instant = false) {
    if (this.entered) return
    this.entered = true
    if (instant) {
      this.camera.position.copy(this.homePos())
      this.camera.zoom = this.homeZoom
      this.camera.updateProjectionMatrix()
      this.controls.enabled = true
      this.atHome = true
      return
    }
    void this.flyTo(this.homePos(), HOME_TARGET, 2800, false, this.homeZoom).then(() => {
      this.controls.enabled = true
      this.atHome = true
      void this.runQueue()
    })
  }

  /** Tell the scene which units are funded/sponsored. New ones queue a reveal when `animate` is true. */
  setUnitStates(states: Record<string, UnitStatus>, nextUnitId: string | null, animate: boolean) {
    for (const u of this.units) {
      const s = states[u.id]
      const done = s === "funded" || s === "sponsored"
      if (done && !u.revealed && !this.queue.includes(u)) {
        if (animate) this.queue.push(u)
        else { u.revealed = true; this.setLook(u, "solid") }
      }
      if (!done && u.revealed) { u.revealed = false; u.group.position.copy(u.base) }
      if (!done) this.queue = this.queue.filter((q) => q !== u)
    }
    for (const u of this.units) if (!u.revealed && !this.queue.includes(u)) this.setLook(u, u.id === nextUnitId ? "next" : "ghost")
    this.refreshPodiums()
    const allDone = this.units.every((u) => states[u.id] === "funded" || states[u.id] === "sponsored")
    if (!allDone && this.live) this.setLive(false)
    if (allDone && !animate && !this.live) this.setLive(true)
    if (animate) void this.runQueue()
  }

  /** Hold reveals (e.g. while the thank-you dialog is open). */
  setPaused(paused: boolean) {
    this.paused = paused
    if (!paused) void this.runQueue()
  }

  /** Glide to a product (or back home with null). */
  focus(productId: string | null) {
    this.selected = productId
    if (this.busy) return
    if (!productId) { void this.flyHome(); return }
    const p = this.products.get(productId)
    if (!p) return
    const pose = this.poseFor(p.box, p.center)
    void this.flyTo(pose.pos, pose.target, 1500, true, pose.zoom)
  }

  flyHome(dur = 1600) {
    return this.flyTo(this.homePos(), HOME_TARGET, dur, false, this.homeZoom).then(() => { this.atHome = true })
  }

  /** React hands over the hotspot elements; the scene keeps them positioned over each product. */
  registerHotspot(productId: string, el: HTMLElement | null) {
    const p = this.products.get(productId)
    if (p) p.hotspot = el
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.sizeObserver.disconnect()
    window.removeEventListener("resize", this.resize)
    window.removeEventListener("pointermove", this.onPointer)
    this.controls.dispose()
    this.composer.dispose()
    this.renderer.dispose()
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose()
        const mats = Array.isArray(o.material) ? o.material : [o.material]
        mats.forEach((m) => m.dispose())
      }
    })
  }

  /* ---------- setup ---------- */

  private isMobile() {
    return window.innerWidth <= (this.opts.mobileBreakpoint ?? 820)
  }

  private addLights() {
    this.scene.add(new THREE.HemisphereLight(0xffffff, "#EFE6DA", 1.25))
    const sun = new THREE.DirectionalLight("#FFF1DE", 2.4)
    sun.position.set(-8, 7, 2.2)
    sun.target.position.set(0, 0, 0.1)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 0.5, far: 30 })
    sun.shadow.bias = -0.0003
    sun.shadow.normalBias = 0.02
    sun.shadow.radius = 6
    this.scene.add(sun, sun.target)
    const fill = new THREE.DirectionalLight("#FFFFFF", 1.35)
    fill.position.set(6, 9, 7)
    fill.castShadow = true
    fill.shadow.mapSize.set(1024, 1024)
    fill.shadow.radius = 10
    fill.shadow.bias = -0.0004
    Object.assign(fill.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 0.5, far: 30 })
    this.scene.add(fill)
  }

  private addGear(builders: Record<ModelId, () => THREE.Group>) {
    for (const p of this.opts.products) {
      const podium = buildPodium(this.scene, p.model)
      const groups: THREE.Group[] = []
      for (let n = 0; n < p.qty; n++) groups.push(builders[p.model]())
      const { holder, scale } = arrangeOnTurntable(groups, p.model)
      placeHolder(podium, holder)
      podium.turntable.rotation.y = 0.45
      podium.group.updateMatrixWorld(true)
      const ref: SceneProductRef = { id: p.id, box: new THREE.Box3(), center: V(), anchor: V(), hotspot: null, podium, state: "off" }
      groups.forEach((g, n) => {
        const meshes: THREE.Mesh[] = []
        g.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            const m = o.material as THREE.Material
            o.userData.solid = m
            o.userData.solidState = { transparent: m.transparent, opacity: m.opacity }
            meshes.push(o)
          }
        })
        const bx = new THREE.Box3().setFromObject(g)
        const unit: SceneUnit = { id: `${p.id}-${n + 1}`, productId: p.id, scale, group: g, base: g.position.clone(), meshes, box: bx, center: bx.getCenter(V()), revealed: false, look: "ghost" }
        this.units.push(unit)
        ref.box.union(bx)
        this.setLook(unit, "ghost")
      })
      ref.center = ref.box.getCenter(V())
      ref.anchor = V(ref.center.x, ref.box.max.y + 0.08, ref.center.z)
      // frame the podium top too when focusing on the product
      const pc = podium.group.position
      ref.box.expandByPoint(V(pc.x - 0.3, podium.top - 0.15, pc.z - 0.3)).expandByPoint(V(pc.x + 0.3, podium.top, pc.z + 0.3))
      this.products.set(p.id, ref)
    }
  }

  /** Podium light strip + spotlight: off, purple for the next item to fund, gold once funded. */
  private refreshPodiums() {
    for (const ref of this.products.values()) {
      const units = this.units.filter((u) => u.productId === ref.id)
      ref.state = units.some((u) => u.revealed) ? "funded" : units.some((u) => u.look === "next") ? "next" : "off"
    }
  }

  private setLook(u: SceneUnit, look: Look) {
    u.look = look
    for (const m of u.meshes) {
      m.material = look === "solid" ? (m.userData.solid as THREE.Material) : look === "next" ? this.nextMat : this.ghostMat
      m.castShadow = look === "solid"
    }
  }

  private setLive(on: boolean) {
    this.live = on
    this.signMat.map = on ? this.signOn : this.signOff
    this.signMat.emissiveMap = on ? this.signOn : null
    this.signMat.emissive.set(on ? "#ffffff" : "#000000")
    this.signMat.emissiveIntensity = on ? 0.55 : 1
    this.signMat.needsUpdate = true
    this.signGlow.intensity = on ? 0.6 : 0
  }

  /* ---------- camera ---------- */

  private isoDir() {
    return V().setFromSphericalCoords(1, ISO.phi, ISO.theta)
  }
  private homePos() {
    return HOME_TARGET.clone().addScaledVector(this.isoDir(), CAM_DIST)
  }
  private screenVecs() {
    const f = this.isoDir().negate()
    const r = V().crossVectors(f, V(0, 1, 0)).normalize()
    const u = V().crossVectors(r, f).normalize()
    return { r, u }
  }
  private poseFor(bx: THREE.Box3, center: THREE.Vector3) {
    const s = bx.getSize(V())
    const span = Math.max(s.x, s.z, s.y * 1.3) + 0.1
    const zoom = THREE.MathUtils.clamp((this.frustumH * 2) / (span * 1.75), this.homeZoom * 2.5, this.homeZoom * 9) * (this.isMobile() ? 0.8 : 1)
    const { r, u } = this.screenVecs()
    const viewW = (this.frustumH * 2 * this.aspect) / zoom, viewH = (this.frustumH * 2) / zoom
    const target = center.clone()
    if (this.isMobile()) target.addScaledVector(u, -viewH * 0.18)
    else target.addScaledVector(r, viewW * 0.1)
    return { pos: target.clone().addScaledVector(this.isoDir(), CAM_DIST), target, zoom }
  }
  private flyTo(pos: THREE.Vector3, target: THREE.Vector3, dur: number, focus: boolean, zoom: number) {
    this.atHome = false
    this.opts.onFocusChange?.(focus)
    const p0 = this.camera.position.clone(), t0 = this.controls.target.clone(), z0 = this.camera.zoom
    return this.tween(dur, (e) => {
      const k = easeInOut(e)
      this.camera.position.lerpVectors(p0, pos, k)
      this.controls.target.lerpVectors(t0, target, k)
      this.camera.zoom = z0 + (zoom - z0) * k
      this.camera.updateProjectionMatrix()
    })
  }
  private tween(dur: number, update: (e: number) => void) {
    return new Promise<void>((res) => this.tweens.push({ t0: performance.now(), dur, update, res }))
  }

  /* ---------- reveals ---------- */

  private async runQueue() {
    if (this.busy || this.paused || !this.entered || !this.queue.length) return
    this.busy = true
    this.controls.enabled = false
    let lastProduct: string | null = null
    while (this.queue.length && !this.disposed) {
      const u = this.queue.shift()!
      const fast = this.queue.length >= 2
      if (u.productId !== lastProduct) {
        const p = this.products.get(u.productId)!
        const pose = this.poseFor(p.box, p.center)
        await this.flyTo(pose.pos, pose.target, fast ? 1000 : 1500, true, pose.zoom)
        lastProduct = u.productId
      }
      this.opts.onRevealStart?.(u.id)
      await this.reveal(u)
      await new Promise((r) => setTimeout(r, fast ? 250 : 700))
    }
    await this.flyHome(1700)
    this.controls.enabled = true
    this.busy = false
    this.opts.onQueueDone?.()
    if (!this.live && this.units.every((u) => u.revealed)) this.setLive(true)
  }

  private reveal(u: SceneUnit) {
    u.revealed = true
    this.setLook(u, "solid")
    this.refreshPodiums()
    for (const m of u.meshes) {
      const mat = m.material as THREE.Material
      mat.transparent = true
      mat.opacity = 0
      mat.needsUpdate = true
    }
    const scale0 = u.group.scale.clone()
    const lift = Math.max(0.08, u.box.getSize(V()).y * 0.9) / u.scale
    const glint = new THREE.PointLight("#FFFFFF", 0, 1.4, 2)
    glint.position.copy(u.center).add(V(0.15, 0.25, 0.3))
    this.scene.add(glint)
    this.shimmer(u)
    return this.tween(1150, (e) => {
      const op = Math.min(1, e * 2.4)
      for (const m of u.meshes) (m.material as THREE.Material).opacity = op * (m.userData.solidState.opacity as number)
      u.group.position.y = u.base.y + lift * (1 - easeOut(e))
      u.group.scale.copy(scale0).multiplyScalar(0.55 + 0.45 * easeOutBack(Math.min(1, e * 1.1), 1.7))
      glint.intensity = Math.sin(e * Math.PI) * 1.3
    }).then(() => {
      u.group.scale.copy(scale0)
      u.group.position.copy(u.base)
      for (const m of u.meshes) {
        const mat = m.material as THREE.Material
        mat.transparent = m.userData.solidState.transparent as boolean
        mat.opacity = m.userData.solidState.opacity as number
        mat.needsUpdate = true
      }
      this.scene.remove(glint)
    })
  }

  private shimmer(u: SceneUnit, n = 26) {
    const s = u.box.getSize(V())
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.dustGeo, new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.9, toneMapped: false }))
      m.position.set(u.center.x + rand(-0.7, 0.7) * Math.max(s.x, 0.1), u.box.min.y + rand(0, 1.2) * Math.max(s.y, 0.08), u.center.z + rand(-0.7, 0.7) * Math.max(s.z, 0.1))
      m.userData = { v: rand(0.04, 0.12), life: 0, max: rand(1, 1.8) }
      this.scene.add(m)
      this.dust.push(m)
    }
  }

  /* ---------- frame loop ---------- */

  /** The canvas's own size: full screen on desktop, a block at the top of the page on phones and tablets. */
  private viewSize() {
    const c = this.opts.canvas
    return { w: c.clientWidth || window.innerWidth, h: c.clientHeight || window.innerHeight }
  }

  private onPointer = (e: PointerEvent) => {
    const r = this.opts.canvas.getBoundingClientRect()
    this.pointer.x = THREE.MathUtils.clamp(((e.clientX - r.left) / (r.width || 1)) * 2 - 1, -1, 1)
    this.pointer.y = -THREE.MathUtils.clamp(((e.clientY - r.top) / (r.height || 1)) * 2 - 1, -1, 1)
  }

  private resize = () => {
    const { w, h } = this.viewSize(), mob = this.isMobile()
    this.renderer.setSize(w, h, false)
    this.composer.setSize(w, h)
    this.ao.setSize(w * this.dpr, h * this.dpr)
    this.aspect = w / h
    const { r, u } = this.screenVecs()
    let r0 = Infinity, r1 = -Infinity, u0 = Infinity, u1 = -Infinity
    const b = this.roomBox
    for (let i = 0; i < 8; i++) {
      const c = V(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(HOME_TARGET)
      const a = c.dot(r), d = c.dot(u)
      r0 = Math.min(r0, a); r1 = Math.max(r1, a); u0 = Math.min(u0, d); u1 = Math.max(u1, d)
    }
    const ew = Math.max(-r0, r1) * 2, eh = Math.max(-u0, u1) * 2
    const left = this.opts.leftInset ?? 440
    const avail = mob ? 1 : Math.max(0.5, (w - left - 40) / w)
    this.frustumH = mob ? Math.max((eh / 2) * 1.06, (ew / 2 / this.aspect) * 1.04) : Math.max((eh / 2) * 1.1, (ew / 2 / (this.aspect * avail)) * 1.0)
    Object.assign(this.camera, { left: -this.frustumH * this.aspect, right: this.frustumH * this.aspect, top: this.frustumH, bottom: -this.frustumH })
    const sx = mob ? 0 : left / 2, sy = mob ? h * 0.06 : h * 0.02
    this.camera.setViewOffset(w, h, -sx, -sy, w, h)
    this.controls.minZoom = this.homeZoom * 0.8
    this.controls.maxZoom = this.homeZoom * 10
    this.camera.updateProjectionMatrix()
  }

  private loop = () => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.loop)
    const now = performance.now(), dt = Math.min((now - this.last) / 1000, 0.05)
    this.last = now
    this.time += dt
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i], e = Math.min(1, (now - tw.t0) / tw.dur)
      tw.update(e)
      if (e >= 1) { this.tweens.splice(i, 1); tw.res() }
    }
    for (let i = this.dust.length - 1; i >= 0; i--) {
      const d = this.dust[i], ud = d.userData as { v: number; life: number; max: number }
      ud.life += dt
      d.position.y += ud.v * dt
      ;(d.material as THREE.MeshBasicMaterial).opacity = Math.sin(Math.min(1, ud.life / ud.max) * Math.PI) * 0.9
      if (ud.life > ud.max) { this.scene.remove(d); (d.material as THREE.Material).dispose(); this.dust.splice(i, 1) }
    }
    this.nextMat.opacity = 0.28 + 0.14 * Math.sin(this.time * 2.6)
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 3)
    for (const ref of this.products.values()) {
      const pd = ref.podium
      const want = ref.state === "funded" ? LED_COLORS.funded : ref.state === "next" ? LED_COLORS.off.clone().lerp(LED_COLORS.next, pulse) : LED_COLORS.off
      pd.led.color.lerp(want, Math.min(1, dt * 6))
      pd.spot.intensity += ((ref.state === "funded" ? 7 : 0) - pd.spot.intensity) * Math.min(1, dt * 2.5)
      if (ref.state === "funded") pd.turntable.rotation.y += dt * 0.35
    }
    // gentle drift with the pointer while resting on the overview
    if (this.atHome && !this.busy && !this.dragging && !this.selected) {
      const { r, u } = this.screenVecs()
      const want = HOME_TARGET.clone().addScaledVector(r, -this.pointer.x * 0.12).addScaledVector(u, -this.pointer.y * 0.07)
      const d = want.sub(this.controls.target).multiplyScalar(0.035)
      this.controls.target.add(d)
      this.camera.position.add(d)
    }
    this.controls.update()
    this.composer.render()

    const { w, h } = this.viewSize(), pv = V()
    for (const p of this.products.values()) {
      const el = p.hotspot
      if (!el) continue
      pv.copy(p.anchor).project(this.camera)
      const vis = this.entered && pv.z < 1 && Math.abs(pv.x) < 1.02 && Math.abs(pv.y) < 1.02
      el.style.display = vis ? "" : "none"
      if (vis) {
        const px = (pv.x * 0.5 + 0.5) * w
        el.style.transform = `translate(${px}px, ${(-pv.y * 0.5 + 0.5) * h}px)`
        el.dataset.flip = px > w - 200 ? "true" : "false"
      }
    }
  }
}
