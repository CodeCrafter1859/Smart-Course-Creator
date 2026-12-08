import { toast } from '../../components/toastStore'
import { SettingsPage } from './SettingsPage'
import { LogoutModal } from '../../modal/LogoutModal'
import { ProfileModal } from '../../modal/ProfileModal'
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { Moon, Search, Sparkles, Sun } from 'lucide-react'
import type { Profile } from '../../common/api/auth'
import { ApiError } from '../../common/api/client'
import { getProfile, loadProfilePicture, type ProfileDetails } from '../../common/api/profile'
import { useAuthTheme } from '../auth/useAuthTheme'
import { DashboardOverview } from './DashboardOverview'
import { DashboardSidebar } from './DashboardSidebar'

type Props = {
  settings: boolean
  onDashboard: () => void
  profile: Profile
  profileOpen: boolean
  onOpenProfile: () => void
  onCloseProfile: () => void
  onNameChange: (name: string | null) => void
  onSignedOut: (message: string) => void
  onSettings: () => void
  onLogout: () => void
  busy: boolean
}

function displayName(profile: Profile) {
  if (profile.full_name) return profile.full_name
  return profile.email.split('@')[0].split('+')[0].split(/[._-]+/).filter(Boolean)
    .map(part => part.charAt(0).toLocaleUpperCase() + part.slice(1)).join(' ') || profile.email
}

export function DashboardPage({ settings, onDashboard, profile, profileOpen, onOpenProfile, onCloseProfile, onNameChange, onSignedOut, onSettings, onLogout, busy }: Props) {
  const { dark, toggleTheme, theme, selectTheme } = useAuthTheme()
  const [avatar, setAvatar] = useState('')
  const [details, setDetails] = useState<ProfileDetails>()
  const [modal, setModal] = useState<'view' | 'edit' | null>(null)
  const logoutDialog = useRef<HTMLDialogElement>(null)
  function confirmLogout() {
    if (logoutDialog.current) {
      logoutDialog.current.returnValue = ''
      logoutDialog.current.showModal()
    }
  }
  const pictureLoaded = useRef(false)
  const updatePicture = useCallback((picture: Blob | null) => {
    pictureLoaded.current = true
    setAvatar(picture ? URL.createObjectURL(picture) : '')
  }, [])
  const sessionExpired = useEffectEvent(onSignedOut)
  useEffect(() => {
    if (profileOpen || pictureLoaded.current) return
    let active = true
    async function loadAvatar() {
      try {
        const details = await getProfile()
        if (!active) return
        setDetails(details)
        const picture = await loadProfilePicture(details)
        if (active) updatePicture(picture)
      } catch (error) {
        if (!active) return
        if (error instanceof ApiError && error.status === 401) sessionExpired(error.message)
        else toast.error(error instanceof Error ? error.message : 'Could not load your profile.')
      }
    }
    void loadAvatar()
    return () => { active = false }
  }, [profileOpen, updatePicture])
  useEffect(() => () => { if (avatar) URL.revokeObjectURL(avatar) }, [avatar])
  const [expanded, setExpanded] = useState(() => window.matchMedia('(min-width: 48rem)').matches)
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 48rem)')
    const update = () => setExpanded(desktop.matches)
    desktop.addEventListener('change', update)
    return () => desktop.removeEventListener('change', update)
  }, [])

  const name = displayName(profile)
  const words = name.split(/\s+/)
  const initials = words.slice(0, 2).map(word => Array.from(word)[0]).join('').toLocaleUpperCase()
  return (
    <div className={dark ? 'dark' : ''}>
      <div className="flex h-dvh overflow-hidden bg-[#fbf9fd] font-['Plus_Jakarta_Sans_Variable',sans-serif] text-[#262432] dark:bg-[#181720] dark:text-[#f3eff8] dark:scheme-dark">
        <DashboardSidebar expanded={expanded} onToggle={() => setExpanded(!expanded)} settings={settings} onDashboard={() => { setModal(null); onDashboard(); if (!matchMedia('(min-width:640px)').matches) setExpanded(false) }} onSettings={() => { onSettings(); if (!matchMedia('(min-width:640px)').matches) setExpanded(false) }} onLogout={confirmLogout} busy={busy} />
        <div className={`min-w-0 flex-1 flex-col ${expanded ? 'hidden sm:flex' : 'flex'}`}>
          <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#e6e2eb] bg-white px-3 shadow-sm sm:px-5 lg:px-7 dark:border-[#393542] dark:bg-[#211f29]">
            {settings ? <span className="text-xs font-medium">Settings</span> : <label className="flex h-8 min-w-0 max-w-md flex-1 items-center gap-2 rounded-lg border border-[#dedbe5] bg-[#faf9fc] px-2.5 text-[#675f72] dark:border-[#4a4455] dark:bg-[#302b39] dark:text-[#c2bbcc]">
              <Search size={14} className="shrink-0" /><input type="search" disabled aria-label="Search courses, documents, or notes" placeholder="Search courses, documents, or notes..." className="w-full min-w-0 bg-transparent text-xs placeholder:text-current" />
            </label>}
            <div className="flex shrink-0 items-center gap-1 sm:gap-3">
              <button type="button" aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleTheme} className="grid size-8 place-items-center rounded-full hover:bg-violet-100 dark:hover:bg-white/10">{dark ? <Sun size={15} /> : <Moon size={15} />}</button>
              <button type="button" onClick={() => settings ? setModal('view') : onOpenProfile()} aria-haspopup="dialog" aria-label="Profile" title="Profile" className="flex items-center gap-2 rounded-md text-xs font-semibold">
                <span aria-hidden="true" className="grid size-7 place-items-center overflow-hidden rounded-full bg-[#dedcf4] text-[10px] text-[#48416d]">
                  {avatar ? <img src={avatar} alt="" className="size-full object-cover" /> : initials}
                </span>
                {!settings && <span className="hidden max-w-36 truncate sm:block">{name}</span>}
              </button>
            </div>
          </header>
          <main aria-label={settings ? 'Settings' : 'Dashboard'} className="min-h-0 flex-1 overflow-y-auto">
            {settings ? <SettingsPage name={name} email={profile.email} initials={initials} avatar={avatar} details={details} theme={theme} selectTheme={selectTheme} onProfile={setModal} onSignedOut={onSignedOut} onLogout={confirmLogout} busy={busy} /> : <div className="mx-auto max-w-[1600px] space-y-4 px-3 py-5 sm:px-5 sm:py-6 lg:space-y-5 lg:px-7 lg:py-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="min-w-0 break-words text-xl font-bold tracking-tight sm:text-2xl lg:text-3xl">Welcome back, {profile.full_name ?? words[0]}</h1>
                <button disabled className="flex items-center gap-2 rounded-md bg-linear-to-r from-[#5b5a8b] to-violet-600 px-3 py-2 text-xs font-bold text-white"><Sparkles size={14} />Create New Course</button>
              </div>
              <DashboardOverview />
            </div>}
          </main>
        </div>
      </div>
      <LogoutModal ref={logoutDialog} onLogout={onLogout} />
      {(profileOpen || (settings && modal)) && <ProfileModal startEditing={modal === 'edit'} name={name} initials={initials} avatar={avatar} onPictureChange={updatePicture} onClose={settings ? () => setModal(null) : onCloseProfile}
        onSaved={updated => { setDetails(updated); onNameChange(updated.full_name) }} onExpired={onSignedOut} />}
    </div>
  )
}
