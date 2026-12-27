// Turning a painted picture into what each app can show.
const SOFT = 0xf0f0f0

/** Two pixels to a terminal cell, as the engine's Raster wants them; rounded, since a terminal shows 1,024 color pairs at once. */
export function toCells(px: Uint32Array, w: number, h: number): string {
  const rows = h >> 1
  const words = new Uint32Array(w * rows * 3)
  let at = 0
  for (let y = 0; y < rows; y++) for (let x = 0; x < w; x++) {
    const top = soften(px[y * 2 * w + x]!)
    const low = soften(px[(y * 2 + 1) * w + x]!)
    words[at++] = 0x2580
    words[at++] = top
    words[at++] = low
  }
  return (new Uint8Array(words.buffer) as Uint8Array & { toBase64(): string }).toBase64()
}
export const soften = (c: number) => (c & SOFT) | ((c & SOFT) >>> 4)

/** One path per color, each row a run, so a full scene stays small. */
export function toSvg(px: Uint32Array, w: number, h: number, step = 0xf0f0f0): string {
  const paths = new Map<number, string>()
  for (let y = 0; y < h; y++) {
    let x = 0
    while (x < w) {
      const c = px[y * w + x]! & step
      let end = x + 1
      while (end < w && (px[y * w + end]! & step) === c) end++
      paths.set(c, `${paths.get(c) ?? ''}M${x} ${y}h${end - x}`)
      x = end
    }
  }
  const lift = (~step & 0xffffff) >>> 1 & 0x7f7f7f
  let body = ''
  for (const [c, d] of paths) body += `<path stroke="#${(c + lift).toString(16).padStart(6, '0')}" d="${d}"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -.5 ${w} ${h}" shape-rendering="crispEdges">${body}</svg>`
}
