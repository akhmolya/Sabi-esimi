import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase = url && anonKey
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null

export type Relation = 'mama' | 'papa' | 'ata' | 'aje' | 'tate'
export const relations: Relation[] = ['mama', 'papa', 'ata', 'aje', 'tate']

export interface Profile {
  id: string
  login: string
  display_name: string
  relation: Relation
  avatar_url: string | null
  is_organizer: boolean
  is_disabled: boolean
}

export interface NameCard {
  id: string
  author_id: string
  name: string
  why: string
  meaning: string | null
  created_at: string
  author_name: string
  author_relation: Relation
  average_rating: number
  rating_count: number
  comment_count: number
  my_rating: number | null
  archived: boolean
}
