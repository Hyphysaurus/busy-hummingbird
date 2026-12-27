// The valley itself: who does what, and how a moment of it is painted.
import {
  ACHOQUE, BIRD, BIRD_ASLEEP, BIRD_BLINK, CAST, FROG, FROG_CALL, GOPHER, HERON, INK, MINI, MONARCH, TURTLE, TURTLE_LEGS, WINGS,
  type Sprite,
} from './sprites'
import { clamp, dither, hash, mix, noise, tinted, type Tint } from './light'
import { buildLand, depth, lamp, LAKE, layout, POND, SKY, type Land, type Layout } from './land'

export { CAST, INK }

/** What Claude can be busy with; each has an animal of its own. */
export type Act = 'read' | 'edit' | 'run' | 'web' | 'ask'
export type Mood = 'idle' | 'think' | 'done' | 'sad' | 'sleep'
export type Now = {
  acts: readonly Act[]
  mood: Mood
  /** Subagents at work. */
  helpers: number
  /** Edits made this session: one flower each. */
  blooms: number
  /** Local time, 0 to 24. */
  hour: number
}

const ACTS: readonly Act[] = ['read', 'edit', 'run', 'web', 'ask']
const PETALS = [0xff6f91, 0xffd257, 0xc58bff, 0xff9a4d, 0xfff4e0, 0x6fd3ff]
const RAINBOW = [0xff6b6b, 0xffb057, 0xffe66b, 0x7fe08a, 0x6fc3ff, 0xb48bff]
const MOST_FLOWERS = 90

export class Valley {
  private t = 0
  private now: Now = { acts: [], mood: 'idle', helpers: 0, blooms: 0, hour: 9 }
  private level: Record<Act, number> = { read: 0, edit: 0, run: 0, web: 0, ask: 0 }
  private feel = { think: 0, done: 0, sad: 0, sleep: 0, team: 0 }
  private born: number[] = []
  private bird: { x: number; y: number } | undefined
  private left = false
  private runner = 0
  private lastAct: Act | undefined
  private land: { key: string; land: Land } | undefined

  // the picture being painted
  private w = 0
  private h = 0
  private px = new Uint32Array(0)
  private inks: { key: string; map: Record<string, number> } = { key: '', map: {} }

  /** One step of time. */
  tick(now: Now): void {
    this.t += 1
    this.now = now
    for (const a of ACTS) {
      const on = now.acts.includes(a)
      this.level[a] += ((on ? 1 : 0) - this.level[a]) * (on ? 0.28 : 0.12)
    }
    this.lastAct = now.acts.at(-1)
    for (const m of ['think', 'done', 'sad', 'sleep'] as const) this.feel[m] += ((now.mood === m ? 1 : 0) - this.feel[m]) * 0.14
    this.feel.team += (now.helpers - this.feel.team) * 0.15
    const want = Math.min(MOST_FLOWERS, now.blooms)
    // flowers that were there before this drawing began are already open
    if (this.t === 1) this.born = Array.from({ length: want }, () => -99)
    while (this.born.length < want) this.born.push(this.t)
    this.born.length = want
    if (this.level.run > 0.08) this.runner += 1
    else if (this.runner % 40 !== 0) this.runner += 1
  }

  private dot(x: number, y: number, c: number, a = 1): void {
    const gx = Math.round(x)
    const gy = Math.round(y)
    if (gx < 0 || gx >= this.w || gy < 0 || gy >= this.h) return
    const i = gy * this.w + gx
    this.px[i] = a >= 1 ? c : mix(this.px[i]!, c, a)
  }

  private put(rows: Sprite, x: number, y: number, o: { flip?: boolean; alpha?: number; below?: number } = {}): void {
    const ox = Math.round(x)
    const oy = Math.round(y)
    for (let j = 0; j < rows.length; j++) {
      if (o.below !== undefined && oy + j >= o.below) break
      const row = rows[j]!
      for (let i = 0; i < row.length; i++) {
        const c = this.inks.map[row[o.flip ? row.length - 1 - i : i]!]
        if (c !== undefined) this.dot(ox + i, oy + j, c, o.alpha)
      }
    }
  }

