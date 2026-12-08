import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from './viteTestServer.mjs'

test('dropdown fits narrow viewports and flips above when space below is limited', async t => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false, hmr: false }, appType: 'custom' })
  t.after(() => vite.close())
  const { dropdownPlacement } = await vite.ssrLoadModule('/src/components/dropdownPlacement.ts')
  const viewport = { left: 0, top: 0, width: 375, height: 667 }
  const below = dropdownPlacement({ left: 20, top: 100, bottom: 144, width: 335 }, viewport)
  assert.equal(below.top, 150)
  assert.equal(below.width, 335)
  const short = dropdownPlacement({ left: 20, top: 350, bottom: 394, width: 335 }, viewport, 205)
  assert.equal(short.maxHeight, 205)
  assert.equal(short.top, 400)
  const shortAbove = dropdownPlacement({ left: 20, top: 570, bottom: 614, width: 335 }, viewport, 249)
  assert.equal(shortAbove.maxHeight, 249)
  assert.equal(shortAbove.top, 315)
  const above = dropdownPlacement({ left: 250, top: 570, bottom: 614, width: 200 }, viewport)
  assert.ok(above.top + above.maxHeight <= 564)
  assert.ok(above.left + above.width <= 367)
  const keyboard = dropdownPlacement({ left: 10, top: 250, bottom: 294, width: 500 }, { ...viewport, top: 120, height: 260 })
  assert.ok(keyboard.top >= 128)
  assert.ok(keyboard.top + keyboard.maxHeight <= 372)
  assert.ok(keyboard.width <= 359)
})
