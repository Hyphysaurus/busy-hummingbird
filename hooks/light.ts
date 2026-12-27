// Colour, noise and the light of each hour.
export const clamp = (v: number, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v)
export function mix(a: number, b: number, t: number): number {
  const k = clamp(t)
  const r = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * k
  const g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * k
  const l = (a & 255) + ((b & 255) - (a & 255)) * k
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(l)
}
export type Tint = readonly [number, number, number]
export function tinted(c: number, t: Tint): number {
  return (Math.min(255, ((c >> 16) & 255) * t[0]) << 16) | (Math.min(255, ((c >> 8) & 255) * t[1]) << 8) | Math.min(255, (c & 255) * t[2])
}
/** A steady pseudo-random number from 0 to 1 for a place. */
export function hash(x: number, y = 0): number {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
export function noise(x: number, seed = 0): number {
  const i = Math.floor(x)
  const f = x - i
  const s = f * f * (3 - 2 * f)
  return hash(i, seed) * (1 - s) + hash(i + 1, seed) * s
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
export const dither = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16

type Hour = { at: number; sky: readonly number[]; tint: Tint; night: number }
const NIGHT = { sky: [0x0a0f2c, 0x131a45, 0x212a60, 0x343a78, 0x51508c], tint: [0.5, 0.56, 0.92] as Tint, night: 1 }
const DAWN = { sky: [0x33387c, 0x71559c, 0xc9709a, 0xf6a582, 0xffe0a6], tint: [1, 0.84, 0.84] as Tint, night: 0.15 }
const DAY = { sky: [0x3a86d2, 0x5aa8e4, 0x88c8ee, 0xb9e3ee, 0xeef6df], tint: [1, 1, 1] as Tint, night: 0 }
const DUSK = { sky: [0x2b2460, 0x693a83, 0xc24d78, 0xf6875a, 0xffd07c], tint: [1, 0.78, 0.76] as Tint, night: 0.2 }
const HOURS: readonly Hour[] = [
  { at: 0, ...NIGHT }, { at: 4.8, ...NIGHT }, { at: 6.4, ...DAWN }, { at: 8.4, ...DAY },
  { at: 16.4, ...DAY }, { at: 18.5, ...DUSK }, { at: 20.2, ...NIGHT }, { at: 24, ...NIGHT },
]
export type Light = { hour: number; sky: number[]; tint: Tint; night: number }
export function lightAt(hour: number): Light {
  const h = ((hour % 24) + 24) % 24
  const i = Math.max(0, HOURS.findIndex(k => k.at > h) - 1)
  const a = HOURS[i]!
  const b = HOURS[i + 1] ?? a
  const t = b.at > a.at ? (h - a.at) / (b.at - a.at) : 0
  const mid = (p: number, q: number) => p + (q - p) * t
  return {
    hour: h,
    sky: a.sky.map((c, n) => mix(c, b.sky[n]!, t)),
    tint: [mid(a.tint[0], b.tint[0]), mid(a.tint[1], b.tint[1]), mid(a.tint[2], b.tint[2])],
    night: mid(a.night, b.night),
  }
}