  /** What is going on, in words: the line under the picture, and the picture's description. */
  caption(): string {
    const n = this.born.length
    const garden = n === 0 ? 'The meadow is waiting for its first flower.' : n === 1 ? 'One flower so far.' : `${n >= MOST_FLOWERS ? 'The meadow is full' : `${n} flowers so far`}.`
    if (this.now.mood === 'sleep') return `Everyone is asleep. ${garden}`
    switch (this.lastAct) {
      case 'read': return 'The achoque searches the pond: Claude is reading.'
      case 'edit': return `The gopher digs: Claude is writing. ${garden}`
      case 'run': return 'The turtle runs: so does a command.'
      case 'web': return 'The monarchs bring news from far away: Claude is on the web.'
      case 'ask': return 'The frog is calling you: Claude has a question.'
    }
    if (this.now.helpers > 0) return `${this.now.helpers} little ${this.now.helpers === 1 ? 'one is' : 'ones are'} helping out.`
    if (this.now.mood === 'think') return 'The hummingbird is thinking it over.'
    if (this.now.mood === 'done') return `Done. ${garden}`
    if (this.now.mood === 'sad') return 'A little rain. The meadow does not mind.'
    return garden
  }

  paint(w: number, h: number): Uint32Array {
    const l = layout(w, h)
    // the light moves in steps of ten minutes, the green in steps of a tenth
    const hour = Math.round(this.now.hour * 6) / 6
    const lush = Math.round((1 - Math.exp(-this.born.length / 14)) * 10) / 10
    const key = `${w}x${h}@${hour}/${lush}`
    if (this.land?.key !== key) this.land = { key, land: buildLand(l, hour, lush) }
    const land = this.land.land
    const { light } = land
    this.w = w
    this.h = h
    this.px = land.colors.slice()
    // animals keep a little more light than the land, so they read at night
    const glow = (n: number): number => Math.min(1, n * 0.8 + 0.24)
    const tint: Tint = [glow(light.tint[0]), glow(light.tint[1]), glow(light.tint[2])]
    if (this.inks.key !== `${hour}`) {
      this.inks = { key: `${hour}`, map: Object.fromEntries(Object.entries(INK).map(([k, c]) => [k, k === 'W' || k === 'K' ? c : tinted(c, tint)])) }
    }

    this.sky(l, land)
    this.lake(l, land)
    this.flowers(l, light.tint)
    // the tree stands behind the animals, so a small window never hides one
    for (let i = 0; i < this.px.length; i++) if (land.front[i]! >= 0) this.px[i] = land.front[i]!
    this.pond(l, land)
    this.shoreLife(l, land)
    this.birds(l)
    this.air(l, land)
    return this.px
  }

