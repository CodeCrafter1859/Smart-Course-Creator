import { useEffect, useEffectEvent, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Camera, Moon, Sun, X } from 'lucide-react'
import { ApiError } from '../common/api/client'
import { getProfile, loadProfilePicture, removePicture, replacePicture, saveProfile, type ProfileDetails } from '../common/api/profile'
import { inputClass, labelClass } from '../features/auth/fieldStyles'
import { fields, profileChanges, profileDraft, today, type Draft } from '../features/profile/profileForm'

type Props = {
  name: string
  initials: string
  avatar: string
  onPictureChange: (picture: Blob | null) => void
  dark: boolean
  toggleTheme: () => void
  onClose: () => void
  onSaved: (profile: ProfileDetails) => void
  onExpired: (message: string) => void
}
const action = 'inline-flex items-center justify-center rounded-md px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7972b7] disabled:opacity-60 motion-reduce:transition-none min-h-7'
const button = action + ' border border-[#cecad7] bg-white text-[#504d71] hover:bg-[#f4f2f9] dark:border-[#554f60] dark:bg-[#24212d] dark:text-[#dfdaf2] dark:hover:bg-[#373241]'
const iconButton = 'grid size-7 shrink-0 place-items-center rounded-md text-[#5c586a] hover:bg-[#eeebf5] focus-visible:outline-2 focus-visible:outline-[#7972b7] dark:text-[#d4cedd] dark:hover:bg-[#373241] [@media(min-height:640px)]:size-9'
const primary = action + ' bg-[#5b5a8b] text-white hover:bg-[#4e4c79] dark:bg-[#69659b] dark:hover:bg-[#7873aa]'
const fieldGrid = 'col-span-full grid grid-cols-2 gap-2 min-[480px]:gap-3 [@media(min-width:560px)_and_(max-height:450px)]:grid-cols-4 [@media(max-height:450px)]:gap-1!'
const detailCell = 'min-w-0 rounded-md border border-[#efedf3] px-2.5 py-2 dark:border-[#403b4b] [@media(max-height:600px)]:py-1'
const detailLabel = 'text-[10px] font-medium leading-tight text-[#625e70] dark:text-[#c7c0d1]'
const detailValue = 'mt-0.5 whitespace-pre-wrap [overflow-wrap:anywhere] text-xs leading-4'
const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const compactInput = 'flex h-7 [@media(min-height:640px)]:h-9 min-w-0 rounded-md border border-[#b3b0bc] px-2 focus-within:border-[#5b5a8b] focus-within:ring-1 focus-within:ring-[#5b5a8b] dark:border-[#626070]'
const editFields = ['full_name', 'email', 'bio', 'occupation', 'date_of_birth', 'gender', 'country', 'state'] as const
const regionNames = new Intl.DisplayNames(['en'], { type: 'region' })
const countries = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ').map(code => regionNames.of(code)!).sort()
const accepted = 'image/jpeg,image/png,image/webp'

