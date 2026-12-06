import { useEffect, useEffectEvent, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Moon, Sun, X } from 'lucide-react'
import { ApiError } from '../src/common/api/client'
import { getPicture, getProfile, removePicture, replacePicture, saveProfile, type ProfileDetails } from '../src/common/api/profile'
import { inputClass, labelClass } from '../src/features/auth/fieldStyles'
import { fields, keys, profileChanges, profileDraft, today, type Draft } from '../src/features/profile/profileForm'

type Props = {
  name: string
  initials: string
  dark: boolean
  toggleTheme: () => void
  onClose: () => void
  onSaved: (profile: ProfileDetails) => void
  onExpired: (message: string) => void
}
const button = 'rounded-md border border-[#cecad7] px-2.5 py-1 text-xs font-medium disabled:opacity-60 dark:border-[#554f60]'
const primary = 'rounded-md bg-[#5b5a8b] px-2.5 py-1 text-xs font-bold text-white disabled:opacity-60'
const fieldGrid = 'col-span-full grid grid-cols-2 gap-1.5 sm:grid-cols-3 sm:gap-2 [@media(min-width:560px)_and_(max-height:450px)]:grid-cols-4'
const detailCell = 'min-w-0 rounded-md border border-[#efedf3] px-2 py-1 [@media(min-width:560px)_and_(max-height:450px)]:py-0.5 dark:border-[#403b4b]'
const compactInput = 'flex h-7 min-w-0 rounded-md border border-[#b3b0bc] px-2 focus-within:border-[#5b5a8b] focus-within:ring-1 focus-within:ring-[#5b5a8b] dark:border-[#626070]'
const accepted = 'image/jpeg,image/png,image/webp'