  private sky(l: Layout, land: Land): void {
    const { t, w } = this
    const { night, sky, tint } = land.light
    const isSky = (x: number, y: number) => x >= 0 && x < w && y >= 0 && y < l.shore && land.mask[y * w + x] === SKY
    if (night > 0.25) {
      for (let i = 0; i < w * 0.7; i++) {
        const x = Math.floor(hash(i, 200) * w)
        const y = Math.floor(hash(i, 201) ** 1.4 * l.shore)
        if (!isSky(x, y)) continue
        const shine = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.05 * (1 + hash(i, 202)) + i))
        const c = i % 5 === 0 ? 0xffe7b8 : i % 7 === 0 ? 0xb9d2ff : 0xffffff
        this.dot(x, y, c, shine * night * (hash(i, 203) * 0.6 + 0.4))
        if (i % 23 === 0 && shine > 0.8) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (isSky(x + a, y + b)) this.dot(x + a, y + b, c, 0.4 * night)
      }
    }
    // clouds: round on top, flat below, lit from above
    const pale = tinted(0xffffff, [Math.max(tint[0], 0.62), Math.max(tint[1], 0.62), Math.max(tint[2], 0.7)])
    const gloom = this.feel.sad
    for (let i = 0; i < 4 + Math.round(gloom * 5); i++) {
      const size = 5 + hash(i, 210) * 5
      const span = w + 50
      const x = ((hash(i, 211) * span + t * (0.05 + hash(i, 212) * 0.05)) % span) - 25
      const y = 6 + hash(i, 213) * (l.shore * 0.5)
      for (let dy = -Math.ceil(size); dy <= 1; dy++) for (let dx = Math.floor(-size * 2.4); dx <= size * 2.4; dx++) {
        const px = Math.round(x) + dx
        const py = Math.round(y) + dy
        if (!isSky(px, py)) continue
        const top = size * (0.4 + 0.6 * noise(dx / 5 + i * 9, 214)) * Math.sqrt(Math.max(0, 1 - (dx / (size * 2.4)) ** 2))
        if (-dy > top) continue
        const under = clamp(-dy / Math.max(1, top))
        const c = mix(mix(sky[3]!, pale, 0.35 + under * 0.65), 0x4e5672, gloom * 0.6)
        if (dy < 0 || dither(px, py) > 0.4) this.dot(px, py, c, night > 0.6 ? 0.35 : 0.88)
      }
    }
    // the volcano breathes
    for (let i = 0; i < 9; i++) {
      const age = (t * 0.12 + i * 3) % 27
      const x = l.peakX + age * 0.75 + Math.sin(i + age / 4) * 1.5
      const y = l.peakY - 1 - age * 0.55
      const r = 0.6 + age / 9
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy <= r * r && isSky(Math.round(x + dx), Math.round(y + dy))) this.dot(x + dx, y + dy, mix(pale, sky[2]!, 0.25), 0.5 * (1 - age / 27))
      }
    }
    // a good answer: a rainbow by day, falling stars by night
    if (this.feel.done > 0.03) {
      if (night < 0.6) {
        const cx = w * 0.46
        const cy = l.shore + 8
        const r = Math.min(w * 0.4, l.shore * 0.98)
        for (let y = 0; y < l.shore; y++) for (let x = 0; x < w; x++) {
          const d = Math.hypot((x - cx) * 0.86, y - cy) - r
          if (d < 0 || d >= 6) continue
          const grown = (Math.atan2(cy - y, cx - x) / Math.PI) < this.feel.done * 1.25
          if (grown) this.dot(x, y, RAINBOW[5 - Math.floor(d)]!, 0.5 * this.feel.done)
        }
      }
      if (night > 0.25) for (let i = 0; i < 5; i++) {
        const age = (t + i * 7) % 24
        const x = w * hash(i + Math.floor((t + i * 7) / 24) * 9, 220) + age * 3
        const y = 2 + 12 * hash(i, 221) + age * 1.2
        if (age < 12) for (let k = 0; k < 7; k++) if (isSky(Math.round(x - k * 2), Math.round(y - k * 0.8))) this.dot(x - k * 2, y - k * 0.8, 0xffffff, (1 - k / 7) * (1 - age / 12) * this.feel.done)
      }
    }
    // the monarchs come over the pass with news from far away
    if (this.level.web > 0.05) for (let i = 0; i < 16; i++) {
      const go = ((t * 0.011 + i / 16) % 1)
      if (go > 0.55) continue
      const x = l.peakX + 26 - go * (w * 0.55) + Math.sin(t * 0.13 + i * 2) * 3
      const y = l.shore - 26 + go * 34 + Math.sin(t * 0.2 + i) * 2.4
      this.dot(x, y, this.inks.map['1']!, this.level.web)
      if ((t + i) % 4 < 2) this.dot(x + 1, y, this.inks.map['3']!, this.level.web * 0.8)
    }
  }

  private lake(l: Layout, land: Land): void {
    const { t, w } = this
    const { light } = land
    const water = tinted(0x4f9fc4, light.tint)
    const sun = lamp(l, light.hour)
    const shine = sun.isSun ? 0xfff2c4 : 0xcfd8ff
    // the heron stands in the shallows, so it is there to be reflected
    this.put(HERON, l.pondR - 4 > w - 16 ? w - 16 : l.pondR - 4, l.shore - 11 + (t % 160 < 14 ? 1 : 0))
    const copy = this.px.slice(0, l.shore * w)
    for (let y = l.shore; y < l.ground; y++) {
      const down = y - l.shore
      const from = l.shore - 1 - Math.round(down * 2.1)
      const sway = Math.sin(down * 1.25 - t * 0.16) * (0.4 + down * 0.13)
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        if (land.mask[i] !== LAKE) continue
        const sx = clamp(Math.round(x + sway + Math.sin(x * 0.2 + t * 0.07 + down) * 0.5), 0, w - 1)
        let c = mix(copy[Math.max(0, from) * w + sx]!, water, 0.3 + down * 0.016)
        const ripple = hash((x + Math.floor(t * 0.12 + down * 7)) >> 2, y * 31 + (t >> 4))
        if (ripple > 0.93) c = mix(c, light.sky[4]!, 0.4)
        const column = Math.abs(x - sun.x) - 1.5 - down * 0.35
        if (column < 0 && hash(x >> 1, y * 7 + (t >> 2)) > 0.42) c = mix(c, shine, sun.y > l.shore - 24 ? 0.72 : 0.4)
        this.px[i] = c
      }
    }
    for (let x = 0; x < w; x++) this.dot(x, l.shore, light.sky[4]!, 0.35)
  }

  /** One flower for each edit, scattered so that neighbours are never planted in a row. */
  private flowers(l: Layout, tint: Tint): void {
    const lit = (c: number) => tinted(c, [Math.min(1, tint[0] + 0.12), Math.min(1, tint[1] + 0.12), Math.min(1, tint[2] + 0.12)])
    const order = this.born.map((at, i) => ({ at, i, y: l.bank + 3 + Math.floor(((i * 0.7548) % 1) * (l.ground - l.bank - 3)) })).sort((a, b) => a.y - b.y)
    for (const { at, i, y } of order) {
      const x = 10 + Math.floor(((i * 0.61803 + 0.21) % 1) * (l.w - 14))
      const age = clamp((this.t - at) / 14)
      const tall = 3 + Math.floor(hash(i, 300) * 4)
      const up = Math.round(tall * age)
      const lean = Math.sin(this.t * 0.06 + x * 0.15) > 0.55 ? 1 : 0
      for (let k = 0; k < up; k++) this.dot(x, y - k, lit(k === 0 ? 0x2f7443 : 0x4fa14c))
      if (tall > 4 && age > 0.6) this.dot(x + (i % 2 ? 1 : -1), y - 1, lit(0x6fc257))
      if (age < 0.55) { if (up > 0) this.dot(x, y - up, lit(0xa8e06a)); continue }
      const c = lit(PETALS[Math.floor(hash(i, 301) * PETALS.length)]!)
      const fx = x + lean
      const fy = y - up
      if (i % 3 === 0 && age === 1) {
        // a wide one
        for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1]] as const) this.dot(fx + a, fy + b, b === -1 ? mix(c, 0xffffff, 0.35) : c)
        this.dot(fx, fy, lit(0xffe27a))
      } else if (i % 3 === 1) {
        // a spire
        this.dot(fx, fy, c); this.dot(fx, fy - 1, mix(c, 0xffffff, 0.3)); this.dot(fx + 1, fy, c); if (age === 1) this.dot(fx, fy - 2, mix(c, 0xffffff, 0.5))
      } else {
        // a cup
        this.dot(fx - 1, fy - 1, c); this.dot(fx + 1, fy - 1, c); this.dot(fx, fy, c); this.dot(fx, fy - 1, mix(c, 0x000000, 0.2))
      }
    }
    // the red sage the hummingbird drinks from has always been there
    const sway = Math.round(Math.sin(this.t * 0.05) * 0.8)
    for (let k = 0; k < 21; k++) {
      const x = l.plant + (k > 10 ? sway : 0)
      const y = l.ground - k
      this.dot(x, y, lit(k % 5 === 0 ? 0x74bb58 : 0x3e8a48))
      if (k > 1 && k < 11 && k % 4 === 2) for (let j = 1; j < 5; j++) { this.dot(x + j, y - (j >> 1), lit(0x5cae50)); this.dot(x - j, y - 1 - (j >> 1), lit(0x47964a)) }
      if (k > 10 && k % 3 === 0) for (const s of [-1, 1]) { this.dot(x + s, y, lit(0xc22f56)); this.dot(x + s * 2, y, lit(0xf2496b)); this.dot(x + s * 3, y + 1, lit(0xff8f9c)) }
    }
    this.dot(l.plant + sway, l.ground - 21, lit(0xf2496b))
  }

  private pond(l: Layout, land: Land): void {
    const { t } = this
    const { tint, night } = land.light
    const top = tinted(0x6fd6cf, tint)
    const low = tinted(0x1f4f8c, [tint[0], tint[1], Math.max(tint[2], 0.8)])
    const swim = (t * 0.55) % 200
    const reach = Math.max(2, l.pondR - l.pondL - 40)
    const start = l.pondL + Math.min(6, Math.max(0, Math.floor((l.pondR - l.pondL - 28) / 2)))
    const lap = (swim < 100 ? swim : 200 - swim) / 100
    const busy = this.level.read
    const ax = start + (busy > 0.1 ? lap * reach : reach * 0.45 + Math.sin(t * 0.02) * reach * 0.35)
    const isBack = busy > 0.1 ? swim >= 100 : Math.cos(t * 0.02) < 0
    const ay = l.ground + 5 + Math.sin(t * 0.09) * 1.2
    const headX = isBack ? ax + 4 : ax + 23
    for (let x = l.pondL; x <= l.pondR; x++) {
      const d = depth(l, x)
      for (let k = 0; k <= d; k++) {
        const y = l.ground + k
        let c = mix(top, low, Math.floor((k / 17) * 6 + dither(x, y)) / 6)
        const ray = noise((x + k * 0.8) / 4 + Math.sin(t * 0.02) * 2, 401)
        if (ray > 0.62 && k < 13) c = mix(c, top, 0.35 * (1 - k / 13) * (1 - night * 0.6))
        // reading: the achoque carries a light along the bottom
        const near = Math.hypot(x - headX, (y - ay - 4) * 1.25)
        if (busy > 0.05 && near < 15) c = mix(c, 0xffe48a, Math.floor((1 - near / 15) * 5 + dither(x, y)) / 5 * 0.85 * busy)
        this.dot(x, y, c)
      }
      if (d > 0) this.dot(x, l.ground, mix(top, 0xffffff, noise(x / 3 + t * 0.06, 402) > 0.6 ? 0.75 : 0.25))
      // weed and pebbles
      if (d > 7 && hash(x, 410) > 0.8) for (let k = 0; k < 3 + hash(x, 411) * 5; k++) this.dot(x + Math.sin(t * 0.07 + k * 0.6 + x) * 0.8, l.ground + d - k, tinted(k > 3 ? 0x6fc08a : 0x3b8f74, tint))
      else if (d > 5 && hash(x, 412) > 0.72) this.dot(x, l.ground + d, tinted(hash(x, 413) > 0.5 ? 0xd6cbb4 : 0x9f98a6, tint))
    }
    // the little white fish of the lake
    for (let i = 0; i < 4; i++) {
      const speed = 0.16 + hash(i, 420) * 0.14
      const span = (l.pondR - l.pondL) - 14
      const go = (t * speed + hash(i, 421) * 400) % (span * 2)
      const isLeft = go > span
      const x = l.pondL + 7 + (isLeft ? span * 2 - go : go)
      const y = l.ground + 4 + i * 2.6 + Math.sin(t * 0.08 + i) * 0.8
      if (y - l.ground > depth(l, Math.round(x)) - 2) continue
      for (let k = 0; k < 4; k++) this.dot(x + (isLeft ? k : -k), y, tinted(k === 0 ? 0x8fa3c4 : 0xeaf3ff, tint))
      this.dot(x + (isLeft ? 4 : -4), y + (t % 6 < 3 ? -1 : 1), tinted(0xb8c8e6, tint))
    }
    // the achoque, its tail a slow wave
    const len = ACHOQUE[0]!.length
    for (let i = 0; i < len; i++) {
      const at = isBack ? len - 1 - i : i
      const wave = i < 14 ? Math.round(Math.sin(t * (0.16 + busy * 0.22) + i * 0.42) * (14 - i) * 0.13) : 0
      for (let j = 0; j < ACHOQUE.length; j++) {
        const c = this.inks.map[ACHOQUE[j]![i]!]
        const x = Math.round(ax) + at
        const y = Math.round(ay) + j + wave
        if (c !== undefined && x < this.w && land.mask[y * this.w + x] === POND) this.dot(x, y, c)
      }
    }
    for (let i = 0; i < 3 + Math.round(busy * 5); i++) {
      const go = (t * 0.22 + i * 5.3) % 15
      const x = headX + Math.sin(go + i) * 1.5 + (i % 3)
      const y = ay + 2 - go
      if (y > l.ground) this.dot(x, y, 0xe8fbff, 0.75)
      if (busy > 0.3 && i > 2) this.dot(l.pondL + 6 + hash(i + (t >> 4), 430) * (l.pondR - l.pondL - 12), l.ground + 8 + hash(i, 431) * 5, 0xffe9a3, busy * Math.abs(Math.sin(t * 0.2 + i)))
    }
    // lily pads, with the frog on the big one
    const pad = l.pondR - 17
    for (const [x, r] of [[pad + 6, 8], [l.pondL + 7, 4]] as const) for (let i = -r; i <= r; i++) {
      if (r === 4 && i === 1) continue
      this.dot(x + i, l.ground, tinted(0x79c960, tint)); if (Math.abs(i) < r) this.dot(x + i, l.ground + 1, tinted(0x3f8b50, tint))
    }
    for (const [i, c] of [[-1, 0xffa9cf], [0, 0xfff0f6], [1, 0xffa9cf]] as const) this.dot(l.pondL + 7 + i, l.ground - 1 - (i === 0 ? 1 : 0), tinted(c, tint))
    const calls = this.level.ask > 0.2
    const puffed = calls && t % 10 < 6
    const hop = this.feel.done > 0.3 ? Math.round(Math.abs(Math.sin(t * 0.35)) * 5) : 0
    this.put(puffed ? FROG_CALL : FROG, pad, l.ground - 8 - hop)
    if (!calls && (t % 46 < 3 || this.feel.sleep > 0.4)) for (const x of [2, 3, 8, 9]) this.dot(pad + x, l.ground - 7 - hop, this.inks.map['f']!)
    if (calls) for (let r = 0; r < 3; r++) {
      const wide = ((t * 0.5 + r * 5) % 15) + 5
      for (const s of [-1, 1]) for (let a = -0.7; a <= 0.7; a += 0.14) this.dot(pad + 6 + s * Math.cos(a) * wide, l.ground - 5 + Math.sin(a) * wide * 0.8, 0xffe27a, (1 - wide / 20) * this.level.ask)
    }
    // reeds at the far edge, and a dragonfly that never quite lands
    for (let i = 0; i < 6; i++) {
      const x = l.pondR - 1 + i - (i % 2)
      const tall = 9 + Math.floor(hash(i, 440) * 9)
      const bend = Math.sin(t * 0.05 + i) * 1.2
      for (let k = 0; k < tall; k++) this.dot(x + bend * (k / tall) ** 2, l.ground - k + 1, tinted(k % 4 ? 0x4f9a54 : 0x74bd62, tint))
      if (i % 2 === 0) for (let k = 0; k < 4; k++) for (const s of [0, 1]) this.dot(x + bend + s, l.ground - tall - k + 1, tinted(s ? 0x7a4a34 : 0xa56a45, tint))
    }
    const fx = l.pondR - 8 + Math.sin(t * 0.045) * 9
    const fy = l.ground - 21 + Math.sin(t * 0.11) * 3
    for (let k = 0; k < 6; k++) this.dot(fx - k, fy + (k > 3 ? 1 : 0), tinted(k === 0 ? 0x2d6f8f : 0x4ed0e0, tint))
    for (const s of t % 2 ? [-1, -2] : [1, 2]) { this.dot(fx - 1, fy + s, 0xe9fbff, 0.7); this.dot(fx - 2, fy + s, 0xe9fbff, 0.5) }
  }

  private shoreLife(l: Layout, land: Land): void {
    const { t } = this
    const { tint } = land.light
    const asleep = this.feel.sleep > 0.4
    // the turtle: Claude runs something, so the turtle runs too
    const go = this.level.run
    const room = Math.max(8, l.pondL - 36 - Math.max(0, l.turtle - 40))
    const far = Math.min(room, 44)
    const lap = (this.runner % 40) / 40
    const x = l.turtle - (lap < 0.5 ? lap * 2 : 2 - lap * 2) * Math.min(far, l.turtle - 1)
    const isLeft = lap > 0 && lap < 0.5
    const isMoving = this.runner % 40 !== 0
    const bounce = isMoving && t % 2 ? 1 : 0
    const tucked = asleep ? 3 : 0
    const legs = TURTLE_LEGS[isMoving ? 1 + (t % 2) : 0]!
    this.put(legs, x + (isLeft ? 3 : 1), l.ground - 3)
    if (tucked) this.put(TURTLE.map(r => r.slice(0, 18).padEnd(25, '.')), x, l.ground - 12, { flip: isLeft })
    else this.put(TURTLE, x, l.ground - 12 - bounce, { flip: isLeft })
    if (!asleep && !isMoving && t % 70 < 3) { this.dot(x + 20, l.ground - 7, this.inks.map['h']!); this.dot(x + 21, l.ground - 7, this.inks.map['h']!); this.dot(x + 20, l.ground - 6, this.inks.map['h']!); this.dot(x + 21, l.ground - 6, this.inks.map['h']!) }
    if (isMoving) {
      const tail = isLeft ? x + 24 : x
      const back = isLeft ? 1 : -1
      for (let i = 0; i < 10; i++) {
        const age = (t + i * 3) % 9
        this.dot(tail + back * (age * 1.7 + (i % 3)), l.ground - 1 - age * 0.45 * (i % 3), tinted(0xe8d3a6, tint), (1 - age / 9) * 0.8)
      }
      for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) this.dot(tail + back * (3 + k + ((t * 2 + i * 4) % 5)), l.ground - 10 + i * 3, 0xffffff, 0.35 * go * (1 - k / 6))
    }

    // the gopher: it digs when Claude writes, and something grows
    const dig = this.level.edit
    const peek = asleep ? 0 : 7 + (t % 120 < 22 ? 2 : 0)
    const up = Math.round(peek + (14 - peek) * dig + (dig > 0.6 ? Math.sin(t * 0.9) * 1.3 : 0))
    if (asleep) {
      // curled up on its seeds
      this.put(GOPHER.slice(0, 8), l.hole - 1, l.ground + 7)
      for (const [a, b] of [[4, 11], [3, 12], [9, 11], [10, 12]] as const) this.dot(l.hole - 1 + a, l.ground + b, this.inks.map['y']!)
      for (const i of [4, 9]) this.dot(l.hole - 1 + i - 1, l.ground + 11, this.inks.map['A']!)
    } else this.put(GOPHER, l.hole, l.ground - up + 1, { below: l.ground + 2 })
    for (let i = -7; i <= 7; i++) {
      const lump = Math.max(0, 2 - Math.abs(Math.abs(i) - 6))
      for (let k = 0; k <= lump; k++) if (Math.abs(i) > 4) this.dot(l.hole + 7 + i, l.ground - k + 1, tinted(k === lump ? 0xb57c50 : 0x80523a, tint))
    }
    if (dig > 0.15) for (let i = 0; i < 14; i++) {
      const age = (t * 0.9 + i * 1.7) % 13
      const side = i % 2 ? 1 : -1
      this.dot(l.hole + 7 + side * (5 + age * (0.4 + hash(i, 500) * 0.9)), l.ground - age * (2.1 - hash(i, 501) * 0.6) + age * age * 0.15, tinted(i % 3 ? 0x9c6644 : 0xd9a86f, tint), dig)
    }
  }

  private birds(l: Layout): void {
    const { t } = this
    // the monarchs that made it across, close enough to see
    const web = this.level.web
    if (web > 0.05) for (let i = 0; i < 7; i++) {
      const a = t * 0.045 + i * 0.9
      this.put(MONARCH[(t + i) % 4 < 2 ? 0 : 1]!, l.mid - 6 + Math.cos(a) * (l.w * 0.23 + i * 2) + Math.sin(t * 0.1 + i) * 3, l.ground - 30 + Math.sin(a * 1.7) * 13 - i, { alpha: Math.min(1, web * 1.4) })
    }

    const asleep = this.feel.sleep > 0.4
    if (asleep) {
      const bob = Math.sin(t * 0.06) > 0.5 ? 1 : 0
      this.put(BIRD_ASLEEP, l.perchX, l.perchY - 10 + bob)
      const Zs = ['zzz', '..z', '.z.', 'zzz']
      for (let i = 0; i < 2; i++) {
        const rise = (t * 0.12 + i * 7) % 14
        Zs.forEach((row, j) => [...row].forEach((ch, k) => { if (ch === 'z') this.dot(l.perchX + 14 + rise * 0.8 + k, l.perchY - 10 - rise + j, 0xe6e2ff, 1 - rise / 14) }))
      }
      this.bird = { x: l.perchX, y: l.perchY - 12 }
      return
    }

    // the hummingbird visits whoever is busy
    let goal = { x: l.plant - 27, y: l.ground - 22 }
    if (this.feel.sad > 0.5) goal = { x: l.perchX - 4, y: l.perchY + 5 }
    else if (this.lastAct === 'read') goal = { x: l.pondMid - 26, y: l.ground - 21 }
    else if (this.lastAct === 'edit') goal = { x: l.hole + 14, y: l.ground - 27 }
    else if (this.lastAct === 'run') goal = { x: l.turtle - 6, y: l.ground - 33 }
    else if (this.lastAct === 'web') goal = { x: l.mid - 18, y: l.shore - 13 }
    else if (this.lastAct === 'ask') goal = { x: l.pondR - 45, y: l.ground - 22 }
    else if (this.feel.think > 0.4 || this.now.helpers > 0) goal = { x: l.mid - 16 + Math.sin(t * 0.03) * 12, y: l.shore - 4 + Math.sin(t * 0.06) * 3 }
    else if (this.feel.done > 0.3) {
      const a = t * 0.22
      goal = { x: l.mid - 12 + Math.sin(a) * 22, y: l.shore - 6 + Math.sin(a * 2) * 9 }
    }
    goal.x = clamp(goal.x, -2, l.w - 25)
    const b = this.bird ?? goal
    const dx = goal.x - b.x
    this.bird = { x: b.x + dx * 0.16, y: b.y + (goal.y - b.y) * 0.16 }
    if (Math.abs(dx) > 5) this.left = dx < 0
    else if (Math.abs(dx) < 1.5) this.left = this.lastAct === 'edit'
    const { x } = this.bird
    const y = this.bird.y + Math.sin(t * 0.28) * 1.1
    const flip = this.left
    const wing = WINGS[t % 4]!
    const wide = BIRD[0]!.length
    const wx = flip ? wide - wing.x - wing.rows[0]!.length : wing.x
    this.put(wing.rows, x + wx + (flip ? 3 : -3), y + wing.y - 1, { flip, alpha: 0.35 })
    this.put(t % 52 < 3 ? BIRD_BLINK : BIRD, x, y, { flip })
    this.put(wing.rows, x + wx, y + wing.y, { flip, alpha: 0.82 })

    // each subagent is a small one of its own kind
    const team = Math.min(5, Math.ceil(this.feel.team - 0.2))
    for (let i = 0; i < team; i++) {
      const a = t * 0.07 + (i / team) * Math.PI * 2
      const px = clamp(x + 8 + Math.cos(a) * (20 + i * 3), 0, l.w - 9)
      this.put(MINI[(t + i) % 2]!, px, clamp(y + 3 + Math.sin(a) * 13, 1, l.ground - 8), { flip: Math.sin(a) > 0 })
    }
  }

  private air(l: Layout, land: Land): void {
    const { t, w } = this
    const { night } = land.light
    // fireflies after dark; pollen in the sun while Claude thinks
    const glow = Math.max(night, this.feel.think)
    if (glow > 0.2) for (let i = 0; i < 9 + this.feel.think * 16; i++) {
      const x = ((hash(i, 600) * w + Math.sin(t * 0.021 * (1 + hash(i, 601)) + i) * 9) + w) % w
      const y = l.ground - 2 - hash(i, 602) * 20 - Math.abs(Math.sin(t * 0.015 + i * 2)) * (8 + this.feel.think * 16)
      const on = clamp(Math.sin(t * 0.13 + i * 2.3) * 1.4)
      if (on <= 0) continue
      const c = i % 4 === 3 ? 0xb9ffd0 : 0xffef8a
      this.dot(x, y, c, on * glow)
      if (night > 0.4) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) this.dot(x + a, y + b, c, on * 0.28)
    }
    if (this.feel.done > 0.05) for (let i = 0; i < 26; i++) {
      const y = (hash(i, 610) * l.ground + t * (0.5 + hash(i, 611) * 0.5)) % l.ground
      this.dot((hash(i, 612) * w + Math.sin(t * 0.09 + i) * 5 + t * 0.25) % w, y, PETALS[i % PETALS.length]!, this.feel.done)
    }
    // something went wrong: rain, which the meadow does not mind
    if (this.feel.sad > 0.05) {
      for (let i = 0; i < this.px.length; i++) this.px[i] = mix(this.px[i]!, 0x35405f, 0.32 * this.feel.sad)
      for (let i = 0; i < w * 0.55; i++) {
        const y = (hash(i, 620) * l.ground + t * (4 + hash(i, 621) * 2)) % l.ground
        const x = (hash(i, 622) * w * 1.3 - y * 0.25 + w) % w
        for (let k = 0; k < 3; k++) this.dot(x + k * 0.25, y - k, 0xbfd8ff, 0.5 * this.feel.sad)
        if (y > l.ground - 5) this.dot(x + 1, l.ground - 1, 0xe2f0ff, 0.6 * this.feel.sad)
      }
    }
  }
}