export function ProfileModal({ name, initials, avatar, onPictureChange, dark, toggleTheme, onClose, onSaved, onExpired }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const locked = useRef(false)
  const [saved, setSaved] = useState<ProfileDetails>()
  const [draft, setDraft] = useState<Draft>()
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
        const image = await loadProfilePicture(profile)
        if (active) onPictureChange(image)
      } catch (reason) { if (active) loadError(reason) }
      finally { if (active) setOperation('') }
    }
    void load()
    return () => { active = false }
  }, [attempt, onPictureChange])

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
      onPictureChange(replacement.blob)
      setNotice('Picture updated.')
    })
  }

  function remove() {
    void run('Removing picture…', async () => {
      await removePicture()
      onPictureChange(null)
      setSaved(previous => previous && { ...previous, profile_picture_url: null })
      setNotice('Picture removed.')
      setSaved(await getProfile())
    })
  }

  const details = saved && [
    ['Full Name', saved.full_name], ['Email Address', saved.email],
    ['Occupation', saved.occupation], ['Date of Birth', saved.date_of_birth && dateFormat.format(new Date(saved.date_of_birth + 'T00:00:00'))],
    ['Gender', saved.gender], ['Country', saved.country], ['State', saved.state],
    ['Account Creation Date', dateFormat.format(new Date(saved.created_at))],
    ['Last Updated Date', dateFormat.format(new Date(saved.updated_at))],
  ]
  const portrait = <div className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full border border-[#5b5a8b] bg-[#dedcf4] text-sm font-semibold text-[#48416d] min-[480px]:size-[62px] min-[480px]:in-data-[editing=true]:size-14 [@media(max-height:450px)]:size-9">
    {avatar ? <img src={avatar} alt="Profile picture" className="size-full object-cover" /> : initials}
  </div>
  return (
    <dialog ref={dialog} aria-labelledby="profile-title" onCancel={event => { event.preventDefault(); if (!locked.current) onClose() }}
      data-editing={Boolean(draft)} className="open:flex flex-col fixed inset-0 m-auto h-[39rem] max-h-[calc(100dvh-1rem)] [@media(min-width:560px)_and_(max-height:450px)]:h-80 w-[calc(100%-1rem)] max-w-[520px] overflow-auto [@media(min-width:560px)_and_(max-height:450px)]:max-w-3xl [@media(min-width:560px)_and_(max-height:450px)]:open:grid [@media(min-width:560px)_and_(max-height:450px)]:grid-cols-[1fr_auto] [@media(min-width:560px)_and_(max-height:450px)]:gap-y-1 [@media(min-width:560px)_and_(max-height:450px)]:px-2 [@media(min-width:560px)_and_(max-height:450px)]:py-1 rounded-xl border border-dashed border-[#9589df] bg-white font-['Plus_Jakarta_Sans_Variable',sans-serif] text-[#262432] shadow-2xl shadow-[#29223b]/15 backdrop:bg-[#272233]/35 dark:backdrop:bg-black/55 dark:border-[#484250] dark:bg-[#24212d] dark:text-[#f3eff8]">
      <header className="in-data-[editing=true]:bg-linear-to-br in-data-[editing=true]:from-violet-50 dark:in-data-[editing=true]:from-[#302b39] col-span-full flex items-center gap-2 border-b border-[#efedf3] p-3 min-[480px]:gap-3 min-[480px]:p-[18px] [@media(max-height:450px)]:p-1 dark:border-[#403b4b]">
        {draft ? <div className="min-w-0 flex-1">
          <h2 id="profile-title" className="text-sm font-semibold">Edit Profile</h2>
          <p className="text-[10px] text-[#625e70] dark:text-[#c7c0d1]">Update your personal information and public bio.</p>
        </div> : <>{portrait}
        <div className="min-w-0 flex-1">
          <h2 id="profile-title" className="sr-only">Profile</h2>
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <p className="min-w-0 break-words text-base font-semibold leading-tight">{saved?.full_name ?? name}</p>
            {saved?.occupation && <span className="max-w-full truncate rounded-full bg-[#dedcf4] px-2 py-0.5 text-[9px] font-medium text-[#48416d] dark:bg-[#403a59] dark:text-[#e5defc]">{saved.occupation}</span>}
          </div>
          {saved && <p className="mt-1 break-all text-[11px] leading-tight text-[#615d70] dark:text-[#c5bfcf]">{saved.email}</p>}
        </div></>}
        {/* <button type="button" onClick={toggleTheme} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} className={iconButton}>{dark ? <Sun size={15} /> : <Moon size={15} />}</button> */}
        <button type="button" disabled={busy && operation !== 'Loading profile…'} onClick={onClose} aria-label="Close profile" className={iconButton}><X size={16} /></button>
      </header>
      <div className="[@media(min-width:560px)_and_(max-height:450px)]:contents [@media(min-width:560px)_and_(max-height:450px)]:space-y-0 space-y-2 p-3 min-[480px]:space-y-4 min-[480px]:p-[18px]">
        {/* <p role="status" className="col-span-full text-xs leading-tight text-[#504d71] dark:text-[#d8d0f0] empty:hidden">{operation || notice}</p> */}
        {error && <p role="alert" className="col-span-full text-xs text-red-700 dark:text-red-300">{error}</p>}
        {!busy && (!saved || (saved.profile_picture_url && !avatar && error)) && <button type="button" className={button} onClick={() => setAttempt(n => n + 1)}>Retry loading profile</button>}
        {saved && <>
          {draft && <div className="col-span-full [@media(min-width:560px)_and_(max-height:450px)]:col-span-1 [@media(min-width:560px)_and_(max-height:450px)]:order-last flex items-center gap-3 border-b border-[#efedf3] pb-2 dark:border-[#403b4b] [@media(max-height:450px)]:pb-1">
            {portrait}
            <div>
              <p className={labelClass}>Profile Picture</p>
              <div className="flex flex-wrap gap-1.5">
            <input ref={fileInput} type="file" accept={accepted} aria-label="Profile picture file" hidden onChange={event => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              upload(file)
            }} />
            <button type="button" className={primary + ' gap-1'} disabled={busy} onClick={() => fileInput.current?.click()}><Camera aria-hidden="true" size={12} />Upload Photo</button>
            {saved.profile_picture_url && <button type="button" className={button + ' text-red-700 dark:text-red-300'} disabled={busy} onClick={remove}>Remove</button>}
              </div>
            </div>
          </div>}
          {draft ? <form id="profile-form" onSubmit={save} className={fieldGrid}>
            {editFields.map(key => {
              if (key === 'email') return <div key={key} className="min-w-0">
                <label htmlFor="profile-email" className={labelClass}>Email Address</label>
                <div className={compactInput}><input id="profile-email" type="email" readOnly value={saved.email} className={inputClass} /></div>
              </div>
              const props = {
                id: 'profile-' + key, value: draft[key], disabled: busy,
                onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft({ ...draft, [key]: event.target.value }),
              }
              return <div key={key} className={key === 'bio' || key === 'state' ? 'col-span-full [@media(min-width:560px)_and_(max-height:450px)]:col-span-2 min-w-0' : 'min-w-0'}>
                <label htmlFor={props.id} className={labelClass}>{fields[key][0]}</label>
                {key === 'bio' ? <textarea {...props} rows={2} className="block w-full rounded-md border border-[#b3b0bc] bg-transparent px-2 py-1 text-xs leading-tight focus-visible:outline-2 focus-visible:outline-[#7972b7] dark:border-[#626070]" /> :
                  <div className={compactInput}><input {...props} list={key === 'gender' || key === 'country' ? 'profile-options-' + key : undefined} autoFocus={key === 'full_name'} type={key === 'date_of_birth' ? 'date' : 'text'} max={key === 'date_of_birth' ? today() : undefined} className={inputClass} /></div>}
              </div>
            })}
            <datalist id="profile-options-gender">{['Female', 'Male', 'Non-binary', 'Prefer not to say'].map(value => <option key={value} value={value} />)}</datalist>
            <datalist id="profile-options-country">{countries.map(value => <option key={value} value={value} />)}</datalist>
            <div className="col-span-full flex flex-wrap justify-between gap-x-2 border-t border-[#efedf3] pt-2 text-[10px] text-[#625e70] dark:border-[#403b4b] dark:text-[#c7c0d1]">
              <span>Account created: {dateFormat.format(new Date(saved.created_at))}</span>
              <span>Last updated: {dateFormat.format(new Date(saved.updated_at))}</span>
            </div>
          </form> : <dl className={fieldGrid}>
            <div className="col-span-full [@media(min-width:560px)_and_(max-height:450px)]:col-span-2 mb-1 rounded-lg bg-[#f6f2fa] p-3 dark:bg-[#302b39] [@media(max-height:450px)]:mb-0 [@media(max-height:450px)]:p-1.5">
              <dt className={detailLabel}>Bio</dt>
              <dd className={detailValue}>{saved.bio || '—'}</dd>
            </div>
            {details?.map(([label, value]) => <div key={label} className={detailCell}>
              <dt className={detailLabel}>{label}</dt>
              <dd className={detailValue}>{value || '—'}</dd>
            </div>)}
          </dl>}
        </>}
      </div>
      <footer className="mt-auto shrink-0 [@media(min-width:560px)_and_(max-height:450px)]:order-last [@media(min-width:560px)_and_(max-height:450px)]:col-start-2 [@media(min-width:560px)_and_(max-height:450px)]:border-0 [@media(min-width:560px)_and_(max-height:450px)]:p-0 flex justify-end gap-2 [@media(min-width:640px)_and_(min-height:600px)]:px-6 [@media(min-height:640px)]:py-3 bg-white dark:bg-[#24212d] border-t border-[#efedf3] px-3 py-1.5 sm:px-4 dark:border-[#403b4b]">
        {draft ? <>
          <button type="button" className={button} disabled={busy} onClick={() => { setDraft(undefined); setError(''); setNotice('Edits cancelled.') }}>Cancel</button>
          <button key="save" className={primary} disabled={busy} type="submit" form="profile-form">Save Changes</button>
        </> : <>
          <button type="button" className={button} disabled={busy && operation !== 'Loading profile…'} onClick={onClose}>Close</button>
          <button key="edit" type="button" className={primary} disabled={busy || !saved} onClick={() => { if (saved) setDraft(profileDraft(saved)); setNotice('') }}>Edit Profile</button>
        </>}
      </footer>
    </dialog>
  )
}
