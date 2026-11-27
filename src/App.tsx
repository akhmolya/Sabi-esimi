import { createContext, useCallback, useContext, useEffect, useMemo, useState, type FormEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { AnimatePresence, MotionConfig, motion, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import {
  ArrowDownUp, ArrowLeft, ArrowRight, Award, Check, ChevronRight, CircleUserRound,
  Compass, Heart, House, Languages, LogOut, MessageCircle, Moon, Pencil, Plus, Search,
  Settings2, Star, Trash2, X,
} from 'lucide-react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { relations, supabase, type NameCard, type Profile, type Relation } from './lib/supabase'
import { AmbientClouds, SkyScene } from './SkyScene'
import { UserAvatar, UserAvatarProvider } from './UserAvatar'
import { useUserAvatarDirectory } from './UserAvatarContext'

const relationKeys = ['relationMama', 'relationPapa', 'relationAta', 'relationAje', 'relationTate'] as const
const stageKeys: Record<string, string> = {
  upcoming: 'upcoming', collect: 'collect', shortlist: 'shortlist', final: 'final', runoff: 'runoff', decision: 'decision',
}

function ArchivePage({ names }: { names: NameCard[] }) {
  const { t } = useTranslation()
  const { reducedMotion } = useAnimationPreferences()
  return <div className="page-stack">
    <PageHeading eyebrow={t('archive')} title={t('archive')} />
    <Link className="back-link" to="/names"><ArrowLeft size={17} />{t('allNames')}</Link>
    {names.length ? <motion.div className="name-grid" initial="hidden" animate="show" variants={{
      hidden: {}, show: { transition: { staggerChildren: reducedMotion ? 0 : .05 } },
    }}>{names.map((name) => <motion.div key={name.id}
      variants={{ hidden: { opacity: 0, y: reducedMotion ? 0 : 8 }, show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 220, damping: 24 } } }}>
      <NameCardView name={name} /></motion.div>)}</motion.div>
      : <EmptyPage text={t('archiveEmpty')} />}
  </div>
}
type FamilySettings = {
  family_name: string; father_name: string; shortlist_size: number; comparisons_per_day: number
  collect_start: string; collect_end: string; shortlist_start: string; shortlist_end: string
  final_start: string; final_end: string; runoff_start: string; runoff_end: string
  emergency_stage: string | null
}
const defaultFamilySettings: FamilySettings = {
  family_name: 'Ахтанов', father_name: 'Ақәділ', shortlist_size: 6, comparisons_per_day: 10,
  collect_start: '2026-11-27', collect_end: '2026-12-07',
  shortlist_start: '2026-12-07', shortlist_end: '2026-12-14',
  final_start: '2026-12-14', final_end: '2026-12-17',
  runoff_start: '2026-12-17', runoff_end: '2026-12-20', emergency_stage: null,
}
const FamilySettingsContext = createContext<FamilySettings>(defaultFamilySettings)
type AnimationPreferences = {
  reducedMotion: boolean
  forceAnimations: boolean
  setForceAnimations: (enabled: boolean) => void
}
const AnimationPreferencesContext = createContext<AnimationPreferences>({
  reducedMotion: false, forceAnimations: false, setForceAnimations: () => undefined,
})

function useAnimationPreferences() {
  return useContext(AnimationPreferencesContext)
}

function AnimatedNumber({ value, replayKey = 0 }: { value: number; replayKey?: number }) {
  const { reducedMotion } = useAnimationPreferences()
  const count = useSpring(0, { stiffness: 75, damping: 20, mass: 0.8 })
  const rounded = useTransform(count, (latest) => Math.round(latest))
  useEffect(() => {
    if (reducedMotion) { count.set(value); return }
    count.set(0)
    const frame = window.requestAnimationFrame(() => count.set(value))
    return () => window.cancelAnimationFrame(frame)
  }, [count, reducedMotion, replayKey, value])
  return reducedMotion ? <>{value}</> : <motion.span>{rounded}</motion.span>
}

function LetterName({ name, layoutId, heading = false }: { name: string; layoutId?: string; heading?: boolean }) {
  const { reducedMotion } = useAnimationPreferences()
  const Tag = heading ? motion.h1 : motion.span
  return <Tag layoutId={layoutId} className={heading ? undefined : 'name-title'}>
    {reducedMotion ? name : Array.from(name).map((letter, index) =>
      <motion.span key={`${index}-${letter}`} className="name-letter"
        initial={{ opacity: 0, y: 7 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 240, damping: 21, delay: Math.min(index * 0.025, 0.35) }}>
        {letter === ' ' ? '\u00a0' : letter}
      </motion.span>)}
  </Tag>
}

function useFamilyAuth() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(Boolean(supabase))

  const loadProfile = useCallback(async (userId: string) => {
    if (!supabase) return
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
    if (error) throw error
    setProfile(data as Profile | null)
  }, [])

  useEffect(() => {
    if (!supabase) return
    let active = true
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      if (data.session) await loadProfile(data.session.user.id)
      setLoading(false)
    }).catch(() => setLoading(false))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return
      if (!session) {
        setProfile(null)
        setLoading(false)
        return
      }
      window.setTimeout(() => {
        void loadProfile(session.user.id).finally(() => setLoading(false))
      }, 0)
    })
    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [loadProfile])

  return { profile, setProfile, loading }
}

function YurtMark({ small = false, animated = false }: { small?: boolean; animated?: boolean }) {
  return (
    <svg className={small ? 'yurt-mark yurt-mark--small' : 'yurt-mark'} viewBox="0 0 100 76" aria-hidden="true">
      {animated ? <>
        <motion.path d="M13 57a37 37 0 0 1 74 0M22 57a28 28 0 0 1 56 0M32 57a18 18 0 0 1 36 0M50 8v49M25 25l25 32 25-32M13 57h74M50 57V24"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
          transition={{ type: 'spring', stiffness: 18, damping: 9, delay: .2 }} />
        <motion.path d="M37 67h26M43 72h14" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
          transition={{ type: 'spring', stiffness: 22, damping: 10, delay: .75 }} />
      </> : <>
        <path d="M13 57a37 37 0 0 1 74 0M22 57a28 28 0 0 1 56 0M32 57a18 18 0 0 1 36 0M50 8v49M25 25l25 32 25-32M13 57h74M50 57V24" />
        <path d="M37 67h26M43 72h14" />
      </>}
    </svg>
  )
}

function LoadingScreen() {
  const { reducedMotion } = useAnimationPreferences()
  return <div className="loading-screen">
    <motion.div className="loading-mark" animate={reducedMotion ? undefined : { y: [0, -4, 0] }}
      transition={{ type: 'spring', stiffness: 130, damping: 12, repeat: Infinity, repeatDelay: .18 }}>
      <YurtMark />
    </motion.div>
    <SkeletonLine className="skeleton-line--long" />
    <SkeletonLine className="skeleton-line--short" />
  </div>
}

function SkeletonLine({ className = '' }: { className?: string }) {
  const { reducedMotion } = useAnimationPreferences()
  return <span className={`skeleton-line ${className}`}>
    <motion.i className="skeleton-line-shine" initial={{ x: '-110%' }}
      animate={reducedMotion ? { x: 0 } : { x: '170%' }}
      transition={reducedMotion ? { duration: .01 } : { type: 'spring', stiffness: 45, damping: 12, repeat: Infinity, repeatDelay: .35 }} />
  </span>
}

function Relations({ value, onChange }: { value: Relation; onChange: (value: Relation) => void }) {
  const { t } = useTranslation()
  return (
    <div className="relation-grid" role="group" aria-label={t('relation')}>
      {relations.map((relation, index) => (
        <button key={relation} type="button" className={`relation-pill ${value === relation ? 'is-selected' : ''}`}
          aria-pressed={value === relation} onClick={() => onChange(relation)}>
          {t(relationKeys[index])}
        </button>
      ))}
    </div>
  )
}

function AuthScreen({ setup = false, initialDisplayName = '', initialRelation = 'aje' }: {
  setup?: boolean; initialDisplayName?: string; initialRelation?: Relation
}) {
  const { t, i18n } = useTranslation()
  const { reducedMotion } = useAnimationPreferences()
  const navigate = useNavigate()
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState(initialDisplayName)
  const [relation, setRelation] = useState<Relation>(initialRelation)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [welcomeOpen, setWelcomeOpen] = useState(false)
  const { token = '' } = useParams()
  const location = useLocation()
  const invite = location.pathname.startsWith('/join/')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (!/^[a-zA-Zа-яА-ЯёЁәғқңөұүһіӘҒҚҢӨҰҮҺІ0-9._-]{2,32}$/u.test(login.trim())) {
      setError(t('loginInvalid'))
      return
    }
    if (password.length < 6) {
      setError(t('passwordShort'))
      return
    }
    if ((invite || setup) && !displayName.trim()) {
      setError(t('displayNameRequired'))
      return
    }
    if (!supabase) {
      setError(t('missingConfig'))
      return
    }
    setBusy(true)
    try {
      if (invite || setup) {
        const { error: functionError } = await supabase.functions.invoke(setup ? 'register' : 'register', {
          body: {
            token: invite ? token : undefined,
            login: login.trim(),
            password,
            display_name: displayName.trim(),
            relation,
            bootstrap: setup,
          },
        })
        if (functionError) throw functionError
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: `${login.trim()}@sabige.local`, password,
        })
        if (signInError) throw signInError
        if (invite) {
          setWelcomeOpen(true)
        } else navigate('/', { replace: true })
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: `${login.trim()}@sabige.local`, password,
        })
        if (signInError) throw signInError
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : ''
      setError(invite && /invite|token|expired|invalid/i.test(message) ? t('invalidInvite') : t('loginError'))
    } finally {
      setBusy(false)
    }
  }

  if (welcomeOpen) return <YurtWelcome onDone={() => navigate('/', { replace: true })} />

  return (
    <main className="auth-page">
      <SkyScene mode="auth" reducedMotion={reducedMotion} />
      <section className="auth-card">
        <Link className="brand-lockup" to="/"><YurtMark small /><span>{t('brand')}</span></Link>
        <span className="eyebrow">{setup ? t('setupHint') : invite ? t('invited') : t('topLabel')}</span>
        <h1>{setup ? t('setup') : invite ? t('invited') : t('closed')}</h1>
        {!invite && !setup && <p className="muted auth-hint">{t('inviteHint')}</p>}
        {invite && <p className="muted auth-hint">{t('invited')}</p>}
        <form className="auth-form" noValidate onSubmit={(event) => void submit(event)}>
          <label>{t('login')}<input required autoComplete="username" value={login}
            onChange={(event) => setLogin(event.target.value)} minLength={2} maxLength={32} /></label>
          <label>{t('password')}<span className="password-field">
            <input required autoComplete={invite || setup ? 'new-password' : 'current-password'}
              type={showPassword ? 'text' : 'password'} value={password}
              onChange={(event) => setPassword(event.target.value)} minLength={6} />
            <button type="button" className="text-button" onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? t('hidePassword') : t('showPassword')}
            </button>
          </span></label>
          {(invite || setup) && <>
            <label>{t('displayName')}<input required value={displayName}
              onChange={(event) => setDisplayName(event.target.value)} /></label>
            <div className="field-label">{t('relation')}</div>
            <Relations value={relation} onChange={setRelation} />
          </>}
          {error && <p role="alert" className="form-error">{error}</p>}
          <button className="button button--primary button--wide" disabled={busy}>
            {busy ? t('signingIn') : invite || setup ? t('register') : t('signIn')}
            <ArrowRight size={18} />
          </button>
        </form>
        <div className="auth-language">
          <Languages size={16} />
          <button onClick={() => { void i18n.changeLanguage('kk'); localStorage.setItem('sabige-language', 'kk') }}>{t('kazakh')}</button>
          <span>·</span>
          <button onClick={() => { void i18n.changeLanguage('ru'); localStorage.setItem('sabige-language', 'ru') }}>{t('russian')}</button>
        </div>
      </section>
      <p className="auth-footer">{t('familyTagline')}</p>
    </main>
  )
}

