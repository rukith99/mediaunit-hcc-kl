import * as THREE from "three"
import type { ModelId } from "../config"
import { at, box, cyl, lathe, plane, rbox, rod, sph } from "./helpers"
import type { Look } from "./materials"

/** Equipment from the quotation, modelled at real-world size (metres). Each model's front faces +z; origin is its base. */
export function createGearBuilders({ MAT, textures }: Look): Record<ModelId, () => THREE.Group> {
  return {
    camera() {
      const g = new THREE.Group()
      const body = new THREE.MeshPhysicalMaterial({ color: "#1C1C1E", roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.6 })
      const grip = new THREE.MeshStandardMaterial({ color: "#121213", roughness: 0.85, bumpMap: textures.fabricBump, bumpScale: 0.5 })
      const mb = MAT.blackMetal(),
        alu = MAT.alu()
      g.add(at(rbox(0.127, 0.072, 0.044, body, 0.006), 0, 0.036, 0))
      g.add(at(rbox(0.036, 0.078, 0.036, grip, 0.012), -0.043, 0.039, 0.024))
      g.add(at(rbox(0.052, 0.026, 0.05, body, 0.006), 0.004, 0.083, -0.004))
      const prism = at(rbox(0.046, 0.012, 0.03, body, 0.004), 0.004, 0.089, 0.017)
      prism.rotation.x = -0.5
      g.add(prism)
      const mount = at(cyl(0.031, 0.031, 0.006, alu, 40), 0.006, 0.038, 0.025)
      mount.rotation.x = Math.PI / 2
      g.add(mount)
      const cap = at(cyl(0.029, 0.029, 0.012, MAT.blackPlastic(), 40), 0.006, 0.038, 0.032)
      cap.rotation.x = Math.PI / 2
      g.add(cap)
      for (const [x, y, z, r] of [
        [0.042, 0.076, -0.006, 0.012],
        [-0.03, 0.076, -0.01, 0.01],
      ])
        g.add(at(cyl(r, r, 0.009, mb, 28), x, y, z))
      g.add(at(cyl(0.006, 0.006, 0.005, alu, 16), -0.045, 0.081, 0.03))
      const lcd = at(new THREE.Mesh(new THREE.PlaneGeometry(0.074, 0.05), MAT.screen(textures.camLcd)), 0.012, 0.036, -0.0225)
      lcd.rotation.y = Math.PI
      g.add(lcd)
      for (const s of [-1, 1]) g.add(at(box(0.006, 0.01, 0.008, alu), s * 0.064, 0.064, 0))
      return g
    },
    lens24() {
      const g = new THREE.Group()
      g.add(lathe([[0, 0], [0.03, 0], [0.032, 0.006], [0.036, 0.009], [0.04, 0.014], [0.041, 0.113], [0.039, 0.116], [0, 0.116]], MAT.blackMetal()))
      g.add(at(cyl(0.0415, 0.0415, 0.036, new THREE.MeshStandardMaterial({ color: "#0E0E0F", roughness: 0.95, bumpMap: textures.fabricBump, bumpScale: 0.8 }), 48), 0, 0.055, 0))
      g.add(at(cyl(0.0413, 0.0413, 0.014, MAT.rubber(), 48), 0, 0.096, 0))
      g.add(at(cyl(0.0412, 0.0412, 0.003, MAT.alu(), 48), 0, 0.016, 0))
      const glass = at(new THREE.Mesh(new THREE.CircleGeometry(0.033, 40), MAT.lensGlass()), 0, 0.1165, 0)
      glass.rotation.x = -Math.PI / 2
      g.add(glass)
      return g
    },
    tamron() {
      const g = new THREE.Group()
      const mb = MAT.blackMetal()
      const L = new THREE.Group()
      L.add(lathe([[0, 0], [0.03, 0], [0.034, 0.008], [0.04, 0.014], [0.0425, 0.03], [0.0425, 0.17], [0.0465, 0.2], [0.0465, 0.283], [0.044, 0.285], [0, 0.285]], mb, 48))
      L.add(at(cyl(0.0435, 0.0435, 0.05, MAT.rubber(), 48), 0, 0.12, 0))
      L.add(at(cyl(0.0475, 0.0475, 0.04, MAT.rubber(), 48), 0, 0.235, 0))
      L.add(at(cyl(0.0445, 0.0445, 0.022, MAT.alu(), 48), 0, 0.075, 0))
      const glass = at(new THREE.Mesh(new THREE.CircleGeometry(0.04, 40), MAT.lensGlass()), 0, 0.2855, 0)
      glass.rotation.x = -Math.PI / 2
      L.add(glass)
      L.rotation.z = -Math.PI / 2
      L.position.set(-0.142, 0.064, 0)
      g.add(L)
      const collar = at(cyl(0.05, 0.05, 0.03, mb, 40), 0, 0.064, 0)
      collar.rotation.z = Math.PI / 2
      g.add(collar)
      g.add(at(rbox(0.02, 0.022, 0.03, mb, 0.003), -0.01, 0.017, 0))
      g.add(at(rbox(0.07, 0.008, 0.032, mb, 0.003), -0.01, 0.004, 0))
      return g
    },
    flash() {
      const g = new THREE.Group()
      const b = new THREE.MeshPhysicalMaterial({ color: "#1A1A1B", roughness: 0.5, clearcoat: 0.2 })
      g.add(at(rbox(0.05, 0.012, 0.05, MAT.blackPlastic(), 0.004), 0, 0.006, 0))
      g.add(at(rbox(0.024, 0.014, 0.02, MAT.alu(), 0.002), 0, 0.019, 0))
      g.add(at(rbox(0.07, 0.084, 0.052, b, 0.008), 0, 0.068, 0))
      const scr = at(new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.03), MAT.screen(textures.flashLcd)), 0, 0.08, -0.0265)
      scr.rotation.y = Math.PI
      g.add(scr)
      g.add(at(rbox(0.05, 0.012, 0.045, b, 0.004), 0, 0.116, 0))
      const head = new THREE.Group()
      head.position.y = 0.146
      head.add(rbox(0.074, 0.046, 0.078, b, 0.008))
      const fres = plane(0.062, 0.034, new THREE.MeshStandardMaterial({ color: "#F2F0EA", roughness: 0.25, emissive: "#FFFFFF", emissiveIntensity: 0.05 }))
      fres.position.z = 0.0395
      head.add(fres)
      head.rotation.x = -0.15
      g.add(head)
      return g
    },
    drycab() {
      const g = new THREE.Group()
      const W = 0.4,
        H = 0.7,
        D = 0.38
      const shell = new THREE.MeshStandardMaterial({ color: "#202124", roughness: 0.45, metalness: 0.4 })
      g.add(at(box(W, 0.02, D, shell), 0, 0.03, 0))
      g.add(at(box(W, 0.02, D, shell), 0, H - 0.01, 0))
      g.add(at(box(0.02, H - 0.02, D, shell), -W / 2 + 0.01, H / 2 + 0.01, 0))
      g.add(at(box(0.02, H - 0.02, D, shell), W / 2 - 0.01, H / 2 + 0.01, 0))
      g.add(at(box(W, H - 0.02, 0.02, shell), 0, H / 2 + 0.01, -D / 2 + 0.01))
      const shelfM = new THREE.MeshStandardMaterial({ color: "#3B3C40", roughness: 0.6, metalness: 0.3 })
      for (const y of [0.24, 0.44]) g.add(at(box(W - 0.04, 0.008, D - 0.05, shelfM), 0, y, -0.01))
      const fr = new THREE.MeshStandardMaterial({ color: "#141416", roughness: 0.4, metalness: 0.5 })
      g.add(at(box(W, 0.03, 0.02, fr), 0, 0.055, D / 2))
      g.add(at(box(W, 0.07, 0.02, fr), 0, H - 0.045, D / 2))
      g.add(at(box(0.025, H - 0.08, 0.02, fr), -W / 2 + 0.0125, H / 2 + 0.015, D / 2))
      g.add(at(box(0.025, H - 0.08, 0.02, fr), W / 2 - 0.0125, H / 2 + 0.015, D / 2))
      const glass = at(plane(W - 0.05, H - 0.1, new THREE.MeshPhysicalMaterial({ color: "#9FB5C8", roughness: 0.05, transparent: true, opacity: 0.22, metalness: 0.1 })), 0, H / 2 + 0.005, D / 2 + 0.002)
      glass.castShadow = false
      g.add(glass)
      g.add(at(plane(0.09, 0.024, MAT.screen(textures.dry)), -0.08, H - 0.045, D / 2 + 0.011))
      g.add(rod([W / 2 - 0.045, 0.22, D / 2 + 0.03], [W / 2 - 0.045, 0.48, D / 2 + 0.03], 0.007, MAT.alu()))
      for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) g.add(at(cyl(0.015, 0.015, 0.02, MAT.rubber(), 16), a * (W / 2 - 0.04), 0.01, b * (D / 2 - 0.04)))
      return g
    },
    kit() {
      const g = new THREE.Group()
      g.add(at(rbox(0.16, 0.042, 0.105, MAT.fabricDark(), 0.014), 0, 0.021, 0))
      g.add(at(box(0.15, 0.002, 0.004, MAT.alu()), 0, 0.03, 0.053))
      const bulb = at(sph(0.026, new THREE.MeshStandardMaterial({ color: "#B3261E", roughness: 0.5 })), -0.02, 0.068, 0)
      bulb.scale.set(1, 1, 1.25)
      g.add(bulb)
      const noz = at(cyl(0.004, 0.009, 0.05, MAT.blackPlastic(), 16), -0.02, 0.068, 0.055)
      noz.rotation.x = Math.PI / 2
      g.add(noz)
      const pen = at(cyl(0.006, 0.006, 0.09, MAT.blackPlastic(), 16), 0.035, 0.048, 0.02)
      pen.rotation.z = Math.PI / 2
      g.add(pen)
      return g
    },
    battery() {
      const g = new THREE.Group()
      g.add(at(rbox(0.038, 0.022, 0.051, new THREE.MeshStandardMaterial({ color: "#2B2C30", roughness: 0.5 }), 0.003), 0, 0.011, 0))
      g.add(at(box(0.036, 0.0015, 0.018, new THREE.MeshStandardMaterial({ color: "#8A8D93", roughness: 0.4 })), 0, 0.0225, 0.008))
      g.add(at(box(0.016, 0.006, 0.001, MAT.alu()), 0, 0.012, 0.026))
      return g
    },
    charger() {
      const g = new THREE.Group()
      g.add(at(rbox(0.11, 0.024, 0.074, MAT.blackPlastic(), 0.006), 0, 0.012, 0))
      for (const x of [-0.026, 0.026]) g.add(at(box(0.042, 0.004, 0.054, MAT.matteBlack()), x, 0.0235, -0.004))
      for (const x of [-0.026, 0.026]) g.add(at(sph(0.0025, new THREE.MeshStandardMaterial({ color: "#6CFF9A", emissive: "#6CFF9A", emissiveIntensity: 2.5 })), x, 0.02, 0.037))
      return g
    },
  }
}
