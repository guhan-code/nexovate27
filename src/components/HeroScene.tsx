"use client";

import {
  Component,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Environment,
  Float,
  Lightformer,
  MeshDistortMaterial,
  RoundedBox,
  Sparkles,
} from "@react-three/drei";
import * as THREE from "three";
import SceneFallback from "@/components/SceneFallback";

class SceneBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

function OrbitShapes({ reduced }: { reduced: boolean }) {
  const ref = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    if (!ref.current) return;
    if (reduced) return;
    ref.current.rotation.y += delta * 0.28;
    ref.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.35) * 0.08;
  });

  return (
    <group ref={ref}>
      <RoundedBox
        args={[0.42, 0.42, 0.42]}
        radius={0.1}
        smoothness={4}
        position={[2.55, 0.9, 0.35]}
        rotation={[0.4, 0.6, 0.2]}
      >
        <meshStandardMaterial
          color="#d9ff3f"
          emissive="#d9ff3f"
          emissiveIntensity={0.45}
          roughness={0.2}
          metalness={0.55}
        />
      </RoundedBox>

      <mesh position={[-2.35, 1.25, -0.5]} rotation={[0.2, 0.5, 0.4]}>
        <octahedronGeometry args={[0.36, 0]} />
        <meshStandardMaterial
          color="#ff5c9a"
          emissive="#ff5c9a"
          emissiveIntensity={0.45}
          roughness={0.18}
          metalness={0.5}
        />
      </mesh>

      <mesh position={[1.45, -2.1, 0.6]} rotation={[0.4, 0.2, 0.1]}>
        <tetrahedronGeometry args={[0.4, 0]} />
        <meshStandardMaterial
          color="#5ce1ff"
          emissive="#5ce1ff"
          emissiveIntensity={0.4}
          roughness={0.2}
          metalness={0.55}
        />
      </mesh>

      <mesh position={[-1.7, -1.7, 0.4]} rotation={[1.1, 0.3, 0.2]}>
        <torusKnotGeometry args={[0.26, 0.075, 96, 16]} />
        <meshStandardMaterial
          color="#f4f1ff"
          emissive="#7c5cff"
          emissiveIntensity={0.35}
          roughness={0.1}
          metalness={0.9}
        />
      </mesh>

      <mesh position={[-0.6, 2.45, -0.4]}>
        <sphereGeometry args={[0.16, 24, 24]} />
        <meshStandardMaterial
          color="#fff"
          emissive="#d9ff3f"
          emissiveIntensity={0.9}
          roughness={0.1}
          metalness={0.4}
        />
      </mesh>
    </group>
  );
}