function Protected({ children, profile, loading }: { children: ReactNode; profile: Profile | null; loading: boolean }) {
  if (loading) return <LoadingScreen />
  if (!profile || profile.is_disabled) return <Navigate to="/login" replace />
  return <>{children}</>
}

function YurtWelcome({ onDone }: { onDone?: () => void }) {
  const { t } = useTranslation()
  const { reducedMotion } = useAnimationPreferences()
  useEffect(() => {
    if (!onDone) return
    const timer = window.setTimeout(onDone, 1800)
    return () => window.clearTimeout(timer)
  }, [onDone])
  return <main className="yurt-welcome" aria-live="polite">
    <motion.div className="yurt-welcome-door yurt-welcome-door--left"
      initial={{ x: 0 }} animate={{ x: reducedMotion ? 0 : '-105%' }}
      transition={{ type: 'spring', stiffness: 90, damping: 20 }} />
    <motion.div className="yurt-welcome-door yurt-welcome-door--right"
      initial={{ x: 0 }} animate={{ x: reducedMotion ? 0 : '105%' }}
      transition={{ type: 'spring', stiffness: 90, damping: 20 }} />
    <motion.div className="yurt-welcome-content" initial={{ opacity: 0, scale: reducedMotion ? 1 : .96 }}
      animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 150, damping: 20 }}>
      <YurtMark /><span className="eyebrow">{t('invited')}</span><h1>{t('welcomeFamily')}</h1>
    </motion.div>
  </main>
}

function AppShell(props: { profile: Profile; onProfile: (profile: Profile) => void }) {
  return <UserAvatarProvider><AppShellContent {...props} /></UserAvatarProvider>
}

function AppShellContent({ profile, onProfile }: { profile: Profile; onProfile: (profile: Profile) => void }) {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const { reducedMotion, forceAnimations, setForceAnimations } = useAnimationPreferences()
  const [names, setNames] = useState<NameCard[]>([])
  const [events, setEvents] = useState<Array<{
    id: string; actor_id: string | null; actor_name: string | null; text: string; created_at: string
  }>>([])
  const [stage, setStage] = useState('upcoming')
  const [familySettings, setFamilySettings] = useState(defaultFamilySettings)
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('popular')
  const [showMyNames, setShowMyNames] = useState(false)
  const [modal, setModal] = useState(false)
  const [notice, setNotice] = useState('')
  const [dark, setDark] = useState(localStorage.getItem('sabige-dark') === 'true')

  const refresh = useCallback(async () => {
    if (!supabase) return
    const [{ data: cards, error }, { data: currentStage, error: stageError }, { data: settingsData, error: settingsError }] = await Promise.all([
      supabase.rpc('get_name_cards'),
      supabase.rpc('current_stage'),
      supabase.from('settings').select('*').eq('singleton', true).single(),
    ])
    if (error || stageError || settingsError) {
      setNotice(error?.message ?? stageError?.message ?? settingsError?.message ?? '')
      return
    }
    setNames((cards ?? []) as NameCard[])
    setFamilySettings(settingsData as FamilySettings)
    if (typeof currentStage === 'string') setStage(currentStage)
  }, [])

  const refreshEvents = useCallback(async () => {
    if (!supabase) return
    const { data, error } = await supabase.from('events')
      .select('id,actor_id,event_type,created_at,actor:profiles!events_actor_id_fkey(display_name,relation),subject:names!events_name_id_fkey(name,archived)')
      .order('created_at', { ascending: false }).limit(50)
    if (error) { setNotice(error.message); return }
    setEvents((data ?? []).filter((event) => {
      if (event.event_type !== 'name_added' && event.event_type !== 'comment_added') return true
      const subject = event.subject as unknown as { name: string; archived: boolean } | null
      return subject !== null && !subject.archived
    }).slice(0, 7).map((event) => {
      const actor = event.actor as unknown as { display_name: string; relation: Relation } | null
      const subject = event.subject as unknown as { name: string; archived: boolean } | null
      const relation = actor ? t(relationKeys[relations.indexOf(actor.relation)]) : ''
      const eventText = event.event_type === 'name_added'
        ? t('activityNameAdded', { name: actor?.display_name ?? '', relation, childName: subject?.name ?? '' })
        : event.event_type === 'comment_added'
          ? t('activityCommentAdded', { name: actor?.display_name ?? '', relation, childName: subject?.name ?? '' })
          : t('activityUpdate')
      return {
        id: event.id, actor_id: event.actor_id, actor_name: actor?.display_name ?? null,
        text: eventText, created_at: event.created_at,
      }
    }))
  }, [t])

  useEffect(() => {
    void refresh()
    void refreshEvents()
    const client = supabase
    if (!client) return
    const channel = client.channel('family-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'names' }, () => {
        void refresh()
        void refreshEvents()
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'events' }, () => {
        void refresh()
        void refreshEvents()
      })
      .subscribe()
    return () => { void client.removeChannel(channel) }
  }, [refresh, refreshEvents])

  useEffect(() => {
    let timer: number
    const refreshAtAlmatyMidnight = () => {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Almaty', year: 'numeric', month: '2-digit', day: '2-digit',
      }).formatToParts(new Date())
      const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? ''
      const current = `${part('year')}-${part('month')}-${part('day')}`
      const midnight = Date.parse(`${current}T00:00:00+05:00`) + 86_400_000
      timer = window.setTimeout(() => {
        void refresh()
        refreshAtAlmatyMidnight()
      }, Math.max(1000, midnight - Date.now() + 250))
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    refreshAtAlmatyMidnight()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refresh])

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('sabige-dark', String(dark))
  }, [dark])

  const filtered = useMemo(() => {
    let list = names.filter((name) => !name.archived && name.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()))
    if (showMyNames) list = list.filter((name) => name.author_id === profile.id)
    if (sort === 'newest') list = [...list].sort((a, b) => b.created_at.localeCompare(a.created_at))
    else if (sort === 'unrated') list = list.filter((name) => !name.my_rating)
    else list = [...list].sort((a, b) => b.average_rating - a.average_rating)
    return list
  }, [names, profile.id, search, showMyNames, sort])

  async function signOut() {
    if (supabase) {
      const { error } = await supabase.auth.signOut()
      if (error) { setNotice(error.message); return }
    }
    navigate('/login')
  }
  const flash = useCallback((message: string) => {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 3500)
  }, [])

  const path = location.pathname
  const detailMatch = path.match(/^\/names\/([^/]+)$/)
  const activeTab = path.startsWith('/names') || path === '/archive' ? 'names' : path.startsWith('/compare') ? 'compare'
    : path.startsWith('/profile') || path.startsWith('/settings') || path.startsWith('/dev') ? 'profile' : 'home'
  const phaseLabel = stageKeys[stage] ? t(stageKeys[stage]) : t('collect')
  const stageLinks = stage === 'collect' || stage === 'upcoming' ? '/names' : stage === 'shortlist' ? '/compare'
    : stage === 'final' || stage === 'runoff' ? '/final' : '/results'
  const endDateKey: Record<string, keyof FamilySettings> = {
    upcoming: 'collect_start', collect: 'collect_end', shortlist: 'shortlist_end',
    final: 'final_end', runoff: 'runoff_end',
  }
  const deadlineDate = endDateKey[stage] ? familySettings[endDateKey[stage]] : ''
  const stageEnd = deadlineDate ? new Date(`${deadlineDate}T00:00:00+05:00`) : null
  const transition = reducedMotion ? { duration: 0.01 } : { type: 'spring' as const, stiffness: 220, damping: 26 }
  const selectedName = detailMatch ? names.find((name) => name.id === detailMatch[1]) : undefined

  return (
    <FamilySettingsContext.Provider value={familySettings}><div className="app-shell">
      <AmbientClouds reducedMotion={reducedMotion} />
      <header className="topbar">
        <Link to="/" className="brand-lockup"><YurtMark small /><span>{t('brand')}</span></Link>
        <div className="topbar-right">
          <button className="icon-button theme-toggle" aria-label={t('theme')} onClick={() => setDark(!dark)}>
            <Moon size={18} />
          </button>
          {profile.is_organizer && <Link className="top-settings" to="/settings"><Settings2 size={17} />{t('settings')}</Link>}
          <div className="user-chip">
            <UserAvatar userId={profile.id} size={44} fallbackName={profile.display_name} />
            <Link to="/profile" className="user-chip-label"><strong>{profile.display_name}</strong>
              <small>· {t(relationKeys[relations.indexOf(profile.relation)])}</small>
            </Link>
          </div>
        </div>
      </header>
      <main className="main-content">
        <AnimatePresence mode="sync">
          <motion.div key={path} initial={{ opacity: 0, x: reducedMotion ? 0 : 12, y: reducedMotion ? 0 : 5 }}
            animate={{ opacity: 1, x: 0, y: 0 }} exit={{ opacity: 0, x: reducedMotion ? 0 : -8 }}
            transition={transition} className="route-transition">
            {path === '/' && <HomePage profile={profile} names={names} events={events} stage={stage}
              stageLabel={phaseLabel} stageLink={stageLinks} stageEnd={stageEnd}
              onSuggest={() => setModal(true)} />}
            {path === '/names' && <NamesPage names={filtered} allCount={names.filter((name) => !name.archived).length} search={search}
              setSearch={setSearch} sort={sort} setSort={setSort} showMyNames={showMyNames}
              setShowMyNames={setShowMyNames} onSuggest={() => setModal(true)} stage={stage} />}
            {path === '/archive' && <ArchivePage names={names.filter((name) => name.archived)} />}
            {detailMatch && selectedName && <NameDetailPage name={selectedName} profile={profile} onNotice={flash} />}
            {detailMatch && !selectedName && <EmptyPage text={t('noNames')} />}
            {path === '/compare' && <ComparePage onNotice={flash} />}
            {path === '/final' && (stage === 'final' || stage === 'runoff'
              ? <FinalPage onNotice={flash} /> : <Navigate to={stage === 'decision' ? '/results' : '/'} replace />)}
            {path === '/results' && (stage === 'decision' ? <ResultsPage names={names} /> : <Navigate to="/" replace />)}
            {path === '/profile' && <ProfilePage profile={profile} names={names} onProfile={onProfile} onSignOut={() => void signOut()} />}
            {path === '/settings' && (profile.is_organizer
              ? <SettingsPage onNotice={flash} onSettings={(updated) => {
                setFamilySettings(updated)
                void refresh()
              }} forceAnimations={forceAnimations} onForceAnimations={setForceAnimations} />
              : <Navigate to="/" replace />)}
            {path === '/dev/animations' && (profile.is_organizer
              ? <AnimationLab /> : <Navigate to="/" replace />)}
            {!['/', '/names', '/archive', '/compare', '/final', '/results', '/profile', '/settings', '/dev/animations'].includes(path) && !detailMatch &&
              <EmptyPage text={t('noNames')} />}
          </motion.div>
        </AnimatePresence>
      </main>
      <nav className="bottom-nav" aria-label={t('navigation')}>
        {[
          { to: '/', id: 'home', icon: House },
          { to: '/names', id: 'names', icon: Compass },
          { to: '/compare', id: 'compare', icon: ArrowDownUp },
          { to: '/profile', id: 'profile', icon: CircleUserRound },
        ].map(({ to, id, icon: Icon }) => (
          <Link key={id} to={to} className={activeTab === id ? 'nav-item is-active' : 'nav-item'}>
            <Icon size={20} strokeWidth={activeTab === id ? 2.2 : 1.7} /><span>{t(id)}</span>
          </Link>
        ))}
      </nav>
      <AnimatePresence>{notice && <motion.div className="toast" initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={transition}
        role="status">{notice}</motion.div>}</AnimatePresence>
      {modal && <SuggestModal stage={stage} onClose={() => setModal(false)}
        onSubmitted={() => { setModal(false); void refresh(); flash(t('saved')) }} />}
    </div></FamilySettingsContext.Provider>
  )
}

