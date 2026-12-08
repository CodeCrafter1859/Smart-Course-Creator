import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from './viteTestServer.mjs'

test('toast lifecycle supports variants, deduplication, pause, and animated dismissal', async t => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false, hmr: false }, appType: 'custom' })
  t.after(() => vite.close())
  const { toast, toastStore } = await vite.ssrLoadModule('/src/components/toastStore.ts')
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  let updates = 0
  const unsubscribe = toastStore.subscribe(() => updates++)
  const id = toast.success('Saved', { duration: 1000 })
  assert.equal(toast.success('Saved'), id)
  toast.error('Failed')
  toast.warning('Session expired')
  toast.info('No changes')
  assert.deepEqual(toastStore.getSnapshot().map(item => item.variant), ['success', 'error', 'warning', 'info'])
  toastStore.pause(id)
  t.mock.timers.tick(1500)
  assert.equal(toastStore.getSnapshot()[0].closing, false)
  toastStore.resume(id)
  t.mock.timers.tick(1000)
  assert.equal(toastStore.getSnapshot()[0].closing, true)
  t.mock.timers.tick(200)
  assert.equal(toastStore.getSnapshot().some(item => item.id === id), false)
  toast.dismiss()
  t.mock.timers.tick(200)
  assert.equal(toastStore.getSnapshot().length, 0)
  assert.ok(updates > 4)
  unsubscribe()
})
