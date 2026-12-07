import { createRoot } from 'react-dom/client'
import { ProfileModal } from '../../src/modal/ProfileModal'
import '../../src/index.css'

const profile = {
  user_id: 'test-user', email: 'learner@example.com', full_name: 'Ada', bio: null,
  occupation: 'Teacher', date_of_birth: null, gender: null, country: 'India',
  profile_picture_url: null, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
}
window.fetch = async (input, init) => {
  const url = String(input)
  if (url.endsWith('/refresh')) return Response.json({ access_token: 'test', user: { id: 'test-user' } })
  if (url.endsWith('/api/profile')) {
    if (init?.method === 'PATCH') {
      const patch = JSON.parse(String(init.body))
      document.body.dataset.patch = JSON.stringify(patch)
      return Response.json({ ...profile, ...patch })
    }
    return Response.json(profile)
  }
  throw new Error(`Unexpected request: ${url}`)
}
const noop = () => {}
createRoot(document.getElementById('root')!).render(<ProfileModal startEditing name="Ada" initials="AD" avatar=""
  onPictureChange={noop} onClose={() => { document.body.dataset.closed = 'true' }} onSaved={noop} onExpired={noop} />)