function PageHeading({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1></div>{action}</div>
}

function OrnamentLine() {
  return <div className="ornament-line" aria-hidden="true"><span /><i /><span /></div>
}

function StageWheel({ stage }: { stage: string }) {
  const stages = ['collect', 'shortlist', 'final', 'decision']
  const index = Math.max(0, stages.indexOf(stage === 'runoff' ? 'final' : stage))
  const { t } = useTranslation()
  const { reducedMotion } = useAnimationPreferences()
  return <div className="stage-wheel" aria-label={t('stageProgress', { current: index + 1 })}>
    <div className="stage-wheel-segments" aria-hidden="true">
      {stages.map((item, segment) => <motion.i key={item}
        initial={{ opacity: 0, scale: reducedMotion ? 1 : .5 }}
        animate={{ opacity: reducedMotion ? .8 : segment <= index ? 1 : .22, scale: reducedMotion ? 1 : segment <= index ? 1 : .82 }}
        transition={{ type: 'spring', stiffness: 190, damping: 17, delay: reducedMotion ? 0 : segment * .06 }} />)}
    </div>
    <YurtMark />
    <div className="stage-wheel-caption"><AnimatedNumber value={index + 1} /><span> / 4</span></div>
  </div>
}

function HomePage({ profile, names, events, stage, stageLabel, stageLink, stageEnd, onSuggest }: {
  profile: Profile; names: NameCard[]
  events: Array<{ id: string; actor_id: string | null; actor_name: string | null; text: string; created_at: string }>
  stage: string; stageLabel: string; stageLink: string; stageEnd: Date | null
  onSuggest: () => void
}) {
  const { t, i18n } = useTranslation()
  const { reducedMotion } = useAnimationPreferences()
  const top = names.filter((name) => !name.archived).sort((a, b) => b.average_rating - a.average_rating).slice(0, 5)
  const unrated = names.filter((name) => !name.archived && !name.my_rating).length
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    const initial = window.setTimeout(() => setNow(Date.now()), 0)
    return () => { window.clearInterval(timer); window.clearTimeout(initial) }
  }, [])
  const daysUntilEnd = stageEnd && now
    ? Math.max(0, Math.ceil((stageEnd.getTime() - now) / 86_400_000)) : null
  return <div className="page-stack">
    <section className="welcome-row">
      <div className="welcome-greeting">
        <UserAvatar userId={profile.id} size={40} fallbackName={profile.display_name} />
        <div className="welcome-greeting-copy">
          <span className="eyebrow">{now ? new Intl.DateTimeFormat(i18n.language === 'ru' ? 'ru-KZ' : 'kk-KZ',
            { dateStyle: 'full', timeZone: 'Asia/Almaty' }).format(new Date(now)) : ''}</span>
          <h1>{t('hello', { name: profile.display_name })}</h1>
          <p className="user-relation">{t(relationKeys[relations.indexOf(profile.relation)])}</p>
          <p className="muted">{t('settingIntro')}</p>
        </div>
      </div>
      <StageWheel stage={stage} />
    </section>
    <section className="stage-card">
      <div className="stage-card-main"><span className="eyebrow">{t('stage')}</span><h2>{stageLabel}</h2>
        <p>{stage === 'collect' ? t('collectPrompt') : stage === 'upcoming' ? t('beforeCollection') : stage === 'decision' ? t('decisionPrompt') : t('stageClosed')}</p>
        {stage === 'collect'
          ? <button className="button button--primary" onClick={onSuggest}>{t('suggestName')}<ArrowRight size={18} /></button>
          : <Link className="button button--primary" to={stageLink}>
            {stage === 'upcoming' ? t('beforeCollection') : stage === 'shortlist' ? t('compareTitle')
              : stage === 'decision' ? t('results') : t('ballot')}
            <ArrowRight size={18} /></Link>}
      </div>
      {daysUntilEnd !== null && <div className="stage-date"><span>{t('daysLeft')}</span><strong><AnimatedNumber value={daysUntilEnd} /></strong><small>{t('days')}</small></div>}
      <div className="stage-progress"><motion.i initial={{ scaleX: 0 }}
        animate={{ scaleX: (stage === 'collect' ? 28 : stage === 'shortlist' ? 54 : stage === 'final' ? 78 : 100) / 100 }}
        transition={reducedMotion ? { duration: .01 } : { type: 'spring', stiffness: 100, damping: 20 }} /></div>
    </section>
    <OrnamentLine />
    <section className="content-section">
      <div className="section-heading"><div><span className="eyebrow">{t('familyChoice')}</span><h2>{t('featured')}</h2></div>
        <Link className="subtle-link" to="/names">{t('allNames')} <ChevronRight size={17} /></Link></div>
      {top.length ? <motion.div className="leader-list" initial="hidden" animate="show" variants={{
        hidden: {}, show: { transition: { staggerChildren: reducedMotion ? 0 : .05 } },
      }}>{top.map((name, index) => <motion.div key={name.id} variants={{
        hidden: { opacity: 0, y: reducedMotion ? 0 : 8 },
        show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 220, damping: 24 } },
      }} whileHover={reducedMotion ? undefined : { x: 4 }} transition={{ type: 'spring', stiffness: 260, damping: 22 }}>
      <Link className="leader-row" to={`/names/${name.id}`}>
        <span className="leader-rank">{String(index + 1).padStart(2, '0')}</span><span className="leader-name">{name.name}</span>
        <span className="leader-score"><Star size={15} fill="currentColor" />{name.average_rating.toFixed(1)}</span>
        <ChevronRight className="leader-arrow" size={18} /></Link></motion.div>)}</motion.div>
        : <EmptyPage text={t('noNames')} compact />}
    </section>
    <section className="activity-section">
      <div className="section-heading"><div><span className="eyebrow">{t('liveFeed')}</span><h2>{t('activity')}</h2></div><span className="live-dot" /></div>
      {events.length ? <div className="activity-list"><AnimatePresence initial={false}>{events.slice(0, 5).map((event) => <motion.div className="activity-item" key={event.id}
        initial={{ opacity: 0, y: reducedMotion ? 0 : -12 }} animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: reducedMotion ? 0 : -8 }}
        transition={reducedMotion ? { duration: .01 } : { type: 'spring', stiffness: 220, damping: 24 }}>
        {event.actor_id
          ? <UserAvatar userId={event.actor_id} size={40} fallbackName={event.actor_name ?? undefined} />
          : <span className="activity-marker" />}
        <p>{event.text}</p><time>{new Intl.DateTimeFormat(i18n.language === 'ru' ? 'ru-KZ' : 'kk-KZ', { hour: '2-digit', minute: '2-digit' }).format(new Date(event.created_at))}</time>
      </motion.div>)}</AnimatePresence></div> : <p className="muted small-copy">{t('noEvents')}</p>}
    </section>
    {unrated > 0 && <Link className="nudge-card" to="/names"><span><Award size={21} /></span><strong>{t('unrated', { count: unrated })}</strong><ArrowRight size={18} /></Link>}
  </div>
}

function EmptyPage({ text, compact = false }: { text: string; compact?: boolean }) {
  return <div className={`empty-state ${compact ? 'empty-state--compact' : ''}`}><YurtMark /><p>{text}</p></div>
}

function NameCardView({ name }: { name: NameCard }) {
  const { t } = useTranslation()
  const familySettings = useContext(FamilySettingsContext)
  const { reducedMotion } = useAnimationPreferences()
  function tiltCard(event: ReactPointerEvent<HTMLAnchorElement>) {
    if (reducedMotion) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width
    const y = (event.clientY - bounds.top) / bounds.height
    event.currentTarget.style.setProperty('--tilt-x', `${(0.5 - y) * 12}deg`)
    event.currentTarget.style.setProperty('--tilt-y', `${(x - 0.5) * 14}deg`)
    event.currentTarget.style.setProperty('--shine-x', `${x * 100}%`)
    event.currentTarget.style.setProperty('--shine-y', `${y * 100}%`)
    event.currentTarget.style.setProperty('--shine-opacity', '.8')
  }
  function resetCardTilt(event: ReactPointerEvent<HTMLAnchorElement>) {
    event.currentTarget.style.setProperty('--tilt-x', '0deg')
    event.currentTarget.style.setProperty('--tilt-y', '0deg')
    event.currentTarget.style.setProperty('--shine-x', '50%')
    event.currentTarget.style.setProperty('--shine-y', '30%')
    event.currentTarget.style.setProperty('--shine-opacity', '0')
  }
  return <motion.div className="name-card-motion" whileHover={reducedMotion ? undefined : { y: -3 }}
    whileTap={reducedMotion ? undefined : { scale: .99 }}
    transition={reducedMotion ? { duration: .01 } : { type: 'spring', stiffness: 240, damping: 20 }}>
  <Link to={`/names/${name.id}`} className="name-card" onPointerMove={tiltCard} onPointerLeave={resetCardTilt}>
    <div className="name-card-top"><LetterName name={name.name} layoutId={`family-name-${name.id}`} /><span className="rating-badge"><Star size={14} fill="currentColor" />{name.average_rating.toFixed(1)}</span></div>
    <p className="name-full">{t('fullName', { name: name.name, father: familySettings.father_name, family: familySettings.family_name })}</p>
    <div className="name-card-bottom"><span className="author-chip">
      <UserAvatar userId={name.author_id} size={36} fallbackName={name.author_name} />
      <span className="author-tag">{name.author_name} · {t(relationKeys[relations.indexOf(name.author_relation)])}</span>
    </span>
      <span className="rating-count">{name.my_rating && <span className="rated-mark"><Check size={13} />{t('youRated')}</span>}
        <MessageCircle size={14} />{name.comment_count}</span></div>
  </Link></motion.div>
}

function NamesPage({ names, allCount, search, setSearch, sort, setSort, showMyNames, setShowMyNames, onSuggest, stage }: {
  names: NameCard[]; allCount: number; search: string; setSearch: (value: string) => void
  sort: string; setSort: (value: string) => void; showMyNames: boolean; setShowMyNames: (value: boolean) => void
  onSuggest: () => void; stage: string
}) {
  const { t } = useTranslation()
  const { reducedMotion } = useAnimationPreferences()
  const canSuggest = stage === 'collect'
  return <div className="page-stack">
    <PageHeading eyebrow={t('nameCountLabel', { count: allCount })} title={t('allNames')} action={<div className="heading-actions">
      <Link to="/archive" className="subtle-link">{t('archive')}<ChevronRight size={17} /></Link>
      {canSuggest && <button className="button button--primary" onClick={onSuggest}><Plus size={18} />{t('suggestName')}</button>}
    </div>} />
    <div className="list-tools">
      <label className="search-field"><Search size={18} /><input placeholder={t('search')} value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      <select aria-label={t('popular')} value={sort} onChange={(e) => setSort(e.target.value)}>
        <option value="popular">{t('popular')}</option><option value="newest">{t('newest')}</option><option value="unrated">{t('unratedOnly')}</option>
      </select>
      <button className={`filter-button ${showMyNames ? 'is-selected' : ''}`} onClick={() => setShowMyNames(!showMyNames)}>{t('myNames')}</button>
    </div>
    {names.length ? <motion.div className="name-grid" initial="hidden" animate="show" variants={{
      hidden: {}, show: { transition: { staggerChildren: reducedMotion ? 0 : 0.05 } },
    }}>{names.map((name) => <motion.div key={name.id} variants={{
      hidden: { opacity: 0, y: reducedMotion ? 0 : 8 },
      show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 220, damping: 24 } },
    }}><NameCardView name={name} /></motion.div>)}</motion.div> : <EmptyPage text={t('noNames')} />}
  </div>
}

