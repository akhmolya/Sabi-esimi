import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { supabase, type Profile } from './lib/supabase'
import { AvatarDirectoryContext, type AvatarProfile, useUserAvatarDirectory } from './UserAvatarContext'

export function UserAvatarProvider({ children }: { children: ReactNode }) {
  const [profiles, setProfiles] = useState<Map<string, AvatarProfile>>(new Map())
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function loadProfiles() {
      if (!supabase) {
        setLoading(false)
        return
      }
      const { data, error } = await supabase.from('profiles')
        .select('id,display_name,relation,avatar_url').order('created_at')
      if (error) throw error

      const rows = (data ?? []) as Array<Pick<Profile, 'id' | 'display_name' | 'relation' | 'avatar_url'>>
      const paths = rows.flatMap((profile) => profile.avatar_url ? [profile.avatar_url] : [])
      const urls = new Map<string, string>()
      if (paths.length) {
        const { data: signedUrls, error: signedError } = await supabase.storage.from('avatars')
          .createSignedUrls(paths, 86_400)
        if (signedError) throw signedError
        for (const result of signedUrls ?? []) {
          if (result.signedUrl && result.path) urls.set(result.path, result.signedUrl)
          else if (result.error) console.error('Unable to sign an avatar URL:', result.error)
        }
      }
      if (!active) return
      setProfiles(new Map(rows.map((profile) => [profile.id, {
        ...profile, signedUrl: profile.avatar_url ? urls.get(profile.avatar_url) ?? null : null,
        loading: false, version: 0,
      }])))
      setLoading(false)
    }

    void loadProfiles().catch((error: unknown) => {
      if (!active) return
      console.error('Unable to load user avatars:', error)
      setLoading(false)
    })
    return () => { active = false }
  }, [])

  const updateProfile = useCallback(async (
    profile: Pick<Profile, 'id' | 'display_name' | 'relation' | 'avatar_url'>,
    refreshAvatar = false,
  ) => {
    const previous = profiles.get(profile.id)
    const changed = refreshAvatar || previous?.avatar_url !== profile.avatar_url
    const nextVersion = (previous?.version ?? 0) + (changed ? 1 : 0)
    setProfiles((current) => new Map(current).set(profile.id, {
      ...profile,
      signedUrl: changed ? null : previous?.signedUrl ?? null,
      loading: changed && Boolean(profile.avatar_url && supabase),
      version: nextVersion,
    }))
    if (!changed || !profile.avatar_url || !supabase) return

    try {
      const { data, error } = await supabase.storage.from('avatars')
        .createSignedUrls([profile.avatar_url], 86_400)
      if (error) throw error
      const result = data?.[0]
      if (!result?.signedUrl) throw new Error(result?.error ?? 'Unable to sign the updated avatar.')
      setProfiles((current) => new Map(current).set(profile.id, {
        ...profile, signedUrl: result.signedUrl, loading: false, version: nextVersion,
      }))
    } catch (error) {
      setProfiles((current) => new Map(current).set(profile.id, {
        ...profile, signedUrl: null, loading: false, version: nextVersion,
      }))
      throw error
    }
  }, [profiles])

  const value = useMemo(() => ({ profiles, loading, updateProfile }), [profiles, loading, updateProfile])
  return <AvatarDirectoryContext.Provider value={value}>{children}</AvatarDirectoryContext.Provider>
}

export function UserAvatar({ userId, size, fallbackName, previewUrl }: {
  userId: string | null
  size: number
  fallbackName?: string
  previewUrl?: string
}) {
  const directory = useUserAvatarDirectory()
  const { t } = useTranslation()
  const profile = userId ? directory.profiles.get(userId) : undefined
  const source = previewUrl || profile?.signedUrl || ''
  const sourceKey = previewUrl || `${profile?.version ?? 0}:${source}`
  const [loadedSource, setLoadedSource] = useState('')
  const [failedSource, setFailedSource] = useState('')
  const [viewerOpen, setViewerOpen] = useState(false)
  const displayName = profile?.display_name || fallbackName || ''
  const initial = Array.from(displayName.trim())[0]?.toLocaleUpperCase() ?? '?'
  const identity = userId || displayName || 'unknown'
  let hash = 0
  for (const character of identity) hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  const tone = hash % 5
  const waiting = !previewUrl && (directory.loading || profile?.loading === true)
  const imageFailed = Boolean(source && failedSource === sourceKey)
  const imageReady = Boolean(source && loadedSource === sourceKey)
  const hasPhoto = Boolean(source && !imageFailed)

  const isLoading = waiting || Boolean(source && !imageFailed && !imageReady)
  useEffect(() => {
    if (!viewerOpen || !hasPhoto) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setViewerOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [viewerOpen, hasPhoto])

  return <>
    <span className={`user-avatar user-avatar--tone-${tone}${isLoading ? ' is-loading' : ''}`}
    style={{ width: size, height: size, fontSize: Math.max(12, size * .4) }}
    role={hasPhoto ? 'button' : undefined}
    tabIndex={hasPhoto ? 0 : undefined}
    aria-haspopup={hasPhoto ? 'dialog' : undefined}
    aria-label={hasPhoto ? t('photoEnlarge', { name: displayName }) : undefined}
    onClick={hasPhoto ? (event) => {
      event.preventDefault()
      event.stopPropagation()
      setViewerOpen(true)
    } : undefined}
    onKeyDown={hasPhoto ? (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        event.stopPropagation()
        setViewerOpen(true)
      }
    } : undefined}
    aria-hidden={hasPhoto ? undefined : true}>
    {source && !imageFailed && <img key={sourceKey} src={source} alt="" draggable={false}
      className={`user-avatar-image${imageReady ? ' is-visible' : ''}`}
      onLoad={() => setLoadedSource(sourceKey)} onError={() => setFailedSource(sourceKey)} />}
    {!source || imageFailed ? !waiting && <span>{initial}</span> : null}
    </span>
    {viewerOpen && hasPhoto && createPortal(
      <div className="avatar-viewer" role="presentation" onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        setViewerOpen(false)
      }}>
        <div className="avatar-viewer-dialog" role="dialog" aria-modal="true"
          aria-label={t('photoViewerLabel', { name: displayName })}
          onClick={(event) => event.stopPropagation()}>
          <button type="button" className="avatar-viewer-close" aria-label={t('photoClose')}
            onClick={() => setViewerOpen(false)}><X size={22} /></button>
          <img src={source} alt={displayName} onError={() => {
            setFailedSource(sourceKey)
            setViewerOpen(false)
          }} />
          {displayName && <span>{displayName}</span>}
        </div>
      </div>,
      document.body,
    )}
  </>
}
