import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'

export type SkySceneMode = 'auth' | 'reveal'
type PointerTarget = { x: number; y: number }
const SkyScene3D = lazy(() => import('./SkyScene3D'))

function hasWebGL(): boolean {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
  if (!context) return false
  context.getExtension('WEBGL_lose_context')?.loseContext()
  return true
}

class SceneErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function SkySceneFallback({ mode, reducedMotion }: { mode: SkySceneMode; reducedMotion: boolean }) {
  return <div className={`sky-scene-fallback sky-scene-fallback--${mode}${reducedMotion ? ' is-static' : ''}`} aria-hidden="true">
    <span className="sky-scene-sun" />
    <span className="sky-scene-cloud sky-scene-cloud--far" />
    <span className="sky-scene-cloud sky-scene-cloud--left" />
    <span className="sky-scene-cloud sky-scene-cloud--right" />
    {mode === 'reveal' && <svg className="sky-scene-shanyrak" viewBox="0 0 160 110" fill="none">
      <path d="M22 84a58 58 0 0 1 116 0M37 84a43 43 0 0 1 86 0M52 84a28 28 0 0 1 56 0M80 20v64M47 40l33 44 33-44M22 84h116"
        stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>}
  </div>
}

export function AmbientClouds({ reducedMotion }: { reducedMotion: boolean }) {
  return <div className={`ambient-clouds${reducedMotion ? ' is-static' : ''}`} aria-hidden="true">
    <span className="ambient-cloud ambient-cloud--distant" />
    <span className="ambient-cloud ambient-cloud--middle" />
    <span className="ambient-cloud ambient-cloud--near" />
    <span className="ambient-cloud ambient-cloud--high" />
  </div>
}

export function SkyScene({ mode, reducedMotion }: { mode: SkySceneMode; reducedMotion: boolean }) {
  const [webGLAvailable, setWebGLAvailable] = useState(false)
  const pointer = useRef<PointerTarget>({ x: 0, y: 0 })
  const sceneRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
    const cores = navigator.hardwareConcurrency
    const capable = !reducedMotion && (cores === undefined || cores >= 4) &&
      (memory === undefined || memory >= 4) && hasWebGL()

    function updatePointer(event: globalThis.PointerEvent) {
      const bounds = sceneRef.current?.getBoundingClientRect()
      if (!bounds) return
      pointer.current = {
        x: ((event.clientX - bounds.left) / bounds.width - 0.5) * 2,
        y: ((event.clientY - bounds.top) / bounds.height - 0.5) * 2,
      }
    }
    function resetPointer() {
      pointer.current = { x: 0, y: 0 }
    }
    const updateFrame = requestAnimationFrame(() => setWebGLAvailable(capable))
    if (capable) {
      window.addEventListener('pointermove', updatePointer, { passive: true })
      window.addEventListener('blur', resetPointer)
    }
    return () => {
      cancelAnimationFrame(updateFrame)
      if (capable) {
        window.removeEventListener('pointermove', updatePointer)
        window.removeEventListener('blur', resetPointer)
      }
    }
  }, [reducedMotion])

  const fallback = <SkySceneFallback mode={mode} reducedMotion={reducedMotion} />
  const styles = getComputedStyle(document.documentElement)
  const colors = {
    cloudBase: styles.getPropertyValue('--cloud-base').trim(),
    cloudHighlight: styles.getPropertyValue('--cloud-highlight').trim(),
    cloudShadow: styles.getPropertyValue('--cloud-shadow').trim(),
    gold: styles.getPropertyValue('--gold').trim(),
    blue: styles.getPropertyValue('--blue').trim(),
    wood: styles.getPropertyValue('--wood').trim(),
    sun: styles.getPropertyValue('--sun-mid').trim(),
    sunLight: styles.getPropertyValue('--sun-light').trim(),
  }
  return <div ref={sceneRef} className={`sky-scene sky-scene--${mode}`} aria-hidden="true">
    {webGLAvailable
      ? <SceneErrorBoundary fallback={fallback}>
        <Suspense fallback={fallback}><SkyScene3D mode={mode} pointer={pointer} colors={colors} /></Suspense>
      </SceneErrorBoundary>
      : fallback}
  </div>
}
