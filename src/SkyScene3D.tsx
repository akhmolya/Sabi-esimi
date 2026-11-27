import { Float, PerspectiveCamera, Sparkles } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { MathUtils, type Group, type PerspectiveCamera as PerspectiveCameraType } from 'three'
import { useRef, type RefObject } from 'react'
import type { SkySceneMode } from './SkyScene'

type SceneColors = {
  cloudBase: string; cloudHighlight: string; cloudShadow: string
  gold: string; blue: string; wood: string; sun: string; sunLight: string
}

function CloudCluster({ position, scale = 1, colors }: {
  position: [number, number, number]; scale?: number; colors: SceneColors
}) {
  return <group position={position} scale={scale}>
    <mesh position={[0, 0, 0]}>
      <sphereGeometry args={[0.72, 16, 12]} />
      <meshStandardMaterial color={colors.cloudBase} roughness={0.42} />
    </mesh>
    <mesh position={[-0.48, 0.18, 0.04]}>
      <sphereGeometry args={[0.46, 16, 12]} />
      <meshStandardMaterial color={colors.cloudHighlight} roughness={0.38} />
    </mesh>
    <mesh position={[0.05, 0.38, 0.04]}>
      <sphereGeometry args={[0.55, 16, 12]} />
      <meshStandardMaterial color={colors.cloudHighlight} roughness={0.36} />
    </mesh>
    <mesh position={[0.48, 0.17, 0]}>
      <sphereGeometry args={[0.42, 16, 12]} />
      <meshStandardMaterial color={colors.cloudShadow} roughness={0.45} />
    </mesh>
  </group>
}

function Shanyrak({ groupRef, colors }: { groupRef: RefObject<Group | null>; colors: SceneColors }) {
  return <group ref={groupRef} position={[0, -0.3, 0]}>
    {[0.9, 0.68, 0.46].map((radius) => <mesh key={radius}>
      <torusGeometry args={[radius, 0.035, 8, 48]} />
      <meshStandardMaterial color={colors.wood} roughness={0.38} metalness={0.12} />
    </mesh>)}
    {[0, 1, 2, 3].map((index) => <mesh key={index} rotation={[0, 0, index * Math.PI / 4]}>
      <boxGeometry args={[0.035, 1.8, 0.07]} />
      <meshStandardMaterial color={colors.gold} roughness={0.4} metalness={0.1} />
    </mesh>)}
    <mesh position={[0, 0, 0.06]}>
      <cylinderGeometry args={[0.12, 0.12, 0.1, 16]} />
      <meshStandardMaterial color={colors.gold} roughness={0.32} metalness={0.15} />
    </mesh>
  </group>
}

function SceneContent({ mode, pointer, colors }: {
  mode: SkySceneMode
  pointer: RefObject<{ x: number; y: number }>
  colors: SceneColors
}) {
  const cameraRef = useRef<PerspectiveCameraType | null>(null)
  const leftCloud = useRef<Group>(null)
  const rightCloud = useRef<Group>(null)
  const farCloud = useRef<Group>(null)
  const shanyrak = useRef<Group>(null)
  const elapsed = useRef(0)

  useFrame((_, delta) => {
    elapsed.current += delta
    const reveal = mode === 'reveal' ? Math.min(elapsed.current / 3.8, 1) : 0
    const followX = pointer.current.x * 0.28
    const followY = pointer.current.y * -0.18
    if (cameraRef.current) {
      cameraRef.current.position.x = MathUtils.damp(cameraRef.current.position.x, followX, 2, delta)
      cameraRef.current.position.y = MathUtils.damp(cameraRef.current.position.y, followY + reveal * 0.18, 2, delta)
      cameraRef.current.position.z = MathUtils.damp(cameraRef.current.position.z, mode === 'reveal' ? 8 - reveal * 1.25 : 8, 1.3, delta)
      cameraRef.current.lookAt(0, 0, 0)
    }
    if (leftCloud.current) leftCloud.current.position.x = MathUtils.lerp(-1.65, -8, reveal)
    if (rightCloud.current) rightCloud.current.position.x = MathUtils.lerp(1.7, 8, reveal)
    if (farCloud.current) farCloud.current.position.x = Math.sin(elapsed.current * 0.12) * 0.4
    if (shanyrak.current) {
      const scale = mode === 'reveal' ? 0.35 + reveal * 0.65 : 0.72
      shanyrak.current.scale.setScalar(scale)
    }
  })

  return <>
    <PerspectiveCamera ref={cameraRef} makeDefault position={[0, 0, 8]} fov={38} />
    <ambientLight intensity={0.85} />
    <directionalLight position={[-3, 5, 6]} intensity={2.2} color={colors.sunLight} />
    <pointLight position={[4, 2, 4]} intensity={1.2} color={colors.blue} />
    <mesh position={[1.8, 1.5, -1.5]}>
      <sphereGeometry args={[0.72, 20, 16]} />
      <meshStandardMaterial color={colors.sun} emissive={colors.gold} emissiveIntensity={0.7} roughness={0.55} />
    </mesh>
    <Float speed={0.16} floatIntensity={0.12} rotationIntensity={0.015}>
      <group ref={leftCloud} position={[-1.65, 0.75, 0.3]}>
        <CloudCluster position={[0, 0, 0]} scale={1.25} colors={colors} />
      </group>
    </Float>
    <Float speed={0.11} floatIntensity={0.1} rotationIntensity={0.01}>
      <group ref={rightCloud} position={[1.7, -0.85, -0.7]}>
        <CloudCluster position={[0, 0, 0]} scale={1.45} colors={colors} />
      </group>
    </Float>
    <Float speed={0.07} floatIntensity={0.08} rotationIntensity={0.008}>
      <group ref={farCloud} position={[0, 1.85, -2.2]}>
        <CloudCluster position={[0, 0, 0]} scale={0.72} colors={colors} />
      </group>
    </Float>
    {mode === 'reveal' && <>
      <Shanyrak groupRef={shanyrak} colors={colors} />
      <Sparkles count={22} scale={[7, 4.5, 3]} size={2.4} speed={0.28} color={colors.gold} />
    </>}
  </>
}

export default function SkyScene3D({ mode, pointer, colors }: {
  mode: SkySceneMode; pointer: RefObject<{ x: number; y: number }>
  colors: SceneColors
}) {
  return <Canvas className="sky-scene-canvas" dpr={[1, 1.35]} gl={{ antialias: false, alpha: true, powerPreference: 'low-power' }}>
    <SceneContent mode={mode} pointer={pointer} colors={colors} />
  </Canvas>
}
