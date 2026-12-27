// The parts of the valley that keep still: sky, volcano, hills, meadow, earth, tree.
import { clamp, dither, hash, lightAt, mix, noise, tinted, type Light } from './light'

export type Layout = {
  w: number; h: number; mid: number
  /** Where feet stand, the far edge of the lake, and the near edge of it. */
  ground: number; shore: number; bank: number
  peakX: number; peakY: number
  pondL: number; pondR: number; pondMid: number; floor: number
  plant: number; hole: number; turtle: number; perchX: number; perchY: number
}
export const SKY = 1
export const LAKE = 2
export const POND = 3

export function layout(w: number, h: number): Layout {
  const mid = Math.floor(w / 2)
  const ground = h - 20
  const shore = ground - 23
  const pondL = mid + 2
  const pondR = Math.min(w - 4, mid + 52)
  const rise = Math.min(38, shore - 5)
  return {
    w, h, mid, ground, shore, bank: ground - 8,
    peakX: Math.round(w * 0.64), peakY: shore - rise,
    pondL, pondR, pondMid: Math.round((pondL + pondR) / 2), floor: h - 4,
    plant: mid - 3, hole: Math.max(2, mid - 66), turtle: Math.max(15, mid - 44),
    perchX: Math.max(8, Math.round(w * 0.17)), perchY: ground - 37,
  }
}

/** How deep the pond is at a column, 0 outside it. */
export function depth(l: Layout, x: number): number {
  const half = (l.pondR - l.pondL) / 2
  const t = (x - l.pondL - half) / half
  return Math.abs(t) >= 1 ? 0 : Math.round((l.floor - l.ground) * Math.pow(1 - t * t, 0.42) + noise(x / 5, 9) * 1.5 - 0.7)
}

export type Land = { colors: Uint32Array; mask: Uint8Array; light: Light; front: Int32Array }

export function skyAt(light: Light, t: number, x: number, y: number): number {
  const bands = 18
  const at = Math.min(bands - 1, Math.floor(clamp(t) * (bands - 1) + dither(x, y)))
  const p = (at / (bands - 1)) * (light.sky.length - 1)
  const i = Math.min(light.sky.length - 2, Math.floor(p))
  return mix(light.sky[i]!, light.sky[i + 1]!, p - i)
}

/** The sun by day, the moon by night. */
export function lamp(l: Layout, hour: number): { x: number; y: number; isSun: boolean } {
  const isSun = hour > 5.4 && hour < 19.4
  const t = isSun ? (hour - 5.4) / 14 : (((hour - 19.4) % 24) + 24) % 24 / 10
  const arc = Math.sin(clamp(t) * Math.PI)
  return { x: Math.round(l.w * ((l.w < 130 ? 0.74 : 0.36) + t * 0.17)), y: Math.round(l.shore + 1 - arc * (l.shore - 9)), isSun }
}