function SuggestModal({ stage, onClose, onSubmitted }: { stage: string; onClose: () => void; onSubmitted: () => void }) {
  const { t } = useTranslation()
  const { reducedMotion } = useAnimationPreferences()
  const familySettings = useContext(FamilySettingsContext)
  const [name, setName] = useState('')
  const [why, setWhy] = useState('')
  const [meaning, setMeaning] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (stage !== 'collect') { setError(t('stageClosed')); return }
    if (!supabase) return
    setBusy(true)
    const { error: insertError } = await supabase.from('names').insert({ name: name.trim(), why: why.trim(), meaning: meaning.trim() || null })
    setBusy(false)
    if (insertError) { setError(insertError.code === '23505' ? t('nameExists') : insertError.message); return }
    onSubmitted()
  }
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <motion.section className="modal-card" initial={{ opacity: 0, y: reducedMotion ? 0 : 14 }} animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : 8 }}
      transition={reducedMotion ? { duration: .01 } : { type: 'spring', stiffness: 190, damping: 22 }}>
      <div className="modal-heading"><div><span className="eyebrow">{t('addToFamily')}</span><h2>{t('suggestName')}</h2></div>
        <button className="icon-button" onClick={onClose} aria-label={t('cancel')}><X size={20} /></button></div>
      <form className="modal-form" onSubmit={(event) => void submit(event)}>
        <label>{t('namePlaceholder')}<input required value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={60} /></label>
        <div className="preview-name"><span>{t('fullNameLabel')}</span><strong>{t('fullName', { name: name || '…', father: familySettings.father_name, family: familySettings.family_name })}</strong></div>
        <label>{t('reason')}<textarea required value={why} onChange={(e) => setWhy(e.target.value)} maxLength={200} placeholder={t('reasonPlaceholder')} />
          <span className="character-count">{why.length}/200</span></label>
        <label>{t('meaning')} <span className="optional">{t('optional')}</span><textarea value={meaning} onChange={(e) => setMeaning(e.target.value)} maxLength={250} /></label>
        {error && <p role="alert" className="form-error">{error}</p>}
        <div className="modal-actions"><button type="button" className="button button--quiet" onClick={onClose}>{t('cancel')}</button>
          <button className="button button--primary" disabled={busy}>{busy ? '…' : t('submit')}<ArrowRight size={17} /></button></div>
      </form>
    </motion.section>
  </div>
}

function NameDetailPage({ name, profile, onNotice }: {
  name: NameCard; profile: Profile; onNotice: (text: string) => void
}) {
  const { t, i18n } = useTranslation()
  const familySettings = useContext(FamilySettingsContext)
  const navigate = useNavigate()
  const [rating, setRating] = useState(name.my_rating ?? 0)
  const [comments, setComments] = useState<Array<{
    id: string; body: string; display_name: string; relation: Relation; author_id: string
    created_at: string; edited_at: string | null; likes: number; liked: boolean
  }>>([])
  const [details, setDetails] = useState<{ nicknames: string[]; namesakes: string[] }>({ nicknames: [], namesakes: [] })
  const [weekly, setWeekly] = useState<Array<{ week_start: string; average_rating: number }>>([])
  const [removal, setRemoval] = useState<{ votes: number; members: number; voted: boolean }>({ votes: 0, members: 0, voted: false })
  const [draft, setDraft] = useState('')
  const [detailDraft, setDetailDraft] = useState({ nickname: '', namesake: '' })
  const [editing, setEditing] = useState('')
  const [editBody, setEditBody] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(async () => {
    if (!supabase) return
    const [commentResult, detailsResult, weeklyResult, removalResult] = await Promise.all([
      supabase.from('comments').select('id,body,author_id,created_at,edited_at,profiles!comments_author_id_fkey(display_name,relation)')
        .eq('name_id', name.id).order('created_at', { ascending: true }),
      supabase.from('name_details').select('nicknames,namesakes').eq('name_id', name.id).maybeSingle(),
      supabase.rpc('get_weekly_rating_stats', { p_name_id: name.id }),
      supabase.rpc('get_removal_summary', { p_name_id: name.id }),
    ])
    if (commentResult.error || detailsResult.error || weeklyResult.error || removalResult.error) {
      onNotice(commentResult.error?.message ?? detailsResult.error?.message ?? weeklyResult.error?.message ??
        removalResult.error?.message ?? t('errorGeneric'))
      return
    }
    const currentUserId = profile.id
    const commentRows = commentResult.data ?? []
    const commentIds = commentRows.map((row) => row.id)
    const likesResult = commentIds.length
      ? await supabase.from('comment_likes').select('comment_id,user_id').in('comment_id', commentIds)
      : { data: [], error: null }
    if (likesResult.error) { onNotice(likesResult.error.message); return }
    setComments(commentRows.map((row) => {
      const author = row.profiles as unknown as { display_name: string; relation: Relation }
      const likes = likesResult.data?.filter((like) => like.comment_id === row.id) ?? []
      return {
        id: row.id, body: row.body, author_id: row.author_id, created_at: row.created_at,
        edited_at: row.edited_at, ...author, likes: likes.length,
        liked: likes.some((like) => like.user_id === currentUserId),
      }
    }))
    setDetails(detailsResult.data ?? { nicknames: [], namesakes: [] })
    setWeekly(weeklyResult.data ?? [])
    setRemoval(removalResult.data as typeof removal)
  }, [name.id, onNotice, profile.id, t])
  useEffect(() => { void load() }, [load])

  async function rate(value: number) {
    setRating(value)
    if ('vibrate' in navigator) navigator.vibrate?.(12)
    if (!supabase) return
    const { error } = await supabase.rpc('set_rating', { p_name_id: name.id, p_value: value })
    if (error) { setRating(name.my_rating ?? 0); onNotice(error.message) }
    else onNotice(t('saved'))
  }
  async function comment(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !draft.trim()) return
    setBusy(true)
    const { data, error } = await supabase.rpc('add_comment', { p_name_id: name.id, p_body: draft.trim() })
    setBusy(false)
    if (error) { onNotice(error.message); return }
    setComments((current) => [...current, {
      id: String(data), body: draft.trim(), created_at: new Date().toISOString(), display_name: profile.display_name,
      relation: profile.relation, author_id: profile.id, edited_at: null, likes: 0, liked: false,
    }])
    setDraft('')
  }
  async function toggleLike(item: typeof comments[number]) {
    if (!supabase) return
    const result = item.liked
      ? await supabase.from('comment_likes').delete().eq('comment_id', item.id).eq('user_id', profile.id)
      : await supabase.from('comment_likes').insert({ comment_id: item.id, user_id: profile.id })
    if (result.error) { onNotice(result.error.message); return }
    setComments((current) => current.map((commentItem) => commentItem.id === item.id
      ? { ...commentItem, liked: !item.liked, likes: commentItem.likes + (item.liked ? -1 : 1) }
      : commentItem))
  }
  async function saveComment(id: string) {
    if (!supabase || !editBody.trim()) return
    const editedAt = new Date().toISOString()
    const { error } = await supabase.from('comments').update({ body: editBody.trim(), edited_at: editedAt }).eq('id', id)
    if (error) { onNotice(error.message); return }
    setComments((current) => current.map((item) => item.id === id ? { ...item, body: editBody.trim(), edited_at: editedAt } : item))
    setEditing('')
  }
  async function deleteComment(id: string) {
    if (!supabase || !window.confirm(t('confirmDeleteComment'))) return
    const { error } = await supabase.from('comments').delete().eq('id', id)
    if (error) { onNotice(error.message); return }
    setComments((current) => current.filter((item) => item.id !== id))
  }
  async function addDetail(kind: 'nickname' | 'namesake') {
    const value = detailDraft[kind]
    if (!supabase || !value.trim()) return
    const { error } = await supabase.rpc('add_name_detail', { p_name_id: name.id, p_kind: kind, p_value: value.trim() })
    if (error) { onNotice(error.message); return }
    setDetailDraft((current) => ({ ...current, [kind]: '' }))
    void load()
  }
  async function voteToRemove() {
    if (!supabase || !window.confirm(t('confirmRemoval'))) return
    const { error } = await supabase.rpc('vote_to_remove', { p_name_id: name.id })
    if (error) { onNotice(error.message); return }
    void load()
    onNotice(t('saved'))
  }
  async function deleteOwnName() {
    if (!supabase || !window.confirm(t('confirmDeleteName'))) return
    const { error } = await supabase.from('names').delete().eq('id', name.id)
    if (error) { onNotice(error.message); return }
    navigate('/names')
  }
  const relationIndex = relations.indexOf(name.author_relation)
  const maxAverage = Math.max(5, ...weekly.map((item) => item.average_rating))
  return <div className="page-stack detail-page">
    <Link className="back-link" to="/names"><ArrowLeft size={17} />{t('allNames')}</Link>
    <section className="name-hero">
      <div className="name-author-line"><UserAvatar userId={name.author_id} size={40} fallbackName={name.author_name} />
        <span className="eyebrow">{t('orphan')}: {name.author_name} · {t(relationKeys[relationIndex])}</span></div>
      <LetterName heading name={name.name} layoutId={`family-name-${name.id}`} /><p>{t('fullName', { name: name.name, father: familySettings.father_name, family: familySettings.family_name })}</p>
      <div className="name-meta"><span><Star size={16} fill="currentColor" />{name.average_rating.toFixed(1)} · {name.rating_count}</span><span>{name.comment_count} {t('comments').toLocaleLowerCase()}</span></div>
    </section>
    <section className="detail-panel">
      <div className="detail-why-author"><UserAvatar userId={name.author_id} size={56} fallbackName={name.author_name} />
        <span className="detail-why-identity"><strong>{name.author_name}</strong>
          <small>{t(relationKeys[relationIndex])}</small></span></div>
      <span className="eyebrow">{t('reason')}</span><p className="detail-why">{name.why}</p>
      {name.meaning && <><span className="eyebrow meaning-subhead">{t('meaning')}</span><p>{name.meaning}</p></>}</section>
    <section className="detail-panel"><span className="eyebrow">{t('nicknames')}</span>
      <div className="detail-chips">{details.nicknames.map((item) => <span key={item}>{item}</span>)}</div>
      <div className="detail-add-row"><input value={detailDraft.nickname} placeholder={t('addNickname')}
        onChange={(event) => setDetailDraft({ ...detailDraft, nickname: event.target.value })} maxLength={80} />
        <button className="button button--quiet" onClick={() => void addDetail('nickname')}><Plus size={16} />{t('add')}</button></div>
      <span className="eyebrow detail-subhead">{t('namesakes')}</span>
      <div className="detail-chips">{details.namesakes.map((item) => <span key={item}>{item}</span>)}</div>
      <div className="detail-add-row"><input value={detailDraft.namesake} placeholder={t('addNamesake')}
        onChange={(event) => setDetailDraft({ ...detailDraft, namesake: event.target.value })} maxLength={80} />
        <button className="button button--quiet" onClick={() => void addDetail('namesake')}><Plus size={16} />{t('add')}</button></div>
    </section>
    <section className="detail-panel rating-panel"><div><span className="eyebrow">{t('rating')}</span><p className="muted">{t('ratingGuidance')}</p></div>
      <div className="ornament-rating" role="group" aria-label={t('rating')}>{[1, 2, 3, 4, 5].map((value) =>
        <button key={value} className={value <= rating ? 'is-filled' : ''} aria-label={`${value}`}
          aria-pressed={rating === value} onClick={() => void rate(value)}><motion.span
            animate={{ scale: value <= rating ? [1, 1.28, 1] : 1, opacity: value <= rating ? 1 : .62 }}
            transition={{ type: 'spring', stiffness: 280, damping: 15 }}>◇</motion.span></button>)}</div></section>
    <section className="detail-panel chart-panel"><div className="section-heading"><h2>{t('ratingHistory')}</h2></div>
      {weekly.length ? <div className="rating-chart">{weekly.map((item) => <div className="rating-bar-column" key={item.week_start}>
        <span>{item.average_rating.toFixed(1)}</span><i style={{ height: `${Math.max(8, item.average_rating / maxAverage * 100)}%` }} />
        <small>{new Intl.DateTimeFormat(i18n.language === 'ru' ? 'ru-KZ' : 'kk-KZ', { month: 'short', day: 'numeric', timeZone: 'Asia/Almaty' }).format(new Date(`${item.week_start}T00:00:00+05:00`))}</small>
      </div>)}</div> : <p className="muted">{t('noRatingsYet')}</p>}
    </section>
    <section className="comments-section"><div className="section-heading"><h2>{t('comments')}</h2><span className="muted">{comments.length}</span></div>
      <form className="comment-form" onSubmit={(event) => void comment(event)}><input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t('writeComment')} maxLength={1000} />
        <button className="button button--primary" disabled={busy || !draft.trim()}>{t('send')}</button></form>
      <div className="comment-list">{comments.map((item) => <article className="comment" key={item.id}>
        <UserAvatar userId={item.author_id} size={44} fallbackName={item.display_name} /><div className="comment-body"><strong>{item.display_name} · {t(relationKeys[relations.indexOf(item.relation)])}</strong>
          {editing === item.id ? <><textarea value={editBody} onChange={(event) => setEditBody(event.target.value)} />
            <button className="text-button" onClick={() => void saveComment(item.id)}>{t('save')}</button>
            <button className="text-button" onClick={() => setEditing('')}>{t('cancel')}</button></>
            : <p>{item.body} {item.edited_at && <small className="muted">· {t('edited')}</small>}</p>}
        </div>
        {item.author_id === profile.id && <div className="comment-actions">
          <button className="icon-button" aria-label={t('edit')} onClick={() => { setEditing(item.id); setEditBody(item.body) }}><Pencil size={16} /></button>
          <button className="icon-button" aria-label={t('delete')} onClick={() => void deleteComment(item.id)}><Trash2 size={16} /></button>
        </div>}
        <button className={`icon-button heart-button ${item.liked ? 'is-liked' : ''}`} aria-label={t('like')}
          onClick={() => void toggleLike(item)}><Heart size={17} fill={item.liked ? 'currentColor' : 'none'} />{item.likes || null}</button>
      </article>)}</div>
    </section>
    <section className="removal-panel">
      <div><strong>{t('removal')}</strong><span>{removal.votes} / {removal.members}</span></div>
      <button className="button button--quiet" disabled={removal.voted} onClick={() => void voteToRemove()}>{removal.voted ? t('removalVoted') : t('removal')}</button>
    </section>
    {name.author_id === profile.id && name.rating_count === 0 && <button className="button button--quiet own-name-delete" onClick={() => void deleteOwnName()}>
      <Trash2 size={17} />{t('deleteName')}</button>}
  </div>
}

