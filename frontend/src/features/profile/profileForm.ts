import type { EditableProfile } from '../../common/api/profile'

export const fields = {
  full_name: ['Full name', 200], bio: ['Bio', 2000], occupation: ['Occupation', 200],
  date_of_birth: ['Date of birth', 10], gender: ['Gender', 100], country: ['Country', 100], state: ['State', 100],
} as const
export type Field = keyof EditableProfile
export type Draft = Record<Field, string>
export const keys = Object.keys(fields) as Field[]

export function profileDraft(saved: EditableProfile): Draft {
  return Object.fromEntries(keys.map(key => [key, saved[key] ?? ''])) as Draft
}

export function today() {
  const now = new Date()
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
}

export function profileChanges(saved: EditableProfile, draft: Draft) {
  const changes: Partial<EditableProfile> = {}
  for (const key of keys) {
    const value = draft[key].trim() || null
    const [label, limit] = fields[key]
    if (value && Array.from(value).length > limit) throw new Error(`${label} must be ${limit} characters or fewer.`)
    if (key === 'date_of_birth' && value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value > today())) {
      throw new Error('Enter a date of birth on or before today.')
    }
    if (saved[key] !== value) changes[key] = value
  }
  return changes
}
