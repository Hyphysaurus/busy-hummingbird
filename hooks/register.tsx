import type { Register } from 'claude-code'

import { cells, compose, svg, HEIGHT, WIDTH, type Mood } from './art'
import { toCells, toSvg } from './draw'
import { clamp } from './light'
import { Valley, type Act, type Now } from './scene'

const PANE = 'valley'
const BLOOMS = { plugin: 'busy-hummingbird', key: 'blooms' } as const
const HOUR = { plugin: 'busy-hummingbird', key: 'hour' } as const
const HOURS: Record<string, number> = { dawn: 6.4, day: 11, dusk: 18.4, night: 22.5, auto: -1 }

const TICK = 180
const DONE_MS = 4000
const LINGER_MS = 2200
const SLEEP_MS = 5 * 60 * 1000

// Only the NAME of a tool is looked at, and whether an edit worked: never its input, its output or any text.
function moodFor(tool: string): Mood {
  if (tool === 'Agent' || tool === 'Task') return 'team'
  if (tool === 'Read' || tool === 'Grep' || tool === 'Glob') return 'read'
  if (tool === 'Edit' || tool === 'Write' || tool === 'NotebookEdit') return 'edit'
  if (tool === 'WebSearch' || tool === 'WebFetch') return 'web'
  return 'run'
}

/** The valley's animal for a tool; the rest of the tools are the turtle's. */
function actFor(tool: string): Act | undefined {
  if (tool === 'AskUserQuestion' || tool === 'ExitPlanMode') return 'ask'
  const mood = moodFor(tool)
  return mood === 'read' || mood === 'edit' || mood === 'web' || mood === 'run' ? mood : undefined
}

