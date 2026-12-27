export type Mood = 'idle' | 'think' | 'read' | 'edit' | 'run' | 'web' | 'team' | 'done' | 'sad' | 'sleep'
export const WIDTH = 60
export const HEIGHT = 14
export type Grid = (number | null)[][]

const COLORS: Record<string, number> = {
  G: 0x8fd672, g: 0x4f9e48, P: 0xa06cc0, p: 0x5b3a86, N: 0x3d3f66, W: 0xfbf6e6, K: 0x17151f,
  B: 0xd9a441, c: 0x5cc4a4, w: 0xbfe9ff, f: 0xff6f9c, y: 0xffd34d, s: 0x4a8f3c, b: 0x8a5a33,
  z: 0xaab4d8, a: 0x9fd8ff, o: 0xe8edf5,
}

const BODY = [
  '.......c.c......',
  '.......cGGG.....',
  '......GGGWWG....',
  '......GGGWKGBBBB',
  '..NN.NNPPGGG....',
  '...NNNPPPPP.....',
  '....NNPPPPp.....',
  '..NN..pppp......',
  '.NN.............',
]
const ASLEEP = BODY.map((row, i) => (i === 2 ? '......GGGGGG....' : i === 3 ? '......GGGKKGBBBB' : row))
const WINGS = [
  { x: 2, y: -2, rows: ['ww....', '.www..', '..wwww', '....ww'] },
  { x: 3, y: 3, rows: ['...ww', '..ww.', '.ww..'] },
  { x: 2, y: 5, rows: ['....ww', '..www.', 'www...'] },
]
const MINI = ['...GW.', 'w.GGKBB', '.wPPG.', 'NNPp..']
const FLOWER = ['.f.f.', 'ffyff', '.fff.', '..s..', 's.s..', '.ss..', '..s..']

function draw(grid: Grid, rows: string[], x: number, y: number) {
  rows.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      const color = COLORS[row[dx]!]
      const gy = Math.round(y) + dy
      const gx = Math.round(x) + dx
      if (color !== undefined && gy >= 0 && gy < HEIGHT && gx >= 0 && gx < WIDTH) grid[gy]![gx] = color
    }
  })
}
const dot = (grid: Grid, x: number, y: number, key: string) => draw(grid, [key], x, y)

export function compose(mood: Mood, frame: number, helpers: number): Grid {
  const grid: Grid = Array.from({ length: HEIGHT }, () => Array<number | null>(WIDTH).fill(null))
  const bob = [0, 0, 1, 1][Math.floor(frame / 2) % 4]!
  const beat = mood === 'run' ? frame % 3 : [0, 1, 2, 1][frame % 4]!
  let x = 30
  let y = 2 + bob

  if (mood === 'read') x = 37 + ([0, 1, 1, 0][Math.floor(frame / 3) % 4] as number)
  if (mood === 'done') {
    const t = (Math.min(frame, 20) / 20) * Math.PI * 2
    x = 30 + Math.sin(t) * 9
    y = 3 - (1 - Math.cos(t)) * 1.5
  }
  if (mood === 'sad') y = 4
  if (mood === 'sleep') { x = 30; y = 3 }

  // the flower stays put; it is what the bird reads from
  if (mood === 'idle' || mood === 'read' || mood === 'done' || mood === 'think') draw(grid, FLOWER, 52, 6)
  if (mood === 'sleep') draw(grid, ['bbbbbbbbbbbbbbbbbbbbbb', '......b........ss'], 26, 12)

  if (mood === 'web') for (let i = 0; i < 3; i++) draw(grid, ['..ooo...', 'ooooooo.', '.ooooooo'], (((i * 23 - frame) % 70) + 70) % 70 - 8, [0, 10, 4][i]!)
  draw(grid, mood === 'sleep' ? ASLEEP : BODY, x, y)
  if (mood === 'sleep') draw(grid, ['wwww..', '..wwww'], x + 4, y + 5)
  else {
    const wing = WINGS[beat]!
    draw(grid, wing.rows, x + wing.x, y + wing.y)
  }

  if (mood === 'think') {
    const lit = Math.floor(frame / 3) % 4
    if (lit > 0) dot(grid, x + 14, y + 1, 'o')
    if (lit > 1) draw(grid, ['oo'], x + 16, y - 1)
    if (lit > 2) draw(grid, ['ooo', 'ooo'], x + 19, y - 2)
  }
  if (mood === 'edit') {
    draw(grid, ['bbbbb', '....s'], x + 14, y + 4)
    draw(grid, ['b.......b', 'bbbbbbbbb', '.bbbbbbb.'], 50, 10)
    if (frame % 6 < 3) draw(grid, ['.b..b'], 52, 9)
  }
  if (mood === 'run') for (let i = 0; i < 5; i++) draw(grid, ['oooo'], (((i * 13 - frame * 4) % 34) + 34) % 34 - 4, 2 + ((i * 5) % 10))
  if (mood === 'done') for (let i = 0; i < 6; i++) if ((frame + i) % 4 < 2) dot(grid, 28 + ((i * 11) % 30), 1 + ((i * 7) % 11), 'y')
  if (mood === 'sad') for (let i = 0; i < 3; i++) dot(grid, x + 2 + i * 6, (frame + i * 3) % 7, 'a')
  if (mood === 'sleep') for (let i = 0; i < 2; i++) {
    const rise = (Math.floor(frame / 3) + i * 3) % 6
    draw(grid, ['zzz', '.z.', 'zzz'], x + 17 + rise, y + 3 - rise)
  }

  // one little helper for each subagent at work
  for (let i = 0; i < Math.min(helpers, 4); i++) {
    draw(grid, MINI, 1 + i * 7, 4 + ((Math.floor(frame / 2) + i) % 2) + (i % 2) * 3)
  }

  return grid
}

/** Two pixels to a terminal cell, as the engine's Raster wants them. */
export function cells(grid: Grid): string {
  const DEFAULT = 0x01000000
  const words = new Uint32Array(WIDTH * (HEIGHT / 2) * 3)
  let at = 0
  for (let y = 0; y < HEIGHT; y += 2) {
    for (let x = 0; x < WIDTH; x++) {
      const top = grid[y]![x]!
      const low = grid[y + 1]![x]!
      if (top === null && low === null) words.set([0x20, DEFAULT, DEFAULT], at)
      else if (top === null) words.set([0x2584, low!, DEFAULT], at)
      else words.set([0x2580, top, low ?? DEFAULT], at)
      at += 3
    }
  }
  return (new Uint8Array(words.buffer) as Uint8Array & { toBase64(): string }).toBase64()
}

export function svg(grid: Grid): string {
  let rects = ''
  grid.forEach((row, y) => row.forEach((color, x) => {
    if (color !== null) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="#${color.toString(16).padStart(6, '0')}"/>`
  }))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" shape-rendering="crispEdges">${rects}</svg>`
}