export function ProfileModal({ name, initials, dark, toggleTheme, onClose, onSaved, onExpired }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const locked = useRef(false)
  const [saved, setSaved] = useState<ProfileDetails>()
  const [draft, setDraft] = useState<Draft>()
  const [avatar, setAvatar] = useState('')
  const [operation, setOperation] = useState('Loading profile…')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const busy = Boolean(operation)

  function report(reason: unknown) {
    if (reason instanceof ApiError && reason.status === 401) onExpired(reason.message)
    else setError(reason instanceof Error ? reason.message : 'Request failed. Please try again.')
  }
  const loadError = useEffectEvent(report)
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  useEffect(() => {
    let active = true
    async function load() {
      setOperation('Loading profile…')
      setError('')
      try {
        const profile = await getProfile()
        if (!active) return
        setSaved(profile)
        const image = profile.profile_picture_url ? await getPicture(profile.profile_picture_url) : undefined
        if (active) setAvatar(image ? URL.createObjectURL(image) : '')
      } catch (reason) { if (active) loadError(reason) }
      finally { if (active) setOperation('') }
    }
    void load()
    return () => { active = false }
  }, [attempt])
  useEffect(() => {
    return () => { if (avatar) URL.revokeObjectURL(avatar) }
  }, [avatar])

  async function run(label: string, work: () => Promise<void>) {
    if (locked.current || busy) return
    locked.current = true
    setOperation(label)
    setError('')
    setNotice('')
    try { await work() } catch (reason) { report(reason) }
    finally { locked.current = false; setOperation('') }
  }

  function save(event: FormEvent) {
    event.preventDefault()
    if (!saved || !draft) return
    void run('Saving profile…', async () => {
      const patch = profileChanges(saved, draft)
      if (Object.keys(patch).length) {
        const updated = await saveProfile(patch)
        setSaved(updated)
        onSaved(updated)
      }
      setDraft(undefined)
      setNotice('Profile saved.')
    })
  }

  function upload(file?: File) {
    if (!file) return
    void run('Uploading picture…', async () => {
      const replacement = await replacePicture(file)
      setSaved(replacement.profile)
      setAvatar(URL.createObjectURL(replacement.blob))
      setNotice('Picture updated.')
    })
  }

  function remove() {
    void run('Removing picture…', async () => {
      await removePicture()
      setAvatar('')
      setSaved(previous => previous && { ...previous, profile_picture_url: null })
      setNotice('Picture removed.')
      setSaved(await getProfile())
    })
  }

  const info = saved && [
    ['User ID', saved.user_id], ['Email address', saved.email],
    ['Account creation date', new Date(saved.created_at).toLocaleString()],
    ['Last updated date', new Date(saved.updated_at).toLocaleString()],
  ]
  return (
    <dialog ref={dialog} aria-labelledby="profile-title" onCancel={event => { event.preventDefault(); if (!locked.current) onClose() }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-[640px] overflow-auto [@media(min-width:560px)_and_(max-height:450px)]:max-w-3xl [@media(min-width:560px)_and_(max-height:450px)]:open:grid [@media(min-width:560px)_and_(max-height:450px)]:grid-cols-[1fr_auto] [@media(min-width:560px)_and_(max-height:450px)]:gap-y-1 [@media(min-width:560px)_and_(max-height:450px)]:px-2 [@media(min-width:560px)_and_(max-height:450px)]:py-1 rounded-xl border border-[#dedbe8] bg-white font-['Plus_Jakarta_Sans_Variable',sans-serif] text-[#262432] shadow-xl backdrop:bg-[#38304c]/25 dark:border-[#484250] dark:bg-[#24212d] dark:text-[#f3eff8]">
      <header className="[@media(min-width:560px)_and_(max-height:450px)]:col-span-full [@media(min-width:560px)_and_(max-height:450px)]:py-0.5 flex items-center gap-2 border-b border-[#efedf3] px-3 py-1.5 sm:px-4 dark:border-[#403b4b]">
        <div className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full border border-[#5b5a8b] bg-[#dedcf4] text-sm font-semibold text-[#48416d] sm:size-11">
          {avatar ? <img src={avatar} alt="Profile picture" className="size-full object-cover" /> : initials}
        </div>
        <div className="[@media(min-width:560px)_and_(max-height:450px)]:flex [@media(min-width:560px)_and_(max-height:450px)]:flex-wrap [@media(min-width:560px)_and_(max-height:450px)]:items-baseline [@media(min-width:560px)_and_(max-height:450px)]:gap-x-2 min-w-0 flex-1 self-center">
          <h2 id="profile-title" className="break-words text-sm font-semibold leading-tight">Profile</h2>
          <p className="break-words text-xs leading-4">{saved?.full_name ?? name}</p>
          {saved && <p className="break-all text-[11px] leading-tight">{saved.email}</p>}
        </div>
        <button type="button" onClick={toggleTheme} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} className="grid size-7 place-items-center">{dark ? <Sun size={15} /> : <Moon size={15} />}</button>
        <button type="button" disabled={busy && operation !== 'Loading profile?'} onClick={onClose} aria-label="Close profile" className="grid size-7 place-items-center"><X size={16} /></button>
      </header>
      <div className="[@media(min-width:560px)_and_(max-height:450px)]:contents [@media(min-width:560px)_and_(max-height:450px)]:space-y-0 space-y-1.5 px-3 py-2 sm:space-y-2 sm:px-4">
        <p role="status" className="col-span-full text-xs leading-tight empty:hidden">{operation || notice}</p>
        {error && <p role="alert" className="col-span-full text-xs text-red-700 dark:text-red-300">{error}</p>}
        {!busy && (!saved || (saved.profile_picture_url && !avatar && error)) && <button type="button" className={button} onClick={() => setAttempt(n => n + 1)}>Retry loading profile</button>}
        {saved && <>
          <div className="[@media(min-width:560px)_and_(max-height:450px)]:order-last [@media(min-width:560px)_and_(max-height:450px)]:col-start-1 flex flex-wrap gap-1.5">
            <input ref={fileInput} type="file" accept={accepted} aria-label="Profile picture file" hidden onChange={event => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              upload(file)
            }} />
            <button type="button" className={button} disabled={busy} onClick={() => fileInput.current?.click()}>{saved.profile_picture_url ? 'Replace picture' : 'Upload picture'}</button>
            {saved.profile_picture_url && <button type="button" className={button} disabled={busy} onClick={remove}>Remove picture</button>}
          </div>
          <dl className="col-span-full grid grid-cols-2 gap-1.5 sm:gap-2 [@media(min-width:560px)_and_(max-height:450px)]:grid-cols-[1.35fr_1.35fr_1fr_1fr]">
            {info?.map(([label, value]) => <div key={label} className={detailCell}><dt className="text-[10px] leading-tight">{label}</dt><dd className="break-words text-xs leading-tight">{value}</dd></div>)}
          </dl>
          {draft ? <form id="profile-form" onSubmit={save} className={fieldGrid}>
            {keys.map(key => {
              const props = {
                id: 'profile-' + key, value: draft[key], disabled: busy,
                onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft({ ...draft, [key]: event.target.value }),
              }
              return <div key={key} className={key === 'bio' ? 'order-first col-span-full [@media(min-width:560px)_and_(max-height:450px)]:col-span-2 min-w-0' : 'min-w-0'}>
                <label htmlFor={props.id} className={labelClass}>{fields[key][0]}</label>
                {key === 'bio' ? <textarea {...props} rows={2} className="block w-full rounded-md border border-[#b3b0bc] bg-transparent px-2 py-1 text-xs leading-tight" /> :
                  <div className={compactInput}><input {...props} autoFocus={key === 'full_name'} type={key === 'date_of_birth' ? 'date' : 'text'} max={key === 'date_of_birth' ? today() : undefined} className={inputClass} /></div>}
              </div>
            })}
          </form> : <dl className={fieldGrid}>
            {keys.map(key => <div key={key} className={key === 'bio' ? 'order-first col-span-full [@media(min-width:560px)_and_(max-height:450px)]:col-span-2 rounded-md bg-[#f6f2fa] px-2 py-1 dark:bg-[#302b39]' : detailCell}>
              <dt className="text-[10px] leading-tight">{fields[key][0]}</dt><dd className="whitespace-pre-wrap break-words text-xs leading-tight">{saved[key] || '—'}</dd>
            </div>)}
          </dl>}
        </>}
      </div>
      <footer className="[@media(min-width:560px)_and_(max-height:450px)]:order-last [@media(min-width:560px)_and_(max-height:450px)]:col-start-2 [@media(min-width:560px)_and_(max-height:450px)]:border-0 [@media(min-width:560px)_and_(max-height:450px)]:p-0 flex justify-end gap-1.5 border-t border-[#efedf3] px-3 py-1.5 sm:px-4 dark:border-[#403b4b]">
        {draft ? <>
          <button type="button" className={button} disabled={busy} onClick={() => { setDraft(undefined); setError(''); setNotice('Edits cancelled.') }}>Cancel</button>
          <button key="save" className={primary} disabled={busy} type="submit" form="profile-form">Save</button>
        </> : <>
          <button type="button" className={button} disabled={busy && operation !== 'Loading profile?'} onClick={onClose}>Close</button>
          <button key="edit" type="button" className={primary} disabled={busy || !saved} onClick={() => { if (saved) setDraft(profileDraft(saved)); setNotice('') }}>Edit Profile</button>
        </>}
      </footer>
    </dialog>
  )
}