function ComparePage({ onNotice }: { onNotice: (text: string) => void }) {
  const { t } = useTranslation()
  const familySettings = useContext(FamilySettingsContext)
  const { reducedMotion } = useAnimationPreferences()
  const [pair, setPair] = useState<[NameCard, NameCard] | null>(null)
  const [remaining, setRemaining] = useState(10)
  const [busy, setBusy] = useState(false)
  const [leavingId, setLeavingId] = useState('')
  const next = useCallback(async () => {
    if (!supabase) return
    const { data, error } = await supabase.rpc('next_comparison')
    if (error) { setLeavingId(''); onNotice(error.message); return }
    const payload = data as { names?: NameCard[]; remaining?: number } | null
    setLeavingId('')
    setPair(payload?.names?.length === 2 ? [payload.names[0], payload.names[1]] : null)
    setRemaining(payload?.remaining ?? 0)
  }, [onNotice])
  useEffect(() => { void next() }, [next])

  async function choose(winner: NameCard) {
    if (!supabase || !pair || busy) return
    setBusy(true)
    const { error } = await supabase.rpc('record_comparison', {
      p_winner_id: winner.id,
      p_loser_id: pair.find((name) => name.id !== winner.id)?.id,
    })
    if (error) { setBusy(false); onNotice(error.message); return }
    setRemaining((value) => Math.max(0, value - 1))
    setLeavingId(winner.id)
    window.setTimeout(() => {
      void next().finally(() => setBusy(false))
    }, reducedMotion ? 0 : 520)
  }
  return <div className="page-stack compare-page">
    <PageHeading eyebrow={t('shortlist')} title={t('compareTitle')} />
    <div className="compare-intro"><p className="muted">{t('compareIntro')}</p>
      <span>{t('remaining', { count: remaining })}</span></div>
    {pair ? <AnimatePresence mode="wait"><motion.div className="compare-cards" key={pair.map((name) => name.id).join('-')}
      initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reducedMotion ? 0 : -8 }}
      transition={reducedMotion ? { duration: .01 } : { type: 'spring', stiffness: 180, damping: 22 }}>
      {pair.map((name, index) => <motion.button key={name.id} className="compare-card"
      whileTap={reducedMotion ? undefined : { scale: 0.98 }}
      animate={leavingId ? name.id === leavingId
        ? { y: reducedMotion ? 0 : -20, scale: reducedMotion ? 1 : 1.04, opacity: 0 }
        : { x: reducedMotion ? 0 : index === 0 ? -110 : 110, rotate: reducedMotion ? 0 : index === 0 ? -5 : 5, opacity: 0 }
        : { x: 0, y: 0, rotate: 0, opacity: 1, scale: 1 }}
      whileHover={reducedMotion || leavingId ? undefined : { y: -4 }}
      transition={{ type: 'spring', stiffness: 190, damping: 20 }}
      drag={reducedMotion ? false : 'x'} dragConstraints={{ left: 0, right: 0 }}
      dragElastic={reducedMotion ? 0 : .18}
      onDragEnd={(_, info) => {
        if (Math.abs(info.offset.x) > 85) {
          void choose(info.offset.x > 0 ? name : pair.find((item) => item.id !== name.id)!)
        }
      }}
      onClick={() => void choose(name)} disabled={busy || Boolean(leavingId)}>
      <span className="eyebrow">{t('nameLabel')}</span>
      <strong>{name.name}</strong><span className="compare-full">{t('fullName', { name: name.name, father: familySettings.father_name, family: familySettings.family_name })}</span>
      <span className="compare-hint">{t('compareHint')} <ArrowRight size={16} /></span>
    </motion.button>)}</motion.div></AnimatePresence> : <EmptyPage text={t('noPairs')} />}
    <button className="button button--quiet skip-button" disabled={busy || Boolean(leavingId)}
      onClick={() => void next()}><ArrowDownUp size={17} />{t('skip')}</button>
    <p className="compare-note">{t('compareGuidance')}</p>
  </div>
}

function FinalPage({ onNotice }: { onNotice: (text: string) => void }) {
  const { t } = useTranslation()
  const familySettings = useContext(FamilySettingsContext)
  const [selected, setSelected] = useState('')
  const [voted, setVoted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [finalists, setFinalists] = useState<NameCard[]>([])
  const [voteCount, setVoteCount] = useState(0)
  useEffect(() => {
    if (!supabase) return
    void Promise.all([supabase.rpc('get_my_final_vote'), supabase.rpc('get_finalists'), supabase.rpc('get_final_summary')])
      .then(([voteResult, finalistsResult, summaryResult]) => {
        const vote = voteResult.data as { name_id?: string } | null
        if (vote?.name_id) { setSelected(vote.name_id); setVoted(true) }
        setFinalists(Array.isArray(finalistsResult.data) ? finalistsResult.data as NameCard[] : [])
        const summary = summaryResult.data as { count?: number; has_voted?: boolean } | null
        setVoteCount(summary?.count ?? 0)
        setVoted((current) => current || Boolean(summary?.has_voted))
      })
  }, [])
  async function submit() {
    if (!supabase || !selected || busy) return
    setBusy(true)
    const { error } = await supabase.rpc('cast_final_vote', { p_name_id: selected })
    setBusy(false)
    if (error) { onNotice(error.message); return }
    setVoted(true)
    onNotice(t('saved'))
  }
  return <div className="page-stack">
    <PageHeading eyebrow={t('finalist')} title={t('ballot')} />
    <p className="muted ballot-intro">{t('ballotGuidance')}</p>
    <div className="ballot-list">{finalists.map((name) =>
      <button className={`ballot-option ${selected === name.id ? 'is-selected' : ''}`} key={name.id} onClick={() => setSelected(name.id)}>
        <span className="radio-mark">{selected === name.id && <Check size={16} />}</span>
        <span><strong>{name.name}</strong><small>{t('fullName', { name: name.name, father: familySettings.father_name, family: familySettings.family_name })}</small></span><ChevronRight size={18} />
      </button>)}</div>
    <button className="button button--primary ballot-submit" disabled={!selected || busy} onClick={() => void submit()}>
      {voted ? t('voted') : t('castVote')}<ArrowRight size={18} /></button>
    <p className="muted vote-privacy">{voteCount} {t('votesIn')}</p>
    <p className="muted vote-privacy">{t('hiddenResults')}</p>
  </div>
}

function FinalReveal({ name, fullName, author, authorId = null, authorRelation, onSkip }: {
  name: string; fullName: string; author: string; authorId?: string | null
  authorRelation?: Relation; onSkip: () => void
}) {
  const { t } = useTranslation()
  const { reducedMotion } = useAnimationPreferences()
  const letters = Array.from(name)
  return <motion.div className="final-reveal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    transition={reducedMotion ? { duration: .01 } : { type: 'spring', stiffness: 100, damping: 20 }}
    role="dialog" aria-modal="true" aria-label={t('familyDecision')}>
    <button className="reveal-skip" onClick={onSkip}>{t('revealSkip')}</button>
    <SkyScene mode="reveal" reducedMotion={reducedMotion} />
    <div className="reveal-ornament reveal-ornament--top" aria-hidden="true" />
    <motion.div className="reveal-mark" initial={{ opacity: 0, scale: reducedMotion ? 1 : .88 }} animate={{ opacity: 1, scale: 1 }}
      transition={reducedMotion ? { duration: .01 } : { type: 'spring', stiffness: 110, damping: 18, delay: .15 }}>
      <YurtMark animated={!reducedMotion} />
    </motion.div>
    <motion.div className="reveal-lines" initial={{ scaleX: reducedMotion ? 1 : 0, opacity: 0 }}
      animate={{ scaleX: 1, opacity: 1 }}
      transition={reducedMotion ? { duration: .01 } : { type: 'spring', stiffness: 100, damping: 18, delay: 1 }} />
    <motion.div className="reveal-letters" initial="hidden" animate="show"
      variants={{ hidden: {}, show: { transition: { delayChildren: reducedMotion ? 0 : 1.35, staggerChildren: reducedMotion ? 0 : .075 } } }}>
      {letters.map((letter, index) => <motion.span key={`${index}-${letter}`}
        variants={{ hidden: { opacity: 0, y: reducedMotion ? 0 : 13 }, show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 190, damping: 17 } } }}>
        {letter === ' ' ? '\u00a0' : letter}
      </motion.span>)}
    </motion.div>
    <motion.p className="reveal-full-name" initial={{ opacity: 0, y: reducedMotion ? 0 : 8 }} animate={{ opacity: 1, y: 0 }}
      transition={reducedMotion ? { duration: .01 } : { type: 'spring', stiffness: 150, damping: 20, delay: 3.15 }}>{fullName}</motion.p>
    <motion.div className="reveal-author" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      transition={reducedMotion ? { duration: .01 } : { type: 'spring', stiffness: 150, damping: 20, delay: 3.8 }}>
      <UserAvatar userId={authorId} size={28} fallbackName={author} />
      <span>{t('orphan')}: {author}{authorRelation ? ` · ${t(relationKeys[relations.indexOf(authorRelation)])}` : ''}</span>
    </motion.div>
    <div className="reveal-particles" aria-hidden="true">
      {Array.from({ length: 14 }, (_, index) => <motion.i className={`reveal-particle reveal-particle--${index % 4}`}
        key={index} style={{ left: `${8 + ((index * 37) % 84)}%` }}
        initial={{ opacity: 0, y: -24, rotate: 0 }}
        animate={reducedMotion ? { opacity: .5, y: 0 } : { opacity: [0, .8, 0], y: [0, 100], rotate: 115 }}
        transition={reducedMotion ? { duration: .01 } : {
          type: 'spring', stiffness: 24, damping: 9, delay: .5 + (index % 7) * .28,
          repeat: Infinity, repeatDelay: 1.2 + (index % 4) * .25,
        }} />)}
    </div>
    <div className="reveal-ornament reveal-ornament--bottom" aria-hidden="true" />
  </motion.div>
}

