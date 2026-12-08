// Run with Chrome listening on localhost:9341: node tests/toast-browser.mjs
import assert from 'node:assert/strict'
import { createServer } from './viteTestServer.mjs'

const server = await createServer({ define: { 'import.meta.env.VITE_API_ORIGIN': JSON.stringify('http://localhost:8000') }, server: { host: '127.0.0.1', port: 5178, strictPort: true } })
await server.listen()
const tabs = await (await fetch('http://127.0.0.1:9341/json')).json()
const ws = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl)
await new Promise(resolve => ws.addEventListener('open', resolve, { once: true }))
let sequence = 0
const pending = new Map()
const runtimeErrors = []
ws.addEventListener('message', event => {
  const data = JSON.parse(event.data)
  if (data.method === 'Runtime.exceptionThrown') runtimeErrors.push(data.params.exceptionDetails)
  if (data.id) {
    const { resolve, reject } = pending.get(data.id)
    pending.delete(data.id)
    if (data.error) reject(data.error)
    else resolve(data.result)
  }
})
function call(method, params = {}) {
  return new Promise((resolve, reject) => { const id = ++sequence; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })) })
}
async function evaluate(expression) {
  const result = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails))
  return result.result.value
}
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
try {
  await call('Runtime.enable')
  // Enabling Runtime can replay exceptions from the previous document.
  runtimeErrors.length = 0
  await call('Page.navigate', { url: 'http://127.0.0.1:5178/signup' })
  for (let i = 0; i < 50; i++) { if (await evaluate("!!document.querySelector('form')")) break; await wait(100) }
  await evaluate("document.querySelector('[aria-label=\"Switch to light mode\"]')?.click()")
  await evaluate("import('/src/components/toastStore.ts').then(m => { window.testToast = m.toast; ['success','error','warning','info'].forEach(v => m.toast[v](v + ' message', { duration: 60000 })) })")
  await wait(300)
  for (const width of [320, 768, 1440]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false })
    await wait(100)
    assert.equal(await evaluate(`(() => { const cards = [...document.querySelectorAll('.toast-card')].map(n => n.getBoundingClientRect()); return cards.length === 4 && cards.every((r, i) => r.left >= 0 && r.right <= innerWidth && (!i || r.top >= cards[i-1].bottom)); })()`), true, `stack fits ${width}px`)
  }
  await evaluate("document.querySelector('[aria-label=\"Switch to dark mode\"]').click()")
  await wait(100)
  assert.equal(await evaluate("!!document.querySelector('.toast-viewport').closest('.dark')"), true)
  await evaluate("window.testDialog = document.createElement('dialog'); testDialog.style.cssText = 'transform:scale(.95);overflow:auto;width:300px;height:200px'; document.querySelector('#root main').append(testDialog); testDialog.showModal()")
  await wait(200)
  assert.equal(await evaluate("document.querySelector('.toast-viewport').closest('dialog') === testDialog && document.querySelector('.toast-viewport').matches(':popover-open')"), true)
  assert.equal(await evaluate("(() => { const b = document.querySelector('.toast-card button'); const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2)); })()"), true, 'close button is above the modal and interactive')
  await evaluate("document.querySelector('.toast-card button').click()")
  await wait(250)
  assert.equal(await evaluate("document.querySelectorAll('.toast-card').length"), 3)
  // Reproduce a synchronous notification during modal teardown, before the observer moves the portal.
  await evaluate("import('/node_modules/.vite/deps/react-dom.js').then(({ default: { flushSync } }) => { flushSync(() => { [...document.querySelectorAll('button')].find(b => b.textContent === 'Sign in').click(); testToast.info('Dialog closed'); }); })")
  await wait(100)
  assert.equal(runtimeErrors.length, 0, JSON.stringify(runtimeErrors))
  assert.equal(await evaluate("document.querySelector('.toast-viewport').matches(':popover-open')"), true)
  await evaluate("testToast.dismiss(); [...document.querySelectorAll('button')].find(b => b.textContent === 'Create an account').click()")
  await wait(250)
  await evaluate("testToast.success('Auto dismissal', { duration: 1000 })")
  await wait(1300)
  assert.equal(await evaluate("document.querySelectorAll('.toast-card').length"), 0)
  // Verify action feedback without contacting the backend or changing any account.
  await evaluate(`window.fetch = async () => Response.json({ message: 'Check your inbox.' });
    document.querySelector('[name=full_name]').value = 'Toast Test';
    document.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))`)
  await wait(200)
  assert.equal(await evaluate("location.pathname === '/check-email' && document.querySelector('.toast-card').textContent.includes('Check your inbox.')"), true)
  await evaluate("[...document.querySelectorAll('button')].find(b => b.textContent === 'Back to sign in').click()")
  await wait(100)
  await evaluate(`window.fetch = async () => Response.json({ detail: 'Invalid credentials.' }, { status: 400 });
    document.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))`)
  await wait(200)
  assert.equal(await evaluate("[...document.querySelectorAll('.toast-card [role=alert]')].some(n => n.textContent.includes('Invalid credentials.'))"), true)
  console.log('PASS: four variants, 320/768/1440px stacking, dark theme, modal layering, close button, automatic dismissal')
  console.log('PASS: signup confirmation survives navigation; failed login produces an error toast (mocked API)')
} finally {
  ws.close()
  await server.close()
}
