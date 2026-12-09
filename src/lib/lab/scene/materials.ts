import * as THREE from "three"
import { canvasTexture, FONT, noise, rand, withRepeat, type Draw } from "./helpers"

/** Procedural textures and material factories (each call returns fresh materials so items can fade in on their own). */
export function createLook() {
  const oakDraw =
    (bump: boolean): Draw =>
    (g, w, h) => {
      const rows = 11,
        rh = h / rows
      for (let r = 0; r < rows; r++) {
        let x = -Math.random() * 400
        while (x < w) {
          const len = rand(380, 760)
          g.fillStyle = bump ? "#B4B4B4" : `hsl(${rand(33, 38)} ${rand(32, 42)}% ${rand(75, 81)}%)`
          g.fillRect(x, r * rh, len, rh)
          for (let k = 0; k < 26; k++) {
            const y = r * rh + rand(2, rh - 2),
              a = bump ? rand(0.05, 0.12) : rand(0.03, 0.1)
            g.strokeStyle = bump ? `rgba(80,80,80,${a})` : `rgba(90,55,25,${a})`
            g.lineWidth = rand(0.6, 1.6)
            g.beginPath()
            g.moveTo(x, y)
            for (let xx = x; xx < x + len; xx += 40) g.lineTo(xx, y + Math.sin(xx * 0.01 + k) * rand(0.5, 2.2))
            g.stroke()
          }
          g.fillStyle = bump ? "#3A3A3A" : "rgba(60,35,15,.45)"
          g.fillRect(x, r * rh, 2, rh)
          x += len
        }
        g.fillStyle = bump ? "#3A3A3A" : "rgba(60,35,15,.4)"
        g.fillRect(0, r * rh, w, 2)
      }
      if (!bump) noise(g, w, h, 6000, 0.04)
    }
  const oakTex = canvasTexture(1024, 1024, oakDraw(false))
  const oakBump = canvasTexture(1024, 1024, oakDraw(true), { srgb: false })
  const fabricBump = canvasTexture(
    128,
    128,
    (g, w, h) => {
      g.fillStyle = "#888"
      g.fillRect(0, 0, w, h)
      for (let y = 0; y < h; y += 2) {
        g.fillStyle = "rgba(255,255,255,.25)"
        g.fillRect(0, y, w, 1)
      }
      for (let x = 0; x < w; x += 2) {
        g.fillStyle = "rgba(0,0,0,.2)"
        g.fillRect(x, 0, 1, h)
      }
    },
    { srgb: false, repeat: [20, 20] },
  )
  const sign = (on: boolean) =>
    canvasTexture(512, 160, (g, w, h) => {
      g.fillStyle = on ? "#E8262B" : "#3A1416"
      g.fillRect(0, 0, w, h)
      g.fillStyle = on ? "#FFF4F0" : "#6B2C2E"
      g.font = `700 86px ${FONT}`
      g.textAlign = "center"
      g.textBaseline = "middle"
      g.fillText("ON AIR", w / 2, h / 2 + 4)
    })
  const textures = {
    oakTex,
    oakBump,
    fabricBump,
    signOff: sign(false),
    signOn: sign(true),
    dry: canvasTexture(256, 64, (g, _w, h) => {
      g.fillStyle = "#0B0F0C"
      g.fillRect(0, 0, 256, h)
      g.fillStyle = "#7CFFB2"
      g.font = `600 40px ${FONT}`
      g.textBaseline = "middle"
      g.fillText("45%", 18, h / 2 + 2)
      g.fillStyle = "#5EC8FF"
      g.fillText("26°", 150, h / 2 + 2)
    }),
    camLcd: canvasTexture(256, 170, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h)
      gr.addColorStop(0, "#2A3B52")
      gr.addColorStop(1, "#5A4A5E")
      g.fillStyle = gr
      g.fillRect(0, 0, w, h)
      g.fillStyle = "rgba(255,255,255,.75)"
      g.font = `500 18px ${FONT}`
      g.fillText("1/125  F4.0  ISO 400", 14, h - 14)
    }),
    flashLcd: canvasTexture(128, 96, (g, w, h) => {
      g.fillStyle = "#0E1A12"
      g.fillRect(0, 0, w, h)
      g.fillStyle = "#9CF5B0"
      g.font = `600 26px ${FONT}`
      g.fillText("TTL", 12, 36)
      g.font = `500 18px ${FONT}`
      g.fillText("1/1  +0.3", 12, 70)
    }),
  }

  const MAT = {
    alu: () => new THREE.MeshStandardMaterial({ color: "#C9CDD2", metalness: 1, roughness: 0.32 }),
    blackMetal: () => new THREE.MeshStandardMaterial({ color: "#1B1C1E", metalness: 0.7, roughness: 0.42 }),
    blackPlastic: () => new THREE.MeshStandardMaterial({ color: "#1A1A1B", roughness: 0.55 }),
    matteBlack: () => new THREE.MeshStandardMaterial({ color: "#141415", roughness: 0.8 }),
    rubber: () => new THREE.MeshStandardMaterial({ color: "#0F0F10", roughness: 0.95 }),
    fabricDark: () =>
      new THREE.MeshPhysicalMaterial({ color: "#2B2C30", roughness: 0.95, sheen: 0.6, sheenColor: new THREE.Color("#6A6E78"), bumpMap: fabricBump, bumpScale: 0.6 }),
    oak: (rx = 1, ry = 1) =>
      new THREE.MeshStandardMaterial({ map: withRepeat(oakTex, rx, ry), bumpMap: withRepeat(oakBump, rx, ry), bumpScale: 0.35, roughness: 0.55, color: "#F1ECE6" }),
    screen: (tex: THREE.Texture) => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: "#E6E6E6" }),
    lensGlass: () => new THREE.MeshPhysicalMaterial({ color: "#16222E", roughness: 0.04, metalness: 0.5, clearcoat: 1, iridescence: 0.6 }),
  }
  return { textures, MAT }
}

export type Look = ReturnType<typeof createLook>
