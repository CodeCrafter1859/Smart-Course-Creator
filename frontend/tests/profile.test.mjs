import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from './viteTestServer.mjs'

test('profile edits and pictures follow the authenticated API contract', async t => {
  const vite = await createServer({
    define: { 'import.meta.env.VITE_API_ORIGIN': JSON.stringify('http://localhost:8000') },
    server: { middlewareMode: true, ws: false, hmr: false }, appType: 'custom',
  })
  t.after(() => vite.close())
  const api = await vite.ssrLoadModule('/src/common/api/profile.ts')
  const model = await vite.ssrLoadModule('/src/features/profile/profileForm.ts')
  const picture = '/media/profile/user/profile.webp'
  const saved = {
    user_id: 'user', email: 'learner@example.com', full_name: 'Ada', bio: null, occupation: 'Teacher',
    gender: null, country: null, date_of_birth: null, profile_picture_url: picture,
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
  }
  const file = new File(['replacement'], 'photo.png', { type: 'image/png' })
  const requests = []
  let image = 'original'
  t.mock.getter(globalThis, 'navigator', () => ({ locks: { request: (_, run) => run() } }))
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.pathname.endsWith('/refresh')) return Response.json({ access_token: 'test-access', user: { id: 'user' } })
    assert.equal(url.origin, 'http://localhost:8000')
    assert.equal(options.headers.Authorization, 'Bearer test-access')
    assert.equal(options.credentials, 'include')
    requests.push([options.method, url.pathname])
    if (url.pathname === picture) return new Response(image, { headers: { 'Content-Type': 'image/webp' } })
    if (options.method === 'PATCH') {
      const patch = JSON.parse(options.body)
      assert.deepEqual(patch, { bio: 'Hello', occupation: null })
      return Response.json({ ...saved, ...patch })
    }
    if (options.method === 'POST') {
      assert.equal(options.headers['Content-Type'], 'image/png')
      assert.equal(options.body, file)
      image = await options.body.text()
    }
    if (options.method === 'DELETE') return new Response(null, { status: 204 })
    return Response.json(saved)
  })

  const details = await api.getProfile()
  const draft = model.profileDraft(details)
  assert.equal(draft.bio, '')
  assert.equal(draft.date_of_birth, '')
  draft.bio = 'discard this'
  assert.equal(model.profileDraft(details).bio, '')
  assert.deepEqual(requests, [['GET', '/api/profile']])
  const changes = model.profileChanges(details, { ...draft, bio: ' Hello ', occupation: '' })
  assert.equal((await api.saveProfile(changes)).bio, 'Hello')
  assert.throws(() => model.profileChanges(details, { ...draft, date_of_birth: '2999-01-01' }))
  assert.throws(() => model.profileChanges(details, { ...draft, gender: 'x'.repeat(101) }))
  assert.equal(await (await api.getPicture(picture)).text(), 'original')
  const replacement = await api.replacePicture(file)
  assert.equal(replacement.profile.profile_picture_url, picture)
  assert.equal(await replacement.blob.text(), 'replacement')
  await api.removePicture()
  assert.deepEqual(requests.slice(-3), [['POST', '/api/profile/picture'], ['GET', picture], ['DELETE', '/api/profile/picture']])
  await assert.rejects(api.getPicture('https://other.example/image'))
})
