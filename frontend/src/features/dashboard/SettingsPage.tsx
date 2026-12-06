import { useRef } from 'react'
import { DeleteAccountModal } from '../../modal/DeleteAccountModal'
import { Pencil } from 'lucide-react'
import { PasswordSettingsForm } from './PasswordSettingsForm'
import type { ProfileDetails } from '../../common/api/profile'

const appearances = [
  { id: 'light', label: 'Light Mode', preview: 'bg-[#faf8fc]' },
  { id: 'dark', label: 'Dark Mode', preview: 'bg-[#101015]' },
  { id: 'system', label: 'System Default', preview: 'bg-linear-to-r from-[#f7f4fa] to-[#16151c]' },
] as const
type Theme = typeof appearances[number]['id']
type Props = {
  name: string
  email: string
  initials: string
  avatar: string
  details?: ProfileDetails
  theme: Theme
  selectTheme: (theme: Theme) => void
  onProfile: (mode: 'view' | 'edit') => void
  onSignedOut: (message: string) => void
  onLogout: () => void
  busy: boolean
  message: string
}
const card = 'scroll-mt-4 rounded-xl border border-[#e6e2eb] bg-white p-4 sm:p-6 dark:border-[#393542] dark:bg-[#211f29]'
const button = 'inline-flex min-h-8 items-center justify-center gap-2 rounded-md border border-[#d8d4df] px-3 text-xs font-semibold dark:border-[#514a5a]'
const caption = 'text-xs leading-relaxed text-[#625f6c] dark:text-[#c9c4d2]'
export function SettingsPage({ name, email, initials, avatar, details, theme, selectTheme, onProfile, onSignedOut, onLogout, busy, message }: Props) {
  const deletion = useRef<HTMLDialogElement>(null)
  return <div className="mx-auto w-full max-w-5xl space-y-5 px-4 py-6 sm:px-7 lg:px-12 lg:py-8">
    <header>
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Profile &amp; Settings</h1>
      <p className={caption}>Manage your profile, password and security, notification preferences, and workspace appearance.</p>
    </header>
    {message && <p role="status">{message}</p>}
    <section id="settings-Profile" aria-label="Profile" className={card + ' flex flex-wrap items-center gap-3'}>
      <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full bg-[#dedcf4] font-semibold text-[#48416d]">{avatar ? <img src={avatar} alt="" className="size-full object-cover" /> : initials}</span>
      <div className="min-w-0 flex-1">
        <h2 className="break-words font-semibold">{name}</h2><p className={caption + ' break-all'}>{email}</p>
        <p className={caption}>{[details?.occupation, [details?.state, details?.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="flex w-full flex-wrap gap-2 md:w-auto"><button className={button} onClick={() => onProfile('view')}>View Profile</button><button className={button + ' border-transparent bg-[#5b5a8b] text-white'} onClick={() => onProfile('edit')}><Pencil size={13} />Edit Profile</button></div>
    </section>
    <section className={card} aria-labelledby="security-heading">
      <div className="flex items-start justify-between gap-3">
        <div><h2 id="security-heading" className="font-semibold">Change Password &amp; Security</h2><p className={caption}>Update your password regularly and manage active login sessions.</p></div>
        <span className="shrink-0 rounded-full bg-emerald-200 px-2.5 py-1 text-[10px] font-semibold text-emerald-950 dark:bg-emerald-900 dark:text-emerald-100">Protected</span>
      </div>
      <PasswordSettingsForm onExpired={onSignedOut} />
    </section>
    <section id="settings-Appearance" className={card}>
      <h2 className="font-semibold">Appearance</h2><p className={caption}>Select how Smart Course Creator looks on this device.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {appearances.map(({ id, label, preview }) => <button key={id} aria-pressed={theme === id} onClick={() => selectTheme(id)} className="rounded-xl border border-[#d8d4df] p-3 text-left text-xs font-medium aria-pressed:border-[#5b5a8b] aria-pressed:ring-1 aria-pressed:ring-[#5b5a8b] dark:border-[#514a5a] dark:aria-pressed:ring-violet-300">
          <span aria-hidden="true" className={'mb-2 flex h-14 flex-col justify-between rounded-md border border-[#dedbe5] p-2 ' + preview}>{id !== 'system' && <><span className="h-1.5 w-9 rounded-full bg-[#a09bb8]" /><span className={'h-2 w-14 rounded-full ' + (id === 'dark' ? 'bg-[#292832]' : 'bg-[#e6e2ed]')} /></>}</span>{label}
        </button>)}
      </div>
    </section>
    <section id="settings-Account Session" className={card + ' border-rose-200 dark:border-rose-900'}>
      <h2 className="font-semibold text-rose-700 dark:text-rose-300">Account Session &amp; Danger Zone</h2>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#efedf3] py-4 dark:border-[#393542]">
        <div><h3 className="text-xs font-semibold">Sign out of this browser</h3><p className={caption}>End your current Smart Course Creator session on this device.</p></div>
        <button className={button} disabled={busy} onClick={onLogout}>Logout</button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
        <div><h3 className="text-xs font-semibold">Delete Account</h3><p className={caption}>Permanently delete your account and profile and sign out on every device.</p></div>
        <button type="button" disabled={busy} aria-haspopup="dialog" onClick={() => deletion.current?.showModal()} className={button + ' border-transparent bg-rose-800 text-white hover:bg-rose-900'}>Delete Account</button>
      </div>
    </section>
    <DeleteAccountModal ref={deletion} onSignedOut={onSignedOut} />
  </div>
}
