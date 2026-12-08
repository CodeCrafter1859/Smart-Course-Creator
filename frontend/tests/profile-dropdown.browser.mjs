// Real Chrome smoke test, without an additional browser automation dependency.
// Run: node tests/profile-dropdown.browser.mjs (CHROME_PATH can override the executable).
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from './viteTestServer.mjs'

const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
const browserDir = await mkdtemp(join(tmpdir(), 'profile-dropdown-'))
const vite = await createServer({ server: { host: '127.0.0.1', port: 0 }, plugins: [{
  name: 'profile-dropdown-fixture',
  configureServer(server) {
    server.middlewares.use('/__dropdown_test', async (_req, res) => {
      res.setHeader('Content-Type', 'text/html')
      res.end(await server.transformIndexHtml('/__dropdown_test', '<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div><script type="module" src="/tests/fixtures/profile-dropdown.tsx"></script></body></html>'))
    })
  },
}] })
await vite.listen()
const chrome = spawn(process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${browserDir}`, 'about:blank',
], { windowsHide: true, stdio: 'ignore' })
let socket
try {
  let port
  for (let attempt = 0; attempt < 100 && !port; attempt++) {
    try { port = (await readFile(join(browserDir, 'DevToolsActivePort'), 'utf8')).split('\n')[0] } catch { await pause(100) }
  }
  assert.ok(port, 'Chrome debugging port must be available')
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl)
  await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }))
  let sequence = 0
  const pending = new Map()
  socket.addEventListener('message', event => {
    const result = JSON.parse(event.data)
    if (result.id) { pending.get(result.id)?.(result); pending.delete(result.id) }
  })
  async function command(method, params = {}) {
    const id = ++sequence
    const result = new Promise(resolve => pending.set(id, resolve))
    socket.send(JSON.stringify({ id, method, params }))
    const response = await result
    assert.ok(!response.error, JSON.stringify(response.error))
    return response.result
  }
  async function evaluate(expression) {
    const result = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    assert.ok(!result.exceptionDetails, JSON.stringify(result.exceptionDetails))
    return result.result.value
  }
  async function until(expression) {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (await evaluate(expression)) return
      await pause(100)
    }
    assert.fail(`Timed out: ${expression}. Focus: ${await evaluate('document.activeElement?.outerHTML')}. Calendar target: ${await evaluate('Array.from(document.querySelectorAll("[data-date]")).find(el => el.tabIndex === 0)?.outerHTML')}`)
  }
  async function key(key, code = key) {
    const virtualKeys = { Enter: 13, Escape: 27, Tab: 9, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 }
    await command('Input.dispatchKeyEvent', { type: 'keyDown', key, code, text: key === 'Enter' ? '\r' : undefined, windowsVirtualKeyCode: virtualKeys[key] ?? 0 })
    await command('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: virtualKeys[key] ?? 0 })
  }
  await command('Emulation.setFocusEmulationEnabled', { enabled: true })
  for (const [width, height, dark] of [[375, 667, false], [768, 1024, true], [1440, 900, false], [667, 375, true]]) {
    await command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    await command('Page.navigate', { url: `${vite.resolvedUrls.local[0]}__dropdown_test` })
    await until("!!document.querySelector('#profile-country')")
    await evaluate(`document.documentElement.classList.toggle('dark', ${dark}); document.querySelector('#profile-date_of_birth').scrollIntoView({block:'center'}); document.querySelector('#profile-date_of_birth').click()`)
    await until("!!document.activeElement?.dataset.date")
    const calendarBounds = await evaluate("(() => { const r = document.querySelector('[popover]').getBoundingClientRect(); return { left:r.left, top:r.top, right:r.right, bottom:r.bottom }; })()")
    assert.ok(calendarBounds.left >= 0 && calendarBounds.top >= 0 && calendarBounds.right <= width && calendarBounds.bottom <= height, JSON.stringify(calendarBounds))
    assert.equal(await evaluate("document.querySelector('[aria-label=\"Next month\"]').disabled"), true)
    await evaluate("(() => { const s = document.querySelector('select[aria-label=Year]'); s.value='2000'; s.dispatchEvent(new Event('change', {bubbles:true})); })()")
    await until("document.querySelector('select[aria-label=Year]').value === '2000'")
    await evaluate("(() => { const s = document.querySelector('select[aria-label=Month]'); s.value='1'; s.dispatchEvent(new Event('change', {bubbles:true})); })()")
    await until("!!document.querySelector('[data-date=\"2000-02-29\"]')")
    await evaluate("document.querySelector('[data-date=\"2000-02-29\"]').focus()")
    await key('ArrowRight')
    await until("document.activeElement?.dataset.date === '2000-03-01'")
    await key('ArrowLeft')
    await until("document.activeElement?.dataset.date === '2000-02-29'")
    const calendarShot = await command('Page.captureScreenshot', { format: 'png' })
    await writeFile(join(browserDir, `calendar-${width}x${height}.png`), Buffer.from(calendarShot.data, 'base64'))
    await key('Enter')
    await until("document.querySelector('#profile-date_of_birth').textContent === 'Feb 29, 2000'")
    assert.equal(await evaluate('document.activeElement.id'), 'profile-date_of_birth')
    await evaluate("document.querySelector('#profile-date_of_birth').click()")
    await until("!!document.activeElement?.dataset.date")
    await key('Escape')
    assert.equal(await evaluate("document.querySelector('dialog').open && !document.body.dataset.closed"), true)
    await evaluate(`document.documentElement.classList.toggle('dark', ${dark}); document.querySelector('#profile-country').scrollIntoView({block:'center'}); document.querySelector('#profile-country').click()`)
    await until("document.activeElement?.getAttribute('role') === 'combobox'")
    const bounds = await evaluate(`(() => { const r = document.querySelector('[popover]').getBoundingClientRect(); return {left:r.left, top:r.top, right:r.right, bottom:r.bottom, width:r.width, height:r.height, open:document.querySelector('[popover]').matches(':popover-open')}; })()`)
    assert.ok(bounds.open && bounds.left >= 0 && bounds.top >= 0 && bounds.right <= width && bounds.bottom <= height, JSON.stringify(bounds))
    assert.ok(bounds.height > 100)
    await command('Input.insertText', { text: 'jApAn' })
    await until("document.querySelectorAll('[role=option]').length === 1")
    await key('Enter')
    await until("document.querySelector('#profile-country').textContent === 'Japan'")
    assert.equal(await evaluate("document.activeElement.id"), 'profile-country')
    await evaluate("document.querySelector('#profile-country').click()")
    await until("document.activeElement?.getAttribute('role') === 'combobox'")
    await command('Input.insertText', { text: 'zzzznomatch' })
    await until("document.querySelectorAll('[role=option]').length === 0")
    await key('Escape')
    assert.equal(await evaluate("document.querySelector('dialog').open && !document.body.dataset.closed"), true)
    await evaluate("document.querySelector('#profile-country').click()")
    await until("document.activeElement?.getAttribute('role') === 'combobox'")
    await command('Input.insertText', { text: 'India' })
    await key('ArrowDown')
    await key('Enter')
    await until("document.querySelector('#profile-country').textContent === 'India'")
    await evaluate("document.querySelector('#profile-country').click()")
    await until("document.activeElement?.getAttribute('role') === 'combobox'")
    const screenshot = await command('Page.captureScreenshot', { format: 'png' })
    await writeFile(join(browserDir, `${width}x${height}.png`), Buffer.from(screenshot.data, 'base64'))
    await key('Escape')
    await evaluate("document.querySelector('#profile-country').click()")
    await until("document.activeElement?.getAttribute('role') === 'combobox'")
    await command('Input.insertText', { text: 'Japan' })
    await key('Enter')
    await evaluate("document.querySelector('#profile-gender').click()")
    await until("document.activeElement?.getAttribute('role') === 'combobox'")
    const genderHeight = await evaluate("document.querySelector('[popover]').getBoundingClientRect().height")
    assert.ok(genderHeight < 230, `Three options should fit without extra space: ${genderHeight}`)
    await command('Input.insertText', { text: 'FeMaLe' })
    await until("document.querySelectorAll('[role=option]').length === 1")
    assert.ok(await evaluate("document.querySelector('[popover]').getBoundingClientRect().height") < genderHeight, 'Menu should shrink after filtering')
    await key('Enter')
    await until("document.querySelector('#profile-gender').textContent === 'female'")
    await evaluate("document.querySelector('button[form=profile-form]').click()")
    await until("!!document.body.dataset.patch")
    assert.deepEqual(JSON.parse(await evaluate('document.body.dataset.patch')), { country: 'Japan', gender: 'Female', date_of_birth: '2000-02-29' })
    console.log(`PASS ${width}x${height}, ${dark ? 'dark' : 'light'}: calendar/leap day, bounds, country/gender search, keyboard, Escape, save payload`)
  }
  console.log(`Screenshots: ${browserDir}`)
  await command('Browser.close')
} finally {
  socket?.close()
  chrome.kill()
  await vite.close()
}
