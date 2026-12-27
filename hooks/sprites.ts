// Every animal is a picture made of letters: one letter is one pixel, a dot is empty.
export const INK: Record<string, number> = {
  // greens of the hummingbird, light to dark
  G: 0x9be36e, g: 0x55b553, d: 0x2b7a4b, C: 0x6fe3c4, c: 0x2fa08f,
  // violets and tail
  V: 0xb884e0, v: 0x8454b4, u: 0x55357f, N: 0x3a3c6e, n: 0x5d62a0,
  // throat, belly, beak, eye
  M: 0xff4f93, m: 0xc32d6d, L: 0xfff2d8, l: 0xd9bfa6, B: 0x4a4163, K: 0x15131f, W: 0xffffff,
  // wing blur
  w: 0xdcd6ff, x: 0xa9a2e0,
  // turtle
  S: 0xc79a4b, s: 0x9a6c33, O: 0x6b4526, o: 0x472d1f, H: 0x9cb35c, h: 0x6c8542, e: 0xe2c98a, E: 0xb99a5e,
  // gopher
  A: 0xc48d5e, a: 0x9b663f, y: 0x6e452d, Y: 0xecc79a, T: 0xfff8e6, P: 0xe88f86, p: 0xb7615f,
  // achoque
  Q: 0x8d8a55, q: 0x67653d, j: 0x46452d, J: 0xc9b98a, R: 0xe0645a, r: 0xa83d45,
  // frog
  F: 0x8bdc5a, f: 0x4fa647, k: 0x2f6e3d, I: 0xf3f0b0, Z: 0xffcf4a,
  // monarch
  '1': 0xff9a2e, '2': 0xd9601f, '3': 0x2a1b1f, '4': 0xfff1d6,
  // heron
  '5': 0xf4f6ff, '6': 0xb9c3df, '7': 0xf0b548, '8': 0x4a5478,
}

export type Sprite = readonly string[]

export const BIRD: Sprite = [
  '..........cC............',
  '...........cCGGG........',
  '............GGGGGg......',
  '...........gGGGWKg......',
  '...........gGGGKKdBBBBBB',
  '..........vgGGGGMm......',
  '.........vVVgGMMMm......',
  '........vVVVVLLMm.......',
  '.......uvVVVLLLl........',
  '......uuvVVLLLl.........',
  '....nNuuvvLLl...........',
  '..nNNNu..oo.............',
  '.nNN.NN.................',
  '.N..N...................',
]
export const BIRD_BLINK: Sprite = BIRD.map((row, i) => (i === 3 ? '...........gGGGGgg......' : row))
export const WINGS: readonly { x: number; y: number; rows: Sprite }[] = [
  { x: 1, y: -3, rows: ['xw........', '.xww......', '..xwww....', '...xwwwv..', '....xwwwv.', '.....xwwvv', '......xwwv', '.......xvv', '........vv'] },
  { x: -1, y: 4, rows: ['xwwwwww.....', '.xxwwwwwwvv.', '...xxwwwwwvv', '......xxxvv.'] },
  { x: 3, y: 6, rows: ['......vv', '.....wwv', '....wwwv', '...wwwv.', '..xwww..', '.xwww...', 'xxw.....'] },
  { x: -1, y: 4, rows: ['xwwwwww.....', '.xxwwwwwwvv.', '...xxwwwwwvv', '......xxxvv.'] },
]
export const BIRD_ASLEEP: Sprite = [
  '....cC......',
  '....GGGg....',
  '...GGGGGg...',
  '..gGGGKKdBB.',
  '..vVGGGGMm..',
  '.vVVVGLMMm..',
  '.vVVVVLLLl..',
  '.uvVVvLLLl..',
  '..uvvuuLl...',
  '..NNuu.oo...',
  '.NN.........',
  '.N..........',
]
export const MINI: readonly Sprite[] = [
  ['.w......', '..wGG...', '..vGKBBB', '.vVMM...', 'NNVL....', 'N.......'],
  ['....GG..', 'ww.GKBBB', '.wvVMM..', '.NVL....', 'NN......', '........'],
]

