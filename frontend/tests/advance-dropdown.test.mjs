import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from './viteTestServer.mjs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

test('dropdown displays the selected label and submits its name', async t => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false, hmr: false }, appType: 'custom' })
  t.after(() => vite.close())
  const { AdvanceDropdown } = await vite.ssrLoadModule('/src/components/AdvanceDropdown.tsx')
  const props = { label: 'Country', name: 'country', options: [{ name: 'IN', label: 'India' }], value: 'IN', onChange() {} }
  const html = renderToStaticMarkup(createElement(AdvanceDropdown, props))
  assert.match(html, />India</)
  assert.match(html, /name="country" value="IN"/)
  assert.match(html, /aria-expanded="false"/)
  assert.match(html, /Country/)
  const empty = renderToStaticMarkup(createElement(AdvanceDropdown, { ...props, value: '', disabled: true, error: 'Choose a country' }))
  assert.match(empty, /Select an option/)
  assert.match(empty, /disabled=""/)
  assert.match(empty, /aria-invalid="true"/)
  assert.match(empty, /Choose a country/)
})
