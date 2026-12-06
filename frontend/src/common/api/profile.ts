import { authorized } from './auth'
import { request, sendRequest } from './client'

export type EditableProfile = Record<'full_name' | 'bio' | 'occupation' | 'date_of_birth' | 'gender' | 'country' | 'state', string | null>
export type ProfileDetails = EditableProfile & {
  user_id: string
  email: string
  created_at: string
  updated_at: string
  profile_picture_url: string | null
}

const path = '/api/profile'
const picturePath = path + '/picture'

export function getProfile() {
  return authorized(access => request<ProfileDetails>(path, 'GET', undefined, access))
}

export function saveProfile(changes: Partial<EditableProfile>) {
  return authorized(access => request<ProfileDetails>(path, 'PATCH', changes, access))
}

export function getPicture(url: string) {
  return authorized(async access => (await sendRequest(url, 'GET', undefined, access)).blob())
}

export function loadProfilePicture(profile: ProfileDetails) {
  return profile.profile_picture_url ? getPicture(profile.profile_picture_url) : null
}

export async function replacePicture(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPEG, PNG, or WebP image.')
  if (file.size > 5 * 1024 * 1024) throw new Error('Choose an image of 5 MiB or less.')
  const profile = await authorized(access => request<ProfileDetails>(picturePath, 'POST', file, access))
  if (!profile.profile_picture_url) throw new Error('The server did not return a picture.')
  return { profile, blob: await getPicture(profile.profile_picture_url) }
}

export function removePicture() {
  return authorized(access => request<void>(picturePath, 'DELETE', undefined, access))
}
