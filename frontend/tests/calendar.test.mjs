import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from './viteTestServer.mjs'

test('calendar dates handle leap years and month boundaries without timezone shifts', async t => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false, hmr: false }, appType: 'custom' })
  t.after(() => vite.close())
  const { parseDate, dateKey, shiftMonth } = await vite.ssrLoadModule('/src/components/calendarDates.ts')
  assert.equal(parseDate('2025-02-29'), null)
  assert.equal(parseDate('invalid'), null)
  assert.equal(dateKey(parseDate('2000-02-29')), '2000-02-29')
  assert.equal(dateKey(shiftMonth(parseDate('2000-01-31'), 1)), '2000-02-29')
  assert.equal(dateKey(shiftMonth(parseDate('2025-01-31'), 1)), '2025-02-28')
  assert.equal(dateKey(shiftMonth(parseDate('2000-02-29'), 12)), '2001-02-28')
  assert.equal(dateKey(shiftMonth(parseDate('2025-12-31'), 1)), '2026-01-31')
})
