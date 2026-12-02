import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from 'vite'

test('concurrent protected requests share a refresh and retry each request only once', async t => {
  const vite = await createServer({
    define: { 'import.meta.env.VITE_API_ORIGIN': JSON.stringify('http://localhost:8000') },
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  })
  t.after(() => vite.close())
  const auth = await vite.ssrLoadModule('/src/common/api/auth.ts')
  const user = { id: 'sample', email: 'sample@example.com', email_verified: true, theme: 'system' }
  let refreshes = 0
  let reads = 0
  let rejectEveryRead = false
  t.mock.getter(globalThis, 'navigator', () => ({ locks: { request: (_, run) => run() } }))
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.credentials, 'include')
    if (url.pathname.endsWith('/refresh')) {
      refreshes++
      await new Promise(resolve => setImmediate(resolve))
      return Response.json({ user, access_token: 'test-' + refreshes })
    }
    assert.equal(url.pathname, '/api/v1/auth/me')
    assert.equal(options.method, 'GET')
    reads++
    if (rejectEveryRead || options.headers.Authorization === 'Bearer test-1') {
      return Response.json({ detail: 'Session expired' }, { status: 401 })
    }
    return Response.json(user)
  })
  assert.deepEqual(await Promise.all([auth.loadProfile(), auth.loadProfile()]), [user, user])
  assert.equal(refreshes, 2)
  assert.equal(reads, 4)
  rejectEveryRead = true
  await assert.rejects(auth.loadProfile(), { status: 401 })
  assert.equal(refreshes, 3)
  assert.equal(reads, 6)
})

test('HTTP LAN sign-in targets the PC and works without Web Locks', async t => {
  const vite = await createServer({
    define: { 'import.meta.env.VITE_API_ORIGIN': JSON.stringify('http://localhost:8000') },
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  })
  t.after(() => vite.close())
  t.mock.getter(globalThis, 'navigator', () => ({}))
  const original = globalThis.window
  globalThis.window = { location: new URL('http://192.168.0.167:5173') }
  t.after(() => { if (original === undefined) delete globalThis.window; else globalThis.window = original })
  const auth = await vite.ssrLoadModule('/src/common/api/auth.ts')
  const user = { id: 'sample' }
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.href, 'http://192.168.0.167:8000/api/v1/auth/login')
    assert.equal(options.credentials, 'include')
    return Response.json({ user, access_token: 'test' })
  })
  assert.deepEqual(await auth.login({ email: 'sample@example.com', password: 'test' }), user)
})
