import * as THREE from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"

export type Vec3Tuple = [number, number, number]
export type Material = THREE.Material | THREE.Material[]

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
export const rand = (a: number, b: number) => a + Math.random() * (b - a)

export function mesh(geo: THREE.BufferGeometry, mat: Material, shadow = true) {
  const m = new THREE.Mesh(geo, mat)
  m.castShadow = shadow
  m.receiveShadow = true
  return m
}
export function rbox(w: number, h: number, d: number, mat: Material, r = 0.01) {
  const rr = Math.max(0.0005, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4))
  return mesh(new RoundedBoxGeometry(w, h, d, 3, rr), mat)
}
export const box = (w: number, h: number, d: number, mat: Material) => mesh(new THREE.BoxGeometry(w, h, d), mat)
export const cyl = (rt: number, rb: number, h: number, mat: Material, seg = 32, open = false) =>
  mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), mat)
export const sph = (r: number, mat: Material, ws = 24, hs = 16) => mesh(new THREE.SphereGeometry(r, ws, hs), mat)
export const lathe = (pts: [number, number][], mat: Material, seg = 40) =>
  mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), mat)
export function plane(w: number, h: number, mat: Material) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)
  m.receiveShadow = true
  return m
}
export function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
  o.position.set(x, y, z)
  return o
}
export function rod(a: Vec3Tuple | THREE.Vector3, b: Vec3Tuple | THREE.Vector3, r: number, mat: Material, seg = 16) {
  const A = Array.isArray(a) ? V(...a) : a
  const B = Array.isArray(b) ? V(...b) : b
  const dir = B.clone().sub(A)
  const m = cyl(r, r, dir.length(), mat, seg)
  m.position.copy(A).addScaledVector(dir, 0.5)
  m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize())
  return m
}
export function G(...kids: (THREE.Object3D | null | undefined)[]) {
  const g = new THREE.Group()
  kids.forEach((k) => k && g.add(k))
  return g
}

/* ---------- canvas textures ---------- */

export type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void

export function canvasTexture(w: number, h: number, draw: Draw, { srgb = true, repeat = [1, 1] as [number, number] } = {}) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  draw(c.getContext("2d")!, w, h)
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repeat[0], repeat[1])
  t.anisotropy = 8
  return t
}
export function withRepeat(t: THREE.Texture, x: number, y: number) {
  const c = t.clone()
  c.repeat.set(x, y)
  c.needsUpdate = true
  return c
}
export function noise(g: CanvasRenderingContext2D, w: number, h: number, n: number, alpha: number, light = false) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = light ? `rgba(255,255,255,${Math.random() * alpha})` : `rgba(0,0,0,${Math.random() * alpha})`
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2)
  }
}
export function shade(hex: string, k: number) {
  const c = new THREE.Color(hex)
  c.offsetHSL(0, 0, k)
  return `#${c.getHexString()}`
}
export const FONT = '"Google Sans","Helvetica Neue",Arial,sans-serif'
export const PURPLE = "#60004B"
