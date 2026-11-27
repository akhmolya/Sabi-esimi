import { createContext, useContext } from 'react'
import type { Profile } from './lib/supabase'

export type AvatarProfile = Pick<Profile, 'id' | 'display_name' | 'relation' | 'avatar_url'> & {
  signedUrl: string | null
  loading: boolean
  version: number
}

export type AvatarDirectory = {
  profiles: ReadonlyMap<string, AvatarProfile>
  loading: boolean
  updateProfile: (profile: Pick<Profile, 'id' | 'display_name' | 'relation' | 'avatar_url'>, refreshAvatar?: boolean) => Promise<void>
}

const emptyDirectory: AvatarDirectory = {
  profiles: new Map(),
  loading: false,
  updateProfile: async () => undefined,
}

export const AvatarDirectoryContext = createContext<AvatarDirectory>(emptyDirectory)

export function useUserAvatarDirectory() {
  return useContext(AvatarDirectoryContext)
}