export const register: Register = on => {
  const valley = new Valley()
  const acts = new Map<string, Act>()
  let seat: { surface: string; w: number; h: number; tall: number } | undefined
  let blooms = 0
  let caption = ''
  let fixedHour = -1

  let base: Mood = 'idle'
  let since = 0
  let now = 0
  let tick = 0
  let frame = 0
  let shownMood: Mood = 'idle'
  let isHidden = false
  let isTicking = false
  const running = new Map<string, Mood>()
  const helpers = new Set<string>()

  const mood = (): Mood => {
    const doing = [...running.values()].at(-1)
    if (doing !== undefined) return doing
    if (base === 'think') return helpers.size > 0 ? 'team' : 'think'
    if ((base === 'done' || base === 'sad') && now - since < DONE_MS) return base
    if (helpers.size > 0) return 'team'
    return now - since > SLEEP_MS ? 'sleep' : 'idle'
  }
  const scene = (): Now => {
    const m = mood()
    const local = new Date(now)
    return {
      // a quick call still gets its moment: see LINGER_MS
      acts: [...new Set(acts.values())],
      mood: m === 'done' || m === 'sad' || m === 'sleep' ? m : base === 'think' ? 'think' : 'idle',
      helpers: helpers.size,
      blooms,
      hour: fixedHour >= 0 ? fixedHour : local.getHours() + local.getMinutes() / 60,
    }
  }
  /** The picture, cut from the top where the seat is lower than the valley. */
  const picture = (w: number, h: number, tall: number) => valley.paint(w, tall).slice((tall - h) * w)
  const rest = (next: Mood, at: number) => { base = next; since = at; now = at }

  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'bird', description: 'Hide or show the hummingbird' })
    await $.command.register({ name: 'valley', description: 'Open the valley: a pixel scene of what Claude is doing', argumentHint: '[dawn|day|dusk|night|auto|close]' })
    isHidden = (await $.store.get('isHidden')) === true
    blooms = (await $.state.get(BLOOMS)).value ?? 0
    fixedHour = (await $.state.get(HOUR)).value ?? -1
    rest('idle', await $.clock.now())
    if (!isTicking) {
      isTicking = true
      $.clock.every(TICK, () => {
        now += TICK
        tick += 1
        const current = mood()
        if (seat !== undefined) {
          valley.tick(scene())
          // a terminal is repainted in place; other apps redraw a whole picture, so less often
          if (seat.surface === 'terminal') {
            const said = valley.caption()
            if (said !== caption) { caption = said; $.ui.invalidate('ui.render') }
            else void $.ui.blit({ requestId: PANE, key: PANE, cells: toCells(picture(seat.w, seat.h, seat.tall), seat.w, seat.h) }).catch(() => {})
          } else if (tick % (acts.size > 0 || current === 'done' ? 2 : 4) === 0) $.ui.invalidate('ui.render')
          return
        }
        if (current !== shownMood) { shownMood = current; frame = 0 }
        // a resting bird redraws less often
        else if (current === 'sleep' && tick % 4 !== 0) return
        else if (current === 'idle' && tick % 2 !== 0) return
        frame += 1
        if (!isHidden) $.ui.invalidate('ui.render')
      })
    }
    return next(e)
  })

  on('command.run', { command: 'bird' }, async $ => {
    isHidden = !isHidden
    await $.store.set('isHidden', isHidden)
    $.ui.invalidate('ui.render')
    return { text: isHidden ? 'The hummingbird flew off. /bird brings it back.' : 'The hummingbird is back.' }
  })

  on('command.run', { command: 'valley' }, async ($, e) => {
    const word = e.args.trim().toLowerCase()
    if (word === 'close') {
      await $.ui.close({ id: PANE })
      return { text: 'The valley is closed. /valley opens it again.' }
    }
    if (word !== '' && HOURS[word] === undefined) return { text: 'Try /valley, or /valley with dawn, day, dusk, night, auto or close.' }
    if (word !== '') {
      fixedHour = HOURS[word]!
      await $.state.set(HOUR, fixedHour)
    }
    const opened = await $.ui.open({ id: PANE, title: 'The valley', columns: 120, rows: 46 })
    return { text: opened.isPlaced ? 'The valley is open. Each edit plants a flower. /valley close shuts it.' : `The valley could not open here: ${opened.reason}` }
  })

  on('ui.close', async ($, e, next) => {
    const closed = await next(e)
    if (e.id === PANE) seat = undefined
    return closed
  })

  on('prompt.submit', async ($, e, next) => {
    rest('think', await $.clock.now())
    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    rest('think', await $.clock.now())
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const isMain = e.agentId === undefined
    const act = isMain ? actFor(e.tool) : undefined
    if (isMain) running.set(e.tool_use_id, moodFor(e.tool))
    if (act !== undefined) acts.set(e.tool_use_id, act)
    try {
      const ran = await next(e)
      if (moodFor(e.tool) === 'edit' && ran.deny === undefined && ran.isError !== true) {
        blooms += 1
        await $.state.set(BLOOMS, blooms)
      }
      return ran
    } finally {
      running.delete(e.tool_use_id)
      // most calls end in a blink: let the animal finish what it was doing
      if (act !== undefined) $.clock.after(LINGER_MS, () => { acts.delete(e.tool_use_id) })
    }
  })

  on('agent.spawn', async ($, e, next) => {
    const started = await next(e)
    if (started.agentId !== undefined) helpers.add(started.agentId)
    return started
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId !== undefined) helpers.delete(e.agentId)
    else {
      running.clear()
      acts.clear()
      rest(e.reason === 'answer' ? 'done' : 'sad', await $.clock.now())
    }
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const rows = HEIGHT / 2
    if (isHidden || seat !== undefined || e.props.hasSurvey || e.props.maxRows < rows + 2) return next(e)
    const grid = compose(mood(), frame, helpers.size)
    const below = await next(e)

    if (e.surface === 'terminal') {
      const { Box, Raster } = $.ui.resolve(e)
      return (
        <Box flexDirection="column">
          <Box justifyContent="flex-end">
            <Raster key="bird" columns={WIDTH} rows={rows} cells={cells(grid)} />
          </Box>
          {below}
        </Box>
      )
    }

    const { Box, Svg } = $.ui.resolve(e)
    return (
      <Box flexDirection="column">
        <Box justifyContent="flex-end">
          <Svg source={svg(grid)} alt={`Hummingbird: ${mood()}`} width={WIDTH * 3} height={HEIGHT * 3} />
        </Box>
        {below}
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const isTerminal = e.surface === 'terminal'
    const w = clamp(Math.floor(e.props.bodyColumns), 40, isTerminal ? 200 : 160)
    const room = Math.max(8, Math.floor(e.props.scroll.bodyRows) - 1)
    // not `h`: that is what draws an element
    const high = isTerminal ? Math.min(room, 60) * 2 : Math.round(clamp(w * 0.62, 72, 100))
    const wasClosed = seat === undefined
    seat = { surface: e.surface, w, h: high, tall: Math.max(high, 60) }
    if (wasClosed) valley.tick(scene())
    const px = picture(w, high, seat.tall)
    const words = valley.caption()

    if (e.surface === 'terminal') {
      const { Box, Raster, Text } = $.ui.resolve(e)
      return (
        <Box flexDirection="column">
          <Raster key={PANE} columns={w} rows={high / 2} cells={toCells(px, w, high)} />
          <Text dimColor wrap="truncate">{words}</Text>
        </Box>
      )
    }

    const { Box, Svg, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="column" gap={1}>
        <Svg source={toSvg(px, w, high)} alt={`A pixel valley with a volcano, a lake and animals. ${words}`} />
        <Text dimColor>{words}</Text>
      </Box>
    )
  })
}
