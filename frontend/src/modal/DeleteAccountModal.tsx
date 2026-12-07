import { useRef, useState, type FormEvent, type RefObject } from 'react'
import { deleteAccount } from '../common/api/auth'
import { ApiError } from '../common/api/client'
import { ConfirmationDialog } from './ConfirmationDialog'

type Props = { ref: RefObject<HTMLDialogElement | null>; onSignedOut: (message: string) => void }

export function DeleteAccountModal({ ref, onSignedOut }: Props) {
  const form = useRef<HTMLFormElement>(null)
  const pending = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current) return
    const input = event.currentTarget.elements.namedItem('current_password') as HTMLInputElement
    pending.current = true
    setBusy(true)
    setError('')
    try {
      await deleteAccount(input.value)
      onSignedOut('Your account has been deleted.')
    } catch (reason) {
      if (reason instanceof ApiError) {
        if (reason.status === 401) onSignedOut(reason.message)
        else setError(reason.message)
      } else {
        setError('Account deletion could not be confirmed. Check your connection and sign in again to check your account.')
      }
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  return <ConfirmationDialog ref={ref} aria-labelledby="delete-title" aria-describedby="delete-description"
    onKeyDown={event => { if (event.key === 'Escape' && pending.current) event.preventDefault() }}
    onCancel={event => { if (pending.current) event.preventDefault() }}
    onClose={() => { form.current?.reset(); setError('') }}>
    <h2 id="delete-title" className="text-lg font-semibold">Delete account?</h2>
    <p id="delete-description" className="mt-2 text-sm leading-relaxed">This permanently deletes your account and profile, invalidates your verification and password reset links, and signs you out on every device.</p>
    <form ref={form} onSubmit={submit} aria-busy={busy} className="mt-4">
      <label htmlFor="delete-password" className="block text-sm font-medium">Current password</label>
      <input id="delete-password" name="current_password" type="password" autoComplete="current-password" required readOnly={busy}
        className="mt-1 w-full rounded-md border border-[#b3b0bc] bg-transparent px-3 py-2 text-sm focus-visible:outline-2 dark:border-[#626070]" />
      {error && <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-300">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" disabled={busy} onClick={() => ref.current?.close()} className="rounded-md border border-[#dedbe5] px-3 py-2 text-sm dark:border-[#4a4455]">Cancel</button>
        <button type="submit" aria-disabled={busy} className="rounded-md bg-rose-800 px-3 py-2 text-sm font-semibold text-white aria-disabled:opacity-65">{busy ? 'Deleting account…' : 'Permanently delete account'}</button>
      </div>
    </form>
  </ConfirmationDialog>
}
