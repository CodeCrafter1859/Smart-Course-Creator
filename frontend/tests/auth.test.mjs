import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from './viteTestServer.mjs'

test('account deletion sends only the exact password and clears the session only after 204', async t => {
  const origin = 'https://api.example.test'
  const vite = await createServer({
    define: { 'import.meta.env.VITE_API_ORIGIN': JSON.stringify(origin) },
    server: { middlewareMode: true, hmr: false }, appType: 'custom',
  })
  t.after(() => vite.close())
  const auth = await vite.ssrLoadModule('/src/common/api/auth.ts')
  const password = '  sample password  '
  let attempts = 0
  let refreshes = 0
  t.mock.getter(globalThis, 'navigator', () => ({ locks: { request: (_, run) => run() } }))
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.pathname.endsWith('/refresh')) {
      if (++refreshes > 1) return new Response(null, { status: 401 })
      return Response.json({ access_token: 'sample', user: { id: 'one' } })
    }
    assert.equal(url.href, origin + '/api/v1/auth/delete-account')
    assert.equal(options.method, 'DELETE')
    assert.equal(options.credentials, 'include')
    assert.equal(options.headers.Authorization, 'Bearer sample')
    assert.equal(options.headers['Content-Type'], 'application/json')
    assert.deepEqual(JSON.parse(options.body), { current_password: password })
    attempts++
    if (attempts === 1) throw new TypeError('Connection lost')
    if (attempts === 2) return Response.json({ detail: 'Incorrect password.' }, { status: 403 })
    return new Response(null, { status: 204 })
  })
  await assert.rejects(auth.deleteAccount(password), /Connection lost/)
  assert.equal(attempts, 1)
  await assert.rejects(auth.deleteAccount(password), { status: 403, message: 'Incorrect password.' })
  await auth.deleteAccount(password)
  await assert.rejects(auth.loadProfile(), { status: 401 })
  assert.equal(attempts, 3)
  assert.equal(refreshes, 2)
})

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

test('signup submits a trimmed full name and enforces the 200-character limit', async t => {
  const vite = await createServer({
    define: { 'import.meta.env.VITE_API_ORIGIN': JSON.stringify('http://localhost:8000') },
    server: { middlewareMode: true, hmr: false }, appType: 'custom',
  })
  t.after(() => vite.close())
  const auth = await vite.ssrLoadModule('/src/common/api/auth.ts')
  const bodies = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.pathname, '/api/v1/auth/signup')
    bodies.push(JSON.parse(options.body))
    return Response.json({ message: 'Check your email' }, { status: 202 })
  })
  const fields = { email: 'learner@example.com', password: 'test-password' }
  await auth.submitAuth('signup', { ...fields, full_name: '  Renée Das  ' })
  assert.deepEqual(bodies[0], { ...fields, full_name: 'Renée Das' })
  const limit = '𐐀'.repeat(200)
  await auth.submitAuth('signup', { ...fields, full_name: limit })
  assert.equal(bodies[1].full_name, limit)
  for (const invalid of ['   ', limit + 'a']) {
    await assert.rejects(auth.submitAuth('signup', { ...fields, full_name: invalid }), /full name/i)
  }
  assert.equal(bodies.length, 2)
})
