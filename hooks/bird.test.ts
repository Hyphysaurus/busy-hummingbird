import { expect, mock, test } from 'claude-code/testing'

const BAND = { hasSurvey: false, isWorking: false, isCollapsed: false, maxRows: 30, bodyColumns: 100, scroll: { offset: 0, bodyRows: 30 }, view: {} }
const PANE = (bodyColumns: number, bodyRows: number) => ({
  plugin: 'busy-hummingbird', component: 'Pane', requestId: 'valley',
  props: { title: 'The valley', isFocused: false, bodyColumns, placement: 'dock', scroll: { offset: 0, bodyRows }, view: {} },
}) as const

test('the bird draws above the prompt', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {} }))

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'ls' })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ plugin: 'busy-hummingbird', surface, component: 'AbovePrompt', props: BAND })
    const found = await ui.find({ type: surface === 'terminal' ? 'Raster' : 'Svg' })
    expect(found === undefined).toBe(false)
    await ui.unmount()
  }
})

test('the valley draws in every app and at every size, and an edit plants a flower', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', (_, e) => (e.tool === 'Write' ? { result: {}, isError: true } : { result: {} }))

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) for (const [w, h] of [[30, 6], [72, 48], [120, 46], [240, 90]] as const) {
    const ui = await $.ui.mount({ ...PANE(w, h), surface })
    expect((await ui.find({ type: surface === 'terminal' ? 'Raster' : 'Svg' })) === undefined).toBe(false)
    await ui.unmount()
  }

  // one edit that works, one that does not
  await $.tool.call({ tool: 'Edit', file_path: '/a', old_string: 'a', new_string: 'b' })
  await $.tool.call({ tool: 'Write', file_path: '/a', content: 'b' })
  await clock.advance(3000)
  const ui = await $.ui.mount({ ...PANE(100, 48), surface: 'desktop' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('One flower so far.')
  await ui.unmount()
})