function Core({
  pointer,
  reduced,
}: {
  pointer: RefObject<{ x: number; y: number }>;
  reduced: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const ringA = useRef<THREE.Mesh>(null);
  const orbit = useRef<THREE.Group>(null);
  const { size } = useThree();
  const mobile = size.width < 900;

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const g = group.current;
    if (g) {
      const tx = mobile ? 0.05 : 2.1;
      const ty = mobile ? 1.55 : 0.08;
      const ts = mobile ? 0.5 : 1.12;
      g.position.x = THREE.MathUtils.damp(g.position.x, tx, 3, delta);
      g.position.y = THREE.MathUtils.damp(g.position.y, ty, 3, delta);
      const nextScale = THREE.MathUtils.damp(g.scale.x, ts, 3, delta);
      g.scale.setScalar(nextScale);
      const px = pointer.current?.x ?? 0;
      const py = pointer.current?.y ?? 0;
      g.rotation.y = THREE.MathUtils.damp(g.rotation.y, px * 0.42, 2.4, delta);
      g.rotation.x = THREE.MathUtils.damp(g.rotation.x, py * 0.24, 2.4, delta);
    }

    if (!reduced) {
      if (inner.current) {
        inner.current.rotation.y = t * 0.2;
        inner.current.rotation.z = Math.sin(t * 0.35) * 0.1;
      }
      if (ringA.current) {
        ringA.current.rotation.z = t * 0.34;
      }
      if (orbit.current) {
        orbit.current.rotation.z = t * 0.18;
      }
    }
  });

  return (
    <group
      ref={group}
      position={[mobile ? 0.05 : 2.1, mobile ? 1.55 : 0.08, 0]}
      scale={mobile ? 0.5 : 1.12}
    >
      <Float
        speed={reduced ? 0 : 1.25}
        rotationIntensity={reduced ? 0 : 0.22}
        floatIntensity={reduced ? 0 : 0.55}
      >
        <group ref={inner}>
          <mesh>
            <sphereGeometry args={[1.48, 96, 96]} />
            <MeshDistortMaterial
              color="#6a45ff"
              distort={0.36}
              speed={reduced ? 0.01 : 1.5}
              roughness={0.08}
              metalness={0.9}
              envMapIntensity={1.5}
            />
          </mesh>

          <mesh scale={1.07}>
            <icosahedronGeometry args={[1.48, 3]} />
            <meshBasicMaterial
              color="#c9b8ff"
              wireframe
              transparent
              opacity={0.13}
            />
          </mesh>

          <mesh scale={0.45}>
            <icosahedronGeometry args={[1.48, 1]} />
            <meshBasicMaterial color="#d9ff3f" wireframe transparent opacity={0.55} />
          </mesh>
        </group>

        <mesh ref={ringA} rotation={[Math.PI / 2.15, 0.28, 0.2]}>
          <torusGeometry args={[2.18, 0.026, 12, 180]} />
          <meshStandardMaterial
            color="#d9ff3f"
            emissive="#d9ff3f"
            emissiveIntensity={1.7}
            roughness={0.22}
            metalness={0.55}
          />
        </mesh>

        <mesh rotation={[Math.PI / 1.65, -0.45, 0.65]}>
          <torusGeometry args={[2.62, 0.018, 12, 180]} />
          <meshStandardMaterial
            color="#ff5c9a"
            emissive="#ff5c9a"
            emissiveIntensity={1.5}
            roughness={0.22}
            metalness={0.55}
          />
        </mesh>

        <mesh rotation={[Math.PI / 3.1, 0.3, -0.5]}>
          <torusGeometry args={[3.05, 0.012, 8, 180]} />
          <meshStandardMaterial
            color="#8f7dff"
            emissive="#7c5cff"
            emissiveIntensity={1.1}
            roughness={0.3}
            metalness={0.5}
            transparent
            opacity={0.55}
          />
        </mesh>

        <group ref={orbit}>
          <OrbitShapes reduced={reduced} />
        </group>

        <Sparkles
          count={70}
          scale={[8.5, 6.5, 5]}
          size={2.4}
          speed={reduced ? 0 : 0.35}
          opacity={0.65}
          color="#d9ff3f"
        />
        <Sparkles
          count={40}
          scale={[9, 7, 5]}
          size={1.8}
          speed={reduced ? 0 : 0.25}
          opacity={0.55}
          color="#b9a8ff"
        />
      </Float>
    </group>
  );
}

export default function HeroScene() {
  const pointer = useRef({ x: 0, y: 0 });
  const hostRef = useRef<HTMLDivElement>(null);
  const [reduced, setReduced] = useState(false);
  const [inView, setInView] = useState(true);

  // Only render the 3D scene while the hero is on screen, so the WebGL
  // loop doesn't compete with the arcade game or drain battery further down.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { rootMargin: "120px 0px" },
    );
    io.observe(host);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      mq.removeEventListener("change", sync);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <SceneBoundary fallback={<SceneFallback />}>
      <div ref={hostRef} className="hero-scene-host">
        <Canvas
          frameloop={inView ? "always" : "never"}
          camera={{ position: [0, 0, 7.2], fov: 42 }}
          dpr={[1, 1.6]}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
          }}
          style={{ pointerEvents: "none" }}
        >
        <ambientLight intensity={0.45} />
        <pointLight position={[4, 3, 5]} intensity={38} color="#d9ff3f" />
        <pointLight position={[-4, -2, 3]} intensity={26} color="#ff5c9a" />
        <pointLight position={[0, 4, -4]} intensity={22} color="#7c5cff" />

        <Environment resolution={256} frames={1}>
          <group rotation={[-Math.PI / 3, 0, 1]}>
            <Lightformer
              form="circle"
              intensity={5}
              rotation-x={Math.PI / 2}
              position={[0, 5, -9]}
              scale={2.5}
              color="#ffffff"
            />
            <Lightformer
              form="rect"
              intensity={4}
              color="#7c5cff"
              position={[-5, 1, -1]}
              rotation-y={Math.PI / 2}
              scale={[10, 10, 1]}
            />
            <Lightformer
              form="rect"
              intensity={3.5}
              color="#d9ff3f"
              position={[5, -1, 0]}
              rotation-y={-Math.PI / 2}
              scale={[8, 6, 1]}
            />
            <Lightformer
              form="rect"
              intensity={5}
              color="#ff5c9a"
              position={[0, 4, 4]}
              scale={[6, 2, 1]}
            />
            <Lightformer
              form="rect"
              intensity={2.5}
              color="#5ce1ff"
              position={[0, -5, 2]}
              rotation-x={Math.PI / 2}
              scale={[8, 3, 1]}
            />
          </group>
        </Environment>

        <Core pointer={pointer} reduced={reduced} />
        </Canvas>
      </div>
    </SceneBoundary>
  );
}
