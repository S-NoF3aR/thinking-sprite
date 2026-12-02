import { expect, test } from 'claude-code/testing'

type Args = Parameters<Parameters<typeof test>[1]>

// A store that outlives the sessions of one test, as Claude Code's does.
const start = async ($: Args[0], on: Args[1], store: Map<string, unknown>) => {
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: '/data' } }))
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('fs.exists', (_, e) => ({ value: e.path === '/data/frames' }))
  on('fs.list', () => ({ value: [{ name: '0.png', kind: 'file', mtimeMs: 1 }] }))
  on('fs.read', () => ({ value: { base64: '' } }))
  on('store.get', (_, e) => ({ value: store.get(e.key) }))
  on('store.set', (_, e) => {
    store.set(e.key, e.value)

    return { value: { isSet: true } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
}

test('/sprite remembers a hidden sprite for the next session', async ($, on) => {
  const store = new Map<string, unknown>()
  await start($, on, store)

  expect((await $.command.run({ command: 'sprite' })).text).toBe('Sprite hidden.')

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  expect((await $.command.run({ command: 'sprite' })).text).toBe('Sprite shown.')
  expect(store.get('isHidden')).toBe(false)
})
