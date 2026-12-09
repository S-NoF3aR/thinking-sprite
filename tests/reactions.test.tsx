import { expect, test } from 'claude-code/testing'
import { reactionLines } from '../hooks/register'

type Args = Parameters<Parameters<typeof test>[1]>

const SPINNER = {
  plugin: 'thinking-sprite',
  component: 'Spinner',
  surface: 'terminal',
  props: { word: 'Thinking', message: null, suffix: '…', mode: 'tool-use' },
} as const

const start = async ($: Args[0], on: Args[1]) => {
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: '/data' } }))
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('fs.exists', (_, e) => ({ value: e.path === '/data/frames' }))
  on('fs.list', () => ({ value: [{ name: '0.png', kind: 'file', mtimeMs: 1 }] }))
  on('fs.read', () => ({ value: { base64: '' } }))
  on('store.get', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1_000 }))
  on('clock.every', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>engine</Text>
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
}

test('a failed command, a test run and other commands get their lines', () => {
  expect(reactionLines('ls /nope', true)).toContain('Baka, it broke!')
  expect(reactionLines('claude plugin test .', true)).toContain('Baka, it broke!')
  for (const command of ['claude plugin test .', 'npm test', 'npm run test', 'go test ./...', 'pytest -q', 'cargo test']) {
    expect(reactionLines(command, false)).toContain('Hmph, obviously.')
  }
  for (const command of ['ls', 'test -f a.txt', 'git status', 'cat tests/a.ts']) {
    expect(reactionLines(command, false)).toBeUndefined()
  }
})

test('the bubble says a failed command right away', async ($, on) => {
  on('tool.call', () => ({ result: { stdout: '', stderr: 'boom' }, isError: true }))
  await start($, on)

  await $.tool.call({ tool: 'Bash', command: 'false' })
  const ui = await $.ui.mount(SPINNER)

  const bubble = await ui.find({ type: 'Text', text: /broke|fault|did you do/ })
  expect(bubble).toBeDefined()
  await ui.unmount()
})

test('a passing command that is no test run leaves the bubble alone', async ($, on) => {
  on('tool.call', () => ({ result: { stdout: '', stderr: '' } }))
  await start($, on)

  await $.tool.call({ tool: 'Bash', command: 'ls' })
  const ui = await $.ui.mount(SPINNER)

  expect(await ui.find({ type: 'Text', text: /broke|fault|did you do|obviously|green|used to it/ })).toBeUndefined()
  await ui.unmount()
})
