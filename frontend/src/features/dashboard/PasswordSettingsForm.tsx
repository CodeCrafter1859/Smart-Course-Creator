import { Eye, EyeOff } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { changePassword } from '../../common/api/auth'
import { ApiError } from '../../common/api/client'
import { fieldClass, inputClass } from '../auth/fieldStyles'
import { passwordStrength } from '../auth/passwordStrength'

const fields = [
  ['current_password', 'Current Password'],
  ['new_password', 'New Password'],
  ['confirmation', 'Confirm New Password'],
] as const

export function PasswordSettingsForm({ onExpired }: { onExpired: (message: string) => void }) {
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const pending = useRef(false)
  const { criteria, score, levels, fills } = passwordStrength(password)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current) return
    const form = event.currentTarget
    const confirmation = form.elements.namedItem('confirmation') as HTMLInputElement
    if (confirmation.value !== password) {
      confirmation.setCustomValidity('The new passwords must match.')
      confirmation.reportValidity()
      return
    }
    pending.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const current = form.elements.namedItem('current_password') as HTMLInputElement
      const result = await changePassword({ current_password: current.value, new_password: password })
      form.reset()
      setPassword('')
      setVisible({})
      setNotice(result.message)
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) onExpired(reason.message)
      else setError(reason instanceof Error ? reason.message : 'Password update failed. Please try again.')
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  return <form onSubmit={submit} aria-busy={busy} className="mt-5 space-y-4">
    <fieldset disabled={busy} className="grid min-w-0 gap-3 sm:grid-cols-2">
      {fields.map(([key, label]) => <div key={key} className={key === 'current_password' ? 'col-span-full' : 'min-w-0'}>
        <label className="mb-1 block text-xs font-medium" htmlFor={'settings-' + key}>{label}</label>
        <div className={fieldClass + ' h-10 pr-0'}>
          <input id={'settings-' + key} className={inputClass} name={key} required
            autoComplete={key === 'current_password' ? 'current-password' : 'new-password'}
            type={visible[key] ? 'text' : 'password'} minLength={key === 'current_password' ? undefined : 8} maxLength={256}
            aria-describedby={key === 'new_password' ? 'settings-password-hint' : undefined}
            onChange={event => {
              if (key === 'new_password') setPassword(event.target.value)
              const confirmation = event.currentTarget.form?.elements.namedItem('confirmation') as HTMLInputElement | null
              confirmation?.setCustomValidity('')
              setNotice('')
              setError('')
            }} />
          <button type="button" aria-label={(visible[key] ? 'Hide ' : 'Show ') + label.toLowerCase()} onClick={() => setVisible(previous => ({ ...previous, [key]: !previous[key] }))} className="grid h-full w-11 place-items-center rounded-md focus-visible:outline-2">
            {visible[key] ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>
      </div>)}
    </fieldset>
    <div className="text-xs text-[#625f6c] dark:text-[#c9c4d2]">
      <div className="flex justify-between"><span>Password strength</span><span aria-live="polite">{levels[score]}</span></div>
      <div aria-hidden="true" className="my-1.5 flex gap-1">{criteria.map((_, i) => <span key={i} className={'h-1.5 flex-1 rounded-full ' + (i < score ? fills[score] : 'bg-[#dedce5] dark:bg-[#454250]')} />)}</div>
      <p id="settings-password-hint">Use at least 8 characters with uppercase and lowercase letters, a number, and a symbol.</p>
    </div>
    {error && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{error}</p>}
    {notice && <p role="status" className="text-xs">{notice}</p>}
    <div className="flex justify-end"><button disabled={busy} className="min-h-9 rounded-md bg-[#5b5a8b] px-4 text-xs font-semibold text-white disabled:opacity-60">{busy ? 'Updating…' : 'Update Password'}</button></div>
  </form>
}