function ResultsPage({ names }: { names: NameCard[] }) {
  const { t } = useTranslation()
  const familySettings = useContext(FamilySettingsContext)
  const { reducedMotion } = useAnimationPreferences()
  const [results, setResults] = useState<{
    winner: NameCard | null
    finalists: Array<{ name_id: string; votes: number }>
    name_count: number
    rating_count: number
    comment_count: number
  } | null>(null)
  const [error, setError] = useState('')
  const [showReveal, setShowReveal] = useState(false)
  const [replayKey, setReplayKey] = useState(0)
  useEffect(() => {
    if (!supabase) return
    void supabase.rpc('get_results').then(({ data, error: resultError }) => {
      if (resultError) setError(resultError.message)
      else setResults(data as typeof results)
    })
  }, [])
  const winner = results?.winner
  useEffect(() => {
    if (winner && !reducedMotion) setShowReveal(true)
  }, [winner, reducedMotion])
  useEffect(() => {
    if (!showReveal) return
    const timer = window.setTimeout(() => setShowReveal(false), 6500)
    return () => window.clearTimeout(timer)
  }, [showReveal, replayKey])
  async function saveCard() {
    if (!winner) return
    await document.fonts.ready
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = 1400
    const context = canvas.getContext('2d')
    if (!context) return
    context.fillStyle = '#f4efe4'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.strokeStyle = '#b28a4d'
    context.lineWidth = 2
    context.strokeRect(54, 54, 1092, 1292)
    context.strokeRect(74, 74, 1052, 1252)
    context.textAlign = 'center'
    context.fillStyle = '#7d2d35'
    context.font = '600 26px "Noto Sans"'
    context.fillText(t('familyDecision'), 600, 245)
    context.font = '500 102px "Literata"'
    context.fillText(winner.name, 600, 670)
    context.fillStyle = '#292721'
    context.font = '500 42px "Literata"'
    context.fillText(t('fullName', { name: winner.name, father: familySettings.father_name, family: familySettings.family_name }), 600, 760)
    context.fillStyle = '#716c60'
    context.font = '400 24px "Noto Sans"'
    context.fillText(`${t('orphan')}: ${winner.author_name}`, 600, 920)
    canvas.toBlob((blob) => {
      if (!blob) return
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = 'sabige-esim.png'
      link.click()
      URL.revokeObjectURL(link.href)
    }, 'image/png')
  }
  return <div className="results-page"><div className="results-seal"><YurtMark /></div>
    <span className="eyebrow">{t('familyDecision')}</span><h1>{t('results')}</h1>
    {winner ? <><div className="winner-name">{winner.name}</div><p className="winner-full">{t('fullName', { name: winner.name, father: familySettings.father_name, family: familySettings.family_name })}</p>
      <div className="winner-author-row">
        <UserAvatar userId={winner.author_id} size={72} fallbackName={winner.author_name} />
        <p className="winner-author">{t('orphan')}: {winner.author_name} · {t(relationKeys[relations.indexOf(winner.author_relation)])}</p>
      </div>
      <div className="result-actions"><button className="button button--primary" onClick={() => void saveCard()}>{t('saveCard')}</button>
        {!reducedMotion && <button className="button button--quiet" onClick={() => { setReplayKey((key) => key + 1); setShowReveal(true) }}>{t('replay')}</button>}</div></>
      : <EmptyPage text={error ? t('resultsNotReady') : t('noNames')} />}
    <OrnamentLine />
    <div className="result-stats"><span><strong><AnimatedNumber value={results?.name_count ?? names.length} replayKey={replayKey} /></strong>{t('countNames')}</span>
      <span><strong><AnimatedNumber value={results?.rating_count ?? 0} replayKey={replayKey} /></strong>{t('countRatings')}</span>
      <span><strong><AnimatedNumber value={results?.comment_count ?? 0} replayKey={replayKey} /></strong>{t('countComments')}</span></div>
    {results?.finalists.length ? <div className="final-tally">{results.finalists.map((entry) => {
      const name = names.find((item) => item.id === entry.name_id)
      return name && <div key={entry.name_id}><span>{name.name}</span><strong>{entry.votes}</strong></div>
    })}</div> : null}
    <AnimatePresence>{showReveal && winner && <FinalReveal key={replayKey} name={winner.name}
      fullName={t('fullName', { name: winner.name, father: familySettings.father_name, family: familySettings.family_name })}
      author={winner.author_name} authorId={winner.author_id} authorRelation={winner.author_relation}
      onSkip={() => setShowReveal(false)} />}</AnimatePresence>
  </div>
}

function ProfilePage({ profile, names, onProfile, onSignOut }: {
  profile: Profile; names: NameCard[]; onProfile: (profile: Profile) => void; onSignOut: () => void
}) {
  const { t, i18n } = useTranslation()
  const { updateProfile: updateAvatarProfile } = useUserAvatarDirectory()
  const [displayName, setDisplayName] = useState(profile.display_name)
  const [relation, setRelation] = useState(profile.relation)
  const [error, setError] = useState('')
  const [croppedPhoto, setCroppedPhoto] = useState<Blob | null>(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [photoBusy, setPhotoBusy] = useState(false)
  const [inputKey, setInputKey] = useState(0)
  const [newPassword, setNewPassword] = useState('')
  useEffect(() => {
    if (!photoPreview) return
    return () => URL.revokeObjectURL(photoPreview)
  }, [photoPreview])

  async function preparePhoto(file?: File) {
    setError('')
    if (!file) return
    if (file.size > 10 * 1024 * 1024) { setError(t('photoTooLarge')); return }
    try {
      const bitmap = await createImageBitmap(file)
      const side = Math.min(bitmap.width, bitmap.height)
      const canvas = document.createElement('canvas')
      canvas.width = 512
      canvas.height = 512
      const context = canvas.getContext('2d')
      if (!context) { bitmap.close(); throw new Error(t('photoProcessError')) }
      context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 512, 512)
      bitmap.close()
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.84))
      if (!blob) throw new Error(t('photoProcessError'))
      setCroppedPhoto(blob)
      setPhotoPreview(URL.createObjectURL(blob))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('photoProcessError'))
    }
  }
  async function savePhoto() {
    if (!supabase || !croppedPhoto) return
    setPhotoBusy(true)
    const path = `avatars/${profile.id}.jpg`
    const { error: uploadError } = await supabase.storage.from('avatars').upload(path, croppedPhoto, {
      upsert: true, contentType: 'image/jpeg',
    })
    if (uploadError) { setError(uploadError.message); setPhotoBusy(false); return }
    const { data, error: profileError } = await supabase.from('profiles')
      .update({ avatar_url: path }).eq('id', profile.id).select().single()
    setPhotoBusy(false)
    if (profileError) { setError(profileError.message); return }
    onProfile(data as Profile)
    try { await updateAvatarProfile(data as Profile, true) }
    catch (caught) { setError(caught instanceof Error ? caught.message : t('errorGeneric')); return }
    setCroppedPhoto(null)
    setPhotoPreview('')
    setError(t('saved'))
  }
  async function removePhoto() {
    if (!supabase || !profile.avatar_url) return
    const { error: storageError } = await supabase.storage.from('avatars').remove([profile.avatar_url])
    if (storageError) { setError(storageError.message); return }
    const { data, error: profileError } = await supabase.from('profiles')
      .update({ avatar_url: null }).eq('id', profile.id).select().single()
    if (profileError) { setError(profileError.message); return }
    onProfile(data as Profile)
    try { await updateAvatarProfile(data as Profile, true) }
    catch (caught) { setError(caught instanceof Error ? caught.message : t('errorGeneric')); return }
    setError(t('saved'))
  }
  async function save(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return
    const { data, error: updateError } = await supabase.from('profiles')
      .update({ display_name: displayName.trim(), relation }).eq('id', profile.id).select().single()
    if (updateError) { setError(updateError.message); return }
    onProfile(data as Profile)
    try { await updateAvatarProfile(data as Profile) }
    catch (caught) { setError(caught instanceof Error ? caught.message : t('errorGeneric')); return }
    setError(t('saved'))
  }
  async function changePassword(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return
    if (newPassword.length < 6) { setError(t('passwordShort')); return }
    const { error: passwordError } = await supabase.auth.updateUser({ password: newPassword })
    if (passwordError) { setError(passwordError.message); return }
    setNewPassword('')
    setError(t('saved'))
  }
  const myNames = names.filter((name) => name.author_id === profile.id)
  const myRatings = names.filter((name) => name.my_rating !== null)
  return <div className="page-stack">
    <PageHeading eyebrow={t('familyMember')} title={t('profileTitle')} />
    <form className="profile-form" onSubmit={(event) => void save(event)}>
      <div className="profile-avatar"><UserAvatar userId={profile.id} size={128}
        fallbackName={displayName} previewUrl={photoPreview || undefined} />
        <span className="profile-avatar-label"><strong>{displayName}</strong>
          <small>{t(relationKeys[relations.indexOf(profile.relation)])}</small>
          <small>{profile.is_organizer ? t('organizer') : profile.login}</small></span></div>
      <input key={inputKey} id="avatar-file" className="visually-hidden" type="file" accept="image/*"
        onChange={(event) => void preparePhoto(event.target.files?.[0])} />
      {croppedPhoto ? <div className="photo-actions">
        <button type="button" className="button button--primary" disabled={photoBusy} onClick={() => void savePhoto()}>{t('save')}</button>
        <button type="button" className="button button--quiet" onClick={() => {
          setCroppedPhoto(null); setPhotoPreview(''); setInputKey((key) => key + 1)
        }}>{t('photoChooseAgain')}</button>
      </div> : <div className="photo-actions">
        <label className="button button--quiet photo-picker" htmlFor="avatar-file">{t('photoAdd')}</label>
        {profile.avatar_url && <button type="button" className="text-button" onClick={() => void removePhoto()}>{t('photoRemove')}</button>}
      </div>}
      <label>{t('displayName')}<input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required /></label>
      <div className="field-label">{t('relation')}</div><Relations value={relation} onChange={setRelation} />
      <div className="profile-language"><Languages size={18} /><span>{t('language')}</span>
        <button type="button" className={i18n.language === 'kk' ? 'is-current' : ''} onClick={() => {
          void i18n.changeLanguage('kk'); localStorage.setItem('sabige-language', 'kk')
        }}>{t('kazakh')}</button>
        <button type="button" className={i18n.language === 'ru' ? 'is-current' : ''} onClick={() => {
          void i18n.changeLanguage('ru'); localStorage.setItem('sabige-language', 'ru')
        }}>{t('russian')}</button></div>
      {error && <p role="status" className="form-status">{error}</p>}
      <button className="button button--primary">{t('save')}<Check size={17} /></button>
    </form>
    <section className="profile-activity"><div className="section-heading"><h2>{t('myNames')}</h2><span className="muted">{myNames.length}</span></div>
      {myNames.map((name) => <Link className="profile-name-row" to={`/names/${name.id}`} key={name.id}>
        <strong>{name.name}</strong><span>{name.average_rating.toFixed(1)} / 5</span><ChevronRight size={17} />
      </Link>)}
      {!myNames.length && <p className="muted">{t('noMyNames')}</p>}
    </section>
    <section className="profile-activity"><div className="section-heading"><h2>{t('myRatings')}</h2><span className="muted">{myRatings.length}</span></div>
      {myRatings.map((name) => <Link className="profile-name-row" to={`/names/${name.id}`} key={name.id}>
        <strong>{name.name}</strong><span>{t('myRating')}: {name.my_rating} / 5</span><ChevronRight size={17} />
      </Link>)}
      {!myRatings.length && <p className="muted">{t('noMyRatings')}</p>}
    </section>
    <form className="profile-form password-change" onSubmit={(event) => void changePassword(event)}>
      <h2>{t('changePassword')}</h2>
      <label>{t('newPassword')}<input type="password" autoComplete="new-password" value={newPassword}
        onChange={(event) => setNewPassword(event.target.value)} minLength={6} required /></label>
      <button className="button button--quiet">{t('save')}</button>
    </form>
    <button className="button button--quiet signout-button" onClick={onSignOut}><LogOut size={18} />{t('logout')}</button>
  </div>
}