export function buildLand(l: Layout, hour: number, lush: number): Land {
  const { w, h } = l
  const light = lightAt(hour)
  const colors = new Uint32Array(w * h)
  const mask = new Uint8Array(w * h)
  const front = new Int32Array(w * h).fill(-1)
  const haze = light.sky[4]!
  const T = (c: number) => tinted(c, light.tint)
  const put = (x: number, y: number, c: number, m = 0) => {
    if (x >= 0 && x < w && y >= 0 && y < h) { colors[y * w + x] = c; mask[y * w + x] = m }
  }

  // sky, with a soft glow round the sun or moon
  const sun = lamp(l, light.hour)
  const glow = sun.isSun ? 0xfff0bd : 0xaebcf5
  const reach = sun.isSun ? 30 : 17
  for (let y = 0; y < l.shore; y++) for (let x = 0; x < w; x++) {
    let c = skyAt(light, y / l.shore, x, y)
    const d = Math.hypot(x - sun.x, y - sun.y)
    if (d < reach) c = mix(c, glow, Math.floor((1 - d / reach) * 5 + dither(x, y)) / 5 * (sun.isSun ? 0.6 : 0.32))
    if (sun.isSun ? d < 5.4 : d < 4.6) {
      const bite = !sun.isSun && Math.hypot(x - sun.x - 2.4, y - sun.y + 1.2) < 4
      if (sun.isSun) c = d < 4.2 ? 0xfffbe2 : 0xffe9a0
      else if (!bite) c = d < 3.8 ? 0xfdf9e4 : 0xd8daf0
    }
    put(x, y, c, SKY)
  }

  // a long sleeping ridge far away, then the volcano
  const lit = sun.x < l.peakX ? -1 : 1
  for (let x = 0; x < w; x++) {
    const top = Math.round(l.shore - 9 - 11 * noise(x / 17, 3) - 5 * noise(x / 5, 4) * noise(x / 17, 3))
    for (let y = Math.max(0, top); y < l.shore; y++) {
      const snow = y - top < 2 && top < l.shore - 17
      put(x, y, mix(T(snow ? 0xe3e8fa : 0x8f97c4), haze, 0.42 + ((y - top) / 40)))
    }
  }
  for (let x = 0; x < w; x++) {
    const dx = x - l.peakX
    const out = Math.max(0, Math.abs(dx) - 3)
    const top = Math.round(l.peakY + (l.shore - l.peakY) * (1 - Math.exp(-out / 25)) + (out > 4 ? noise(x / 3, 7) * 1.6 : dx === 0 || dx === 1 ? 1 : 0))
    for (let y = Math.max(0, top); y < l.shore; y++) {
      const down = y - l.peakY
      const gully = noise((dx / (3 + down * 0.16)) * 2.2 + 50, 11)
      const isLit = dx * lit + (noise(y / 3, 12) - 0.5) * 6 + (gully - 0.5) * (4 + down * 0.3) > 0
      const isSnow = down < 7 + gully * 9
      const c = isSnow ? (isLit ? 0xffffff : 0xb3bfe6) : isLit ? (gully > 0.62 ? 0x9a8fb8 : 0x8780b0) : gully > 0.55 ? 0x615f98 : 0x55548b
      put(x, y, mix(T(c), haze, Math.floor((down / 42) * 5 + dither(x, y)) / 5 * 0.55))
    }
  }

  // two lines of nearer hills, the last one pines
  for (let x = 0; x < w; x++) {
    const a = Math.round(l.shore - 3 - 8 * noise(x / 21, 21) - 2 * noise(x / 6, 22))
    for (let y = a; y < l.shore; y++) put(x, y, mix(T(mix(0x8c9a62, 0x5f9b78, lush)), haze, 0.28 - (y - a) * 0.01))
    const tooth = [0, 1, 2, 1][(x + Math.floor(hash(x >> 2, 5) * 2)) & 3]! + Math.floor(hash(x >> 2, 6) * 3)
    const b = Math.round(l.shore - 1 - 4 * noise(x / 15, 31)) - tooth
    for (let y = b; y < l.shore; y++) put(x, y, T(y - b < 2 && hash(x, y) > 0.5 ? 0x4a7f62 : 0x2f5d54))
  }

  // the lake is painted live; here only its place
  for (let y = l.shore; y < l.ground; y++) for (let x = 0; x < w; x++) put(x, y, T(0x5aa6c4), LAKE)

  // the meadow: straw at first, green once things have been planted
  const grass = [mix(0xe0bf6b, 0x8fd461, lush), mix(0xcda551, 0x67b84f, lush), mix(0xb0843c, 0x47964a, lush), mix(0x8d6530, 0x2f7443, lush)]
  for (let x = 0; x < w; x++) {
    const edge = Math.round(l.bank - 1 + 3 * noise(x / 13, 41) - 3 * clamp(1 - x / (w * 0.3)) - 2 * clamp((x - w * 0.8) / (w * 0.2)))
    for (let y = edge; y < l.ground; y++) {
      const t = (y - edge) / (l.ground - edge)
      const n = hash(x, y >> 1)
      put(x, y, T(grass[y === edge ? 0 : clamp(Math.floor(t * 2.6 + n * 1.1), 0, 3)]!))
    }
    if (hash(x, 42) > 0.6) put(x, edge - 1, T(grass[1]!))
  }

  // the cut earth, with stones, roots and one old shell
  for (let y = l.ground; y < h; y++) for (let x = 0; x < w; x++) {
    const d = y - l.ground
    const wave = d + noise(x / 9, 51) * 3
    let c = wave < 3 ? 0x5a3a2b : wave < 9 ? 0x80523a : wave < 15 ? 0x6b4132 : 0x52302b
    const n = hash(x, y + 700)
    if (n > 0.94) c = mix(c, 0xd8a878, 0.3)
    else if (n < 0.07) c = mix(c, 0x2a1620, 0.35)
    put(x, y, T(c))
  }
  for (let i = 0; i < w / 7; i++) {
    const x = Math.floor(hash(i, 60) * w)
    const y = l.ground + 6 + Math.floor(hash(i, 61) * 11)
    const r = 1 + Math.floor(hash(i, 62) * 2)
    for (let a = -r; a <= r; a++) { put(x + a, y, T(0x9a8b86)); if (Math.abs(a) < r) { put(x + a, y - 1, T(0xc4b6ab)); put(x + a, y + 1, T(0x6a5a60)) } }
  }
  for (let i = 0; i < w / 5; i++) {
    let x = Math.floor(hash(i, 70) * w)
    for (let y = l.ground + 2; y < l.ground + 4 + hash(i, 71) * 7; y++) { put(x, y, T(0xb98a5c)); x += Math.round(hash(i, y) * 2 - 1) }
  }
  const shell = ['.###.', '#...#', '#.#.#', '#.###', '.#...']
  const shellX = Math.min(l.pondL - 9, l.turtle + 12)
  shell.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') put(shellX + i, l.ground + 12 + j, T(0xe6cfa6)) }))

  // the gopher's home: a shaft and a round room with a pile of seeds
  const hx = l.hole + 7
  for (let y = l.ground; y < l.ground + 16; y++) for (let x = hx - 13; x < hx + 14; x++) {
    const shaft = Math.abs(x - hx) < 6 && y < l.ground + 9
    const room = Math.hypot((x - hx) / 12, (y - l.ground - 10) / 5.4)
    if (shaft || room < 1) put(x, y, T(room > 0.86 && !shaft ? 0x4a2c28 : 0x2e1c22))
  }
  ;['..n..', '.nNn.', 'nNnNn'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') put(hx + 5 + i, l.ground + 11 + j, T(ch === 'N' ? 0xe0b25c : 0xa87439)) }))

  // the pond's bowl
  for (let x = l.pondL; x <= l.pondR; x++) {
    const d = depth(l, x)
    for (let y = l.ground; y <= l.ground + d; y++) put(x, y, 0, POND)
    if (d > 0) { put(x, l.ground + d + 1, T(hash(x, 80) > 0.5 ? 0xd9bd8c : 0xb39468)); put(x, l.ground + d + 2, T(0x8c6c50)) }
  }
  // the lip of grass over the earth
  for (let x = 0; x < w; x++) {
    if (mask[l.ground * w + x] === POND || Math.abs(x - hx) < 6) continue
    put(x, l.ground, T(grass[1]!))
    if (hash(x, 90) > 0.35) put(x, l.ground + 1, T(grass[2]!))
    if (hash(x, 91) > 0.75) put(x, l.ground + 2, T(grass[3]!))
  }

  // the old tree that frames the left, with a branch and hanging moss
  const paint = (x: number, y: number, c: number) => { if (x >= 0 && x < w && y >= 0 && y < h) front[y * w + x] = T(c) }
  const wide = clamp((w - 60) / 60)
  const trunk = 3 + 5 * wide
  for (let y = 0; y < l.ground + 1; y++) {
    const flare = Math.max(0, y - l.ground + 7)
    const r = trunk + flare * 0.7 + noise(y / 7, 101) * 2
    for (let x = 0; x < r; x++) paint(x, y, x > r - 2 ? 0x8a6048 : hash(x, y >> 2) > 0.6 ? 0x6a4438 : 0x553430)
  }
  const tip = Math.round(l.perchX + 14 + 6 * wide)
  for (let x = 0; x < tip; x++) {
    const y = Math.round(l.perchY + 1 + 3 * Math.sin(x / 11) * (1 - x / tip) - (x > l.perchX + 8 ? (x - l.perchX - 8) * 0.35 : 0))
    const r = x < 10 ? 3 : x < l.perchX ? 2 : 1
    for (let j = 0; j < r; j++) paint(x, y + j, j === 0 ? 0x94684e : 0x5c3a34)
  }
  const leaf = [0x2d6b46, 0x3f8a4e, 0x63b056, 0x9ad468]
  const clump = (cx: number, cy: number, rx: number, ry: number, seed: number) => {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + (hash(x >> 1, (y >> 1) + seed) - 0.5) * 0.55
      if (d > 0.95) continue
      const up = clamp((cy - y) / ry * 0.5 + 0.45 - (x - cx) / rx * 0.12 + (hash(x, y + seed) - 0.5) * 0.5)
      paint(x, y, leaf[Math.min(3, Math.floor(up * 4))]!)
    }
  }
  clump(4, l.perchY - 13, 15 + 9 * wide, 9, 1)
  clump(16 + 12 * wide, l.perchY - 21, 15 + 12 * wide, 8, 2)
  clump(tip + 1, l.perchY - 5, 7, 4, 3)
  for (let i = 0; i < 8; i++) {
    const x = 2 + Math.floor(hash(i, 110) * (tip - 2))
    const from = l.perchY - (i % 2 ? 10 : 3)
    for (let j = 0; j < 5 + hash(i, 111) * 9; j++) if (front[clamp(from + j, 0, h - 1) * w + x]! < 0) paint(x, from + j, j % 3 ? 0x7fae72 : 0xa9cf8c)
  }
  return { colors, mask, light, front }
}