export const TURTLE: Sprite = [
  '.......ooooooo...........',
  '.....ooSSSoSSSoo.........',
  '....oSSSSsOsSSSSo........',
  '...oOsSSsOSOsSSsOo.hhhh..',
  '..oSSOssOSSSOssOSSohHHHh.',
  '..oSSSOOSSSSSOOSSSohHKWHh',
  '.osSSsOsSSSSSsOsSSohHKKHh',
  '.oOssOOOssssSOOOssohHHHHh',
  '.eEOOeeEOOOOeeEOOEhhHHhh.',
  '..eeeeEEeeeeEEeeeehhhh...',
]
export const TURTLE_LEGS: readonly Sprite[] = [
  ['...hHHh......hHHh...', '...hHHh......hHHh...', '...hhh.......hhh....'],
  ['..hHHh........hHHh..', '.hHHh..........hHHh.', '.hhh............hhh.'],
  ['...hHHh......hHHh...', '....hHHh....hHHh....', '.....hhh....hhh.....'],
]

export const GOPHER: Sprite = [
  '...yy....yy...',
  '..yAAyyyyAAy..',
  '..yAAAAAAAAy..',
  '.yAAAAAAAAAAy.',
  '.yAWKAAAAWKAy.',
  '.yAKKAPPAKKAy.',
  '.yYYYAppAYYYy.',
  '.yYYYYTTYYYYy.',
  '..yYYYTTYYYy..',
  '..yAAAYYAAAy..',
  '.yaAAYYYYAAay.',
  '.yaAYYYYYYAay.',
  '.yaAYYYYYYAay.',
  '..yaAYYYYAay..',
]

export const ACHOQUE: Sprite = [
  '....................rR..R...',
  '..................r.rR.rR...',
  '...jjqqqqqqqqqjj...rRrRr....',
  '.jjqQQQQQQQQQQQQqqqqQQQQqq..',
  'jqQQQqQQQqQQQQqQQQQQQQKWQQq.',
  '.jjqQQQQQQQQQQQQQQQQQQKKQQQq',
  '....jqJJJJJJJJJJJQQQQJJJJJq.',
  '......qq.....qq..jqJJJJJJq..',
  '.....qq.....qq.....jjjjj....',
]

export const FROG: Sprite = [
  '..kFk...kFk.',
  '.kIKFk.kIKFk',
  '.kFFFFFFFFFk',
  'kFFFFFFFFFFk',
  'kFkIIIIIIkFk',
  'kFFIIIIIIFFk',
  '.kffFFFFffk.',
  'ffkkffffkkff',
]
export const FROG_CALL: Sprite = [
  '..kFk...kFk.',
  '.kIKFk.kIKFk',
  '.kFFFFFFFFFk',
  'kFFFFFFFFFFk',
  'kFkkIIIIkkFk',
  'kFIIIIIIIIFk',
  'kIIIWWIIIIIk',
  '.kIIIIIIIIk.',
]

export const MONARCH: readonly Sprite[] = [
  ['33...33', '3113113', '3413143', '.31113.', '.32323.', '..3.3..'],
  ['...33..', '..313..', '..343..', '..313..', '..323..', '...3...'],
]

export const HERON: Sprite = [
  '......55....',
  '.....5K5777.',
  '.....55.....',
  '......55....',
  '.......5....',
  '......55....',
  '...5555.....',
  '.655555.....',
  '6655556.....',
  '86656.......',
  '....7.......',
  '....7.......',
  '....7.......',
  '...77.......',
]

export const CAST: Record<string, Sprite> = {
  hummingbird: BIRD, turtle: TURTLE, gopher: GOPHER, achoque: ACHOQUE, frog: FROG, heron: HERON, monarch: MONARCH[0]!, helper: MINI[0]!,
}