function AnimationDemo({ title, onReplay, children }: { title: string; onReplay: () => void; children: ReactNode }) {
  const { t } = useTranslation()
  return <section className="animation-demo">
    <div className="animation-demo-heading"><h2>{title}</h2>
      <button className="text-button" onClick={onReplay}>{t('replayAnimation')}</button></div>
    <div className="animation-demo-stage">{children}</div>
  </section>
}

function AnimationLab() {
  const { t } = useTranslation()
  const familySettings = useContext(FamilySettingsContext)
  const { reducedMotion } = useAnimationPreferences()
  const [replayKeys, setReplayKeys] = useState<Record<string, number>>({})
  const [showDetail, setShowDetail] = useState(false)
  const [screen, setScreen] = useState(false)
  const [rating, setRating] = useState(2)
  const [comparisonChoice, setComparisonChoice] = useState('')
  const [welcomePreview, setWelcomePreview] = useState(false)
  const [finalPreview, setFinalPreview] = useState(false)
  const replay = (key: string) => setReplayKeys((current) => ({ ...current, [key]: (current[key] ?? 0) + 1 }))
  const demoNames = ['Айару', 'Әмина']
  const spring = reducedMotion ? { duration: .01 } : { type: 'spring' as const, stiffness: 190, damping: 22 }
  useEffect(() => {
    if (!finalPreview) return
    const timer = window.setTimeout(() => setFinalPreview(false), 6500)
    return () => window.clearTimeout(timer)
  }, [finalPreview, replayKeys.final])

  return <div className="page-stack animation-lab">
    <PageHeading eyebrow={t('organizerOnly')} title={t('animationLab')} />
    <p className="muted">{t('animationLabIntro')}</p>
    <div className="animation-lab-grid">
      <AnimationDemo title={t('animationNavigation')} onReplay={() => setScreen((current) => !current)}>
        <AnimatePresence mode="wait">
          <motion.div key={String(screen)} className="lab-route-card"
            initial={{ opacity: 0, x: reducedMotion ? 0 : 14 }} animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: reducedMotion ? 0 : -10 }} transition={spring}>
            {screen ? t('animationTestTitle') : t('animationLab')}
          </motion.div>
        </AnimatePresence>
      </AnimationDemo>

      <AnimationDemo title={t('animationCascade')} onReplay={() => replay('cascade')}>
        <motion.div key={replayKeys.cascade ?? 0} className="lab-card-stack" initial="hidden" animate="show"
          variants={{ hidden: {}, show: { transition: { staggerChildren: reducedMotion ? 0 : .05 } } }}>
          {demoNames.map((name) => <motion.div className="lab-name-card" key={name}
            variants={{ hidden: { opacity: 0, y: reducedMotion ? 0 : 10 }, show: { opacity: 1, y: 0, transition: spring } }}>{name}</motion.div>)}
        </motion.div>
      </AnimationDemo>

      <AnimationDemo title={t('animationShared')} onReplay={() => setShowDetail((value) => !value)}>
        <AnimatePresence mode="sync">
          {showDetail
            ? <motion.div className="lab-detail" key="detail"><LetterName heading name="Айару" layoutId="lab-name" />
              <button className="text-button" onClick={() => setShowDetail(false)}>{t('allNames')}</button></motion.div>
            : <motion.div className="lab-card-stack" key="cards">
              {demoNames.slice(0, 1).map((name) => <motion.button className="lab-name-card" key={name}
                onClick={() => setShowDetail(true)} layoutId="lab-name">{name}</motion.button>)}
            </motion.div>}
        </AnimatePresence>
      </AnimationDemo>

      <AnimationDemo title={t('animationLetters')} onReplay={() => replay('letters')}>
        <LetterName key={replayKeys.letters ?? 0} name="Айару" />
      </AnimationDemo>

      <AnimationDemo title={t('animationRating')} onReplay={() => { setRating(0); window.setTimeout(() => setRating(4), 80) }}>
        <div className="ornament-rating" role="group" aria-label={t('rating')}>
          {[1, 2, 3, 4, 5].map((value) => <button key={value} className={value <= rating ? 'is-filled' : ''}
            aria-label={`${value}`} aria-pressed={rating === value} onClick={() => {
              setRating(value)
              if ('vibrate' in navigator) navigator.vibrate?.(12)
            }}><motion.span animate={{ scale: value === rating ? [1, 1.3, 1] : 1 }}
              transition={{ type: 'spring', stiffness: 280, damping: 15 }}>◇</motion.span></button>)}
        </div>
      </AnimationDemo>

      <AnimationDemo title={t('animationCompare')} onReplay={() => { setComparisonChoice(''); replay('compare') }}>
        <AnimatePresence mode="wait">
          <motion.div className="compare-cards lab-compare" key={replayKeys.compare ?? 0}
            initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={spring}>
            {demoNames.slice(0, 2).map((name, index) => <motion.button key={name} className="compare-card"
              whileHover={reducedMotion ? undefined : { y: -4 }}
              animate={comparisonChoice ? name === comparisonChoice
                ? { y: -14, scale: 1.03, opacity: .2 }
                : { x: index === 0 ? -70 : 70, rotate: index === 0 ? -4 : 4, opacity: .2 }
                : { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }}
              transition={spring} onClick={() => setComparisonChoice(name)}><strong>{name}</strong></motion.button>)}
          </motion.div>
        </AnimatePresence>
      </AnimationDemo>

      <AnimationDemo title={t('animationWheel')} onReplay={() => replay('wheel')}>
        <StageWheel key={replayKeys.wheel ?? 0} stage={['collect', 'shortlist', 'final', 'decision'][(replayKeys.wheel ?? 0) % 4]} />
      </AnimationDemo>

      <AnimationDemo title={t('animationCounter')} onReplay={() => replay('counter')}>
        <strong className="lab-counter"><AnimatedNumber value={248} replayKey={replayKeys.counter ?? 0} /></strong>
      </AnimationDemo>

      <AnimationDemo title={t('animationFeed')} onReplay={() => replay('feed')}>
        <AnimatePresence><motion.div key={replayKeys.feed ?? 0} className="activity-item"
          initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={spring}>
          <UserAvatar userId={null} size={28} fallbackName="Әже" />
          <p>{t('activityNameAdded', { name: 'Әже', relation: t('relationAje'), childName: 'Айару' })}</p>
        </motion.div></AnimatePresence>
      </AnimationDemo>

      <AnimationDemo title={t('animationSkeleton')} onReplay={() => replay('skeleton')}>
        <div key={replayKeys.skeleton ?? 0} className="lab-skeleton-card">
          <SkeletonLine className="skeleton-line--long" /><SkeletonLine />
          <SkeletonLine className="skeleton-line--short" />
        </div>
      </AnimationDemo>

      <AnimationDemo title={t('animationWelcome')} onReplay={() => setWelcomePreview(true)}>
        <button className="button button--quiet" onClick={() => setWelcomePreview(true)}>{t('replayAnimation')}</button>
      </AnimationDemo>

      <AnimationDemo title={t('animationFinal')} onReplay={() => setFinalPreview(true)}>
        <button className="button button--primary" onClick={() => setFinalPreview(true)}>{t('replayAnimation')}</button>
      </AnimationDemo>
    </div>
    {welcomePreview && <YurtWelcome onDone={() => setWelcomePreview(false)} />}
    <AnimatePresence>{finalPreview && <FinalReveal key={replayKeys.final ?? 0} name={t('animationExampleName')}
      fullName={t('fullName', { name: t('animationExampleName'), father: familySettings.father_name, family: familySettings.family_name })}
      author={t('organizer')} onSkip={() => { setFinalPreview(false); replay('final') }} />}</AnimatePresence>
  </div>
}

function SettingsPage({ onNotice, onSettings, forceAnimations, onForceAnimations }: {
  onNotice: (text: string) => void; onSettings: (settings: FamilySettings) => void
  forceAnimations: boolean; onForceAnimations: (enabled: boolean) => void
}) {
  const { t } = useTranslation()
  const { profiles: userProfiles } = useUserAvatarDirectory()
  const [forName, setForName] = useState('')
  const [relation, setRelation] = useState<Relation>('aje')
  const [invites, setInvites] = useState<Array<{
    id: string; for_name: string; relation: Relation; used_by: string | null
    used_at: string | null; revoked_at: string | null
  }>>([])
  const [participants, setParticipants] = useState<Array<Pick<Profile, 'id' | 'display_name' | 'relation' | 'is_organizer' | 'is_disabled'>>>([])
  const [inviteUrl, setInviteUrl] = useState('')
  const [temporaryPassword, setTemporaryPassword] = useState('')
  const [settings, setSettings] = useState({ ...defaultFamilySettings, emergency_stage: '' as string })
  const [busy, setBusy] = useState(false)
  const load = useCallback(async () => {
    if (!supabase) return
    const [inviteResult, participantResult, settingsResult] = await Promise.all([
      supabase.from('invites').select('id,for_name,relation,used_by,used_at,revoked_at').order('created_at', { ascending: false }),
      supabase.from('profiles').select('id,display_name,relation,is_organizer,is_disabled').order('created_at'),
      supabase.from('settings').select('family_name,father_name,shortlist_size,comparisons_per_day,collect_start,collect_end,shortlist_start,shortlist_end,final_start,final_end,runoff_start,runoff_end,emergency_stage').eq('singleton', true).single(),
    ])
    const failed = inviteResult.error ?? participantResult.error ?? settingsResult.error
    if (failed) { onNotice(failed.message); return }
    setInvites((inviteResult.data ?? []) as typeof invites)
    setParticipants((participantResult.data ?? []) as typeof participants)
    if (settingsResult.data) {
      setSettings((current) => ({ ...current, ...settingsResult.data, emergency_stage: settingsResult.data.emergency_stage ?? '' }))
    }
  }, [onNotice])
  useEffect(() => { void load() }, [load])
  async function create(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true)
    const { data, error } = await supabase.functions.invoke('create-invite', { body: { for_name: forName.trim(), relation } })
    setBusy(false)
    if (error) { onNotice(error.message); return }
    if (typeof data?.token !== 'string') { onNotice(t('errorGeneric')); return }
    const url = new URL(`/join/${encodeURIComponent(data.token)}`, window.location.origin).toString()
    setInviteUrl(url)
    try {
      await navigator.clipboard.writeText(url)
      onNotice(t('inviteCopied'))
    } catch (clipboardError) {
      onNotice(clipboardError instanceof Error ? clipboardError.message : t('errorGeneric'))
    }
    setForName('')
    void load()
  }
  async function revoke(id: string) {
    if (!supabase) return
    const { error } = await supabase.rpc('revoke_invite', { p_invite_id: id })
    if (error) onNotice(error.message)
    else void load()
  }
  function inviteStatus(invite: typeof invites[number]) {
    if (invite.revoked_at) return t('inviteRevoked')
    if (invite.used_at) return t('inviteUsed')
    return t('invitePending')
  }
  async function changeParticipant(member: typeof participants[number], disabled = member.is_disabled, organizer = member.is_organizer) {
    if (!supabase) return
    const { error } = await supabase.rpc('set_participant_status', {
      p_user_id: member.id, p_disabled: disabled, p_organizer: organizer,
    })
    if (error) onNotice(error.message)
    else void load()
  }
  async function resetPassword(member: typeof participants[number]) {
    if (!supabase) return
    const { data, error } = await supabase.functions.invoke('reset-password', { body: { profile_id: member.id } })
    if (error) { onNotice(error.message); return }
    setTemporaryPassword(data.temporary_password as string)
  }
  async function saveSettings(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return
    const { error } = await supabase.rpc('update_app_settings', {
      p_family_name: settings.family_name, p_father_name: settings.father_name,
      p_shortlist_size: Number(settings.shortlist_size), p_comparisons_per_day: Number(settings.comparisons_per_day),
      p_collect_start: settings.collect_start, p_collect_end: settings.collect_end,
      p_shortlist_start: settings.shortlist_start, p_shortlist_end: settings.shortlist_end,
      p_final_start: settings.final_start, p_final_end: settings.final_end,
      p_runoff_start: settings.runoff_start, p_runoff_end: settings.runoff_end,
      p_emergency_stage: settings.emergency_stage || null,
    })
    if (error) { onNotice(error.message); return }
    onSettings({ ...settings, emergency_stage: settings.emergency_stage || null })
    onNotice(t('stageSaved'))
  }
  function dateRange(label: string, startKey: keyof typeof settings, endKey: keyof typeof settings) {
    const inclusiveEnd = new Date(`${settings[endKey]}T00:00:00Z`)
    inclusiveEnd.setUTCDate(inclusiveEnd.getUTCDate() - 1)
    const displayedEnd = inclusiveEnd.toISOString().slice(0, 10)
    return <label>{t(label)}<span className="date-range">
      <span>{t('startDate')}<input type="date" required value={settings[startKey] as string}
        onChange={(event) => setSettings({ ...settings, [startKey]: event.target.value })} /></span>
      <span>{t('endDate')}<input type="date" required value={displayedEnd}
        onChange={(event) => {
          if (!event.target.value) return
          const endExclusive = new Date(`${event.target.value}T00:00:00Z`)
          endExclusive.setUTCDate(endExclusive.getUTCDate() + 1)
          setSettings({ ...settings, [endKey]: endExclusive.toISOString().slice(0, 10) })
        }} /></span>
    </span></label>
  }
  return <div className="page-stack">
    <PageHeading eyebrow={t('organizerOnly')} title={t('settings')} />
    <section className="settings-section animation-preferences">
      <label className="animation-toggle">
        <span><strong>{t('forceAnimations')}</strong><small>{t('animationLabIntro')}</small></span>
        <input type="checkbox" checked={forceAnimations} onChange={(event) => onForceAnimations(event.target.checked)} />
      </label>
      <Link className="button button--quiet" to="/dev/animations"><Settings2 size={17} />{t('animationLab')}</Link>
    </section>
    <section className="settings-section"><span className="eyebrow">{t('newParticipant')}</span><h2>{t('inviteCreate')}</h2>
      <form className="invite-form" onSubmit={(event) => void create(event)}>
        <label>{t('inviterName')}<input value={forName} onChange={(e) => setForName(e.target.value)} required /></label>
        <div className="field-label">{t('relation')}</div><Relations value={relation} onChange={setRelation} />
        <button className="button button--primary" disabled={busy}><Plus size={17} />{t('inviteCreate')}</button>
      </form>
      {inviteUrl && <div className="invite-link-panel"><span className="invite-url">{inviteUrl}</span>
        <button className="button button--quiet" onClick={() => void navigator.clipboard.writeText(inviteUrl)}>{t('inviteCopy')}</button>
        <a className="button button--primary" href={`https://wa.me/?text=${encodeURIComponent(`${t('invited')} ${inviteUrl}`)}`}
          target="_blank" rel="noreferrer">{t('inviteWhatsApp')}</a>
      </div>}
      {temporaryPassword && <div className="temp-password"><span>{t('temporaryPassword')}</span><strong>{temporaryPassword}</strong>
        <button className="text-button" onClick={() => setTemporaryPassword('')}>{t('cancel')}</button></div>}
    </section>
    <section className="settings-section"><div className="section-heading"><h2>{t('invitations')}</h2><span className="muted">{invites.length}</span></div>
      <div className="invite-list">{invites.map((invite) => {
        const registered = invite.used_by ? userProfiles.get(invite.used_by) : undefined
        const personName = registered?.display_name ?? invite.for_name
        const personRelation = registered?.relation ?? invite.relation
        return <div className="invite-row" key={invite.id}>
          <UserAvatar userId={invite.used_by} size={44} fallbackName={personName} />
          <div className="invite-person"><strong>{personName}</strong><small>{t(relationKeys[relations.indexOf(personRelation)])}</small></div>
          <span className={`invite-status ${inviteStatus(invite) === t('invitePending') ? 'is-pending' : ''}`}>{inviteStatus(invite)}</span>
          {!invite.used_at && !invite.revoked_at && <button className="text-button" onClick={() => void revoke(invite.id)}>{t('revokeInvite')}</button>}
        </div>
      })}</div>
    </section>
    <section className="settings-section"><span className="eyebrow">{t('familySettings')}</span>
      <form className="family-settings-form" onSubmit={(event) => void saveSettings(event)}>
        <div className="setting-fields">
          <label>{t('familyNameLabel')}<input value={settings.family_name}
            onChange={(event) => setSettings({ ...settings, family_name: event.target.value })} /></label>
          <label>{t('fatherNameLabel')}<input value={settings.father_name}
            onChange={(event) => setSettings({ ...settings, father_name: event.target.value })} /></label>
          <label>{t('shortlistSize')}<input type="number" min="2" max="20" value={settings.shortlist_size}
            onChange={(event) => setSettings({ ...settings, shortlist_size: Number(event.target.value) })} /></label>
          <label>{t('dailyComparisons')}<input type="number" min="0" max="100" value={settings.comparisons_per_day}
            onChange={(event) => setSettings({ ...settings, comparisons_per_day: Number(event.target.value) })} /></label>
        </div>
        {dateRange('collectDates', 'collect_start', 'collect_end')}
        {dateRange('shortlistDates', 'shortlist_start', 'shortlist_end')}
        {dateRange('finalDates', 'final_start', 'final_end')}
        {dateRange('runoffDates', 'runoff_start', 'runoff_end')}
        <label>{t('emergencyStage')}<select value={settings.emergency_stage}
          onChange={(event) => setSettings({ ...settings, emergency_stage: event.target.value })}>
          <option value="">{t('automaticStage')}</option>
          {['collect', 'shortlist', 'final', 'runoff', 'decision'].map((value) =>
            <option value={value} key={value}>{t(value)}</option>)}
        </select></label>
        <button className="button button--primary">{t('save')}<Check size={17} /></button>
      </form>
    </section>
    <section className="settings-section"><div className="section-heading"><h2>{t('participantList')}</h2><span className="muted">{participants.length}</span></div>
      <div className="participant-list">{participants.map((member) => <div className="participant-row" key={member.id}>
        <UserAvatar userId={member.id} size={44} fallbackName={member.display_name} />
        <div className="invite-person"><strong>{member.display_name}</strong><small>{t(relationKeys[relations.indexOf(member.relation)])}
          {member.is_organizer ? ` · ${t('organizer')}` : ''}{member.is_disabled ? ` · ${t('inviteRevoked')}` : ''}</small></div>
        <button className="text-button" onClick={() => void resetPassword(member)}>{t('resetPassword')}</button>
        <button className="text-button" onClick={() => void changeParticipant(member, !member.is_disabled)}>
          {member.is_disabled ? t('enableMember') : t('disableMember')}</button>
        <button className="text-button" onClick={() => void changeParticipant(member, member.is_disabled, !member.is_organizer)}>
          {t('makeOrganizer')}</button>
      </div>)}</div>
    </section>
  </div>
}

function JoinLanding() {
  const { token = '' } = useParams()
  const [result, setResult] = useState<{
    token: string; invite: { for_name: string; relation: Relation } | null; error: boolean
  } | null>(null)
  useEffect(() => {
    if (!supabase || !token) return
    void supabase.functions.invoke('validate-invite', { body: { token } })
      .then(({ data, error }) => {
        setResult({
          token,
          invite: !error && data?.valid ? { for_name: data.for_name, relation: data.relation } : null,
          error: Boolean(error),
        })
      })
      .catch(() => setResult({ token, invite: null, error: true }))
  }, [token])
  if (!supabase) return <ServiceUnavailable message="missingConfig" />
  if (!token) return <InvalidInvite />
  if (!result || result.token !== token) return <LoadingScreen />
  if (result.error) return <ServiceUnavailable message="errorGeneric" />
  if (!result.invite) return <InvalidInvite />
  return <AuthScreen initialDisplayName={result.invite.for_name} initialRelation={result.invite.relation} />
}

function SetupLanding() {
  const [result, setResult] = useState<{ available: boolean } | { error: true } | null>(null)
  useEffect(() => {
    if (!supabase) return
    void supabase.functions.invoke('validate-setup').then(({ data, error }) => {
      if (error) setResult({ error: true })
      else setResult({ available: Boolean(data?.available) })
    }).catch(() => setResult({ error: true }))
  }, [])
  if (!supabase) return <ServiceUnavailable message="missingConfig" />
  if (!result) return <LoadingScreen />
  if ('error' in result) return <ServiceUnavailable message="errorGeneric" />
  return result.available ? <AuthScreen setup /> : <SetupUnavailable />
}

function ServiceUnavailable({ message }: { message: 'missingConfig' | 'errorGeneric' }) {
  const { t } = useTranslation()
  return <main className="auth-page"><section className="auth-card">
    <Link className="brand-lockup" to="/"><YurtMark small /><span>{t('brand')}</span></Link>
    <h1>{t('serviceUnavailable')}</h1><p className="muted">{t(message)}</p>
    <button className="button button--primary button--wide" onClick={() => window.location.reload()}>{t('retry')}</button>
  </section></main>
}

function SetupUnavailable() {
  const { t } = useTranslation()
  return <main className="auth-page"><section className="auth-card invalid-invite">
    <Link className="brand-lockup" to="/"><YurtMark small /><span>{t('brand')}</span></Link>
    <h1>{t('setupClosed')}</h1>
    <Link className="button button--primary button--wide" to="/login">{t('signIn')}</Link>
  </section></main>
}

function InvalidInvite() {
  const { t } = useTranslation()
  return <main className="auth-page"><section className="auth-card invalid-invite">
    <Link className="brand-lockup" to="/"><YurtMark small /><span>{t('brand')}</span></Link>
    <YurtMark />
    <h1>{t('invalidInviteTitle')}</h1>
    <p className="muted">{t('invalidInvite')}</p>
    <Link className="button button--primary button--wide" to="/login">{t('signIn')}<ArrowRight size={18} /></Link>
  </section></main>
}

export default function App() {
  const { profile, setProfile, loading } = useFamilyAuth()
  const { i18n } = useTranslation()
  const systemReducedMotion = useReducedMotion()
  const [forceAnimations, setForceAnimations] = useState(() => localStorage.getItem('sabige-force-animations') === 'true')
  useEffect(() => {
    document.documentElement.lang = i18n.language === 'ru' ? 'ru' : 'kk'
  }, [i18n.language])
  useEffect(() => {
    console.log('[animations] useReducedMotion():', systemReducedMotion)
  }, [systemReducedMotion])
  useEffect(() => {
    localStorage.setItem('sabige-force-animations', String(forceAnimations))
    document.documentElement.dataset.forceAnimations = String(forceAnimations)
  }, [forceAnimations])
  const preferences = useMemo(() => ({
    reducedMotion: !forceAnimations && systemReducedMotion === true,
    forceAnimations,
    setForceAnimations,
  }), [forceAnimations, systemReducedMotion])
  return <AnimationPreferencesContext.Provider value={preferences}>
    <MotionConfig reducedMotion={forceAnimations ? 'never' : 'user'}>
    <Routes>
    <Route path="/login" element={profile ? <Navigate to="/" replace /> : <AuthScreen />} />
    <Route path="/join/:token" element={<JoinLanding />} />
    <Route path="/setup" element={<SetupLanding />} />
    <Route path="*" element={<Protected profile={profile} loading={loading}>
      {profile && <AppShell profile={profile} onProfile={setProfile} />}
    </Protected>} />
    </Routes>
    </MotionConfig>
  </AnimationPreferencesContext.Provider>
}
