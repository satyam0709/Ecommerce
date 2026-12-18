"use client";

import { useGLTF } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Component, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Box3, MathUtils, Vector3 } from "three";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const MASCOT_GLB_URL = "/assets/mascot.glb";

const MASCOT_QUIPS = [
  "Need help finding your fit?",
  "Crafted for everyday comfort.",
  "Free delivery on orders over ₹999!",
  "Tap New In to see fresh arrivals.",
];

class MascotErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function useBlinkTimer(reducedMotion) {
  const blinkRef = useRef({ nextAt: 2.5, progress: -1 });

  return (elapsed, delta) => {
    if (reducedMotion) return 0;
    const state = blinkRef.current;

    if (state.progress < 0 && elapsed >= state.nextAt) {
      state.progress = 0;
    }

    if (state.progress >= 0) {
      state.progress += delta / 0.15;
      if (state.progress >= 1) {
        state.progress = -1;
        state.nextAt = elapsed + 2.8 + Math.random() * 2;
        return 0;
      }
      return Math.sin(state.progress * Math.PI);
    }

    return 0;
  };
}

function updateGlbRigFrame(root, rig, pointer, elapsed, delta, reducedMotion, blink) {
  if (!reducedMotion) {
    root.position.y = Math.sin(elapsed * 1.8) * 0.08;
  }

  const head = rig.headNode || root;
  const factor = 1 - Math.exp(-8 * delta);
  const targetY = rig.baseRot.y + pointer.x * 0.55;
  const targetX = rig.baseRot.x + pointer.y * 0.28;
  head.rotation.y = MathUtils.lerp(head.rotation.y, targetY, factor);
  head.rotation.x = MathUtils.lerp(head.rotation.x, targetX, factor);

  if (rig.blinkTargets.length > 0) {
    for (const item of rig.blinkTargets) {
      item.mesh.morphTargetInfluences[item.index] = blink;
    }
  } else if (rig.eyeNodes.length > 0) {
    const sy = 1 - blink * 0.9;
    for (const item of rig.eyeNodes) {
      item.node.scale.y = item.baseScaleY * sy;
    }
  }
}

function GlbMascot({ url, pointerRef, reducedMotion }) {
  const { scene } = useGLTF(url);
  const rootRef = useRef(null);
  const rigRef = useRef({
    headNode: null,
    blinkTargets: [],
    eyeNodes: [],
    baseRot: { x: 0, y: 0 },
  });
  const stepBlink = useBlinkTimer(reducedMotion);

  const cloned = useMemo(() => {
    const copy = scene.clone(true);
    const box = new Box3().setFromObject(copy);
    const size = new Vector3();
    const center = new Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 1.55 / maxDim;
    copy.scale.setScalar(scale);
    copy.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    return copy;
  }, [scene]);

  useEffect(() => {
    let foundHead = null;
    const targets = [];
    const eyes = [];

    cloned.traverse((node) => {
      if (!foundHead && /head|neck/i.test(node.name || "")) {
        foundHead = node;
      }
      if (node.isMesh && node.morphTargetDictionary && node.morphTargetInfluences) {
        for (const [key, idx] of Object.entries(node.morphTargetDictionary)) {
          if (/blink|eyeclose|eyesclosed/i.test(key)) {
            targets.push({ mesh: node, index: idx });
          }
        }
      }
      if (node.isMesh && /eye/i.test(node.name || "")) {
        eyes.push({ node, baseScaleY: node.scale.y || 1 });
      }
    });

    const targetNode = foundHead || cloned;
    rigRef.current = {
      headNode: targetNode,
      blinkTargets: targets,
      eyeNodes: eyes,
      baseRot: { x: targetNode.rotation.x, y: targetNode.rotation.y },
    };
  }, [cloned]);

  useFrame((state, delta) => {
    const root = rootRef.current;
    if (!root) return;
    const elapsed = state.clock.elapsedTime;
    const blink = stepBlink(elapsed, delta);
    updateGlbRigFrame(
      root,
      rigRef.current,
      pointerRef.current,
      elapsed,
      delta,
      reducedMotion,
      blink,
    );
  });

  return (
    <group ref={rootRef}>
      <primitive object={cloned} />
    </group>
  );
}

function ProceduralMascot({ pointerRef, reducedMotion }) {
  const rootRef = useRef(null);
  const headRef = useRef(null);
  const leftEyeRef = useRef(null);
  const rightEyeRef = useRef(null);
  const stepBlink = useBlinkTimer(reducedMotion);

  useFrame((state, delta) => {
    const root = rootRef.current;
    const head = headRef.current;
    if (!root || !head) return;

    const elapsed = state.clock.elapsedTime;
    if (!reducedMotion) {
      root.position.y = Math.sin(elapsed * 1.8) * 0.08;
    }

    const factor = 1 - Math.exp(-8 * delta);
    head.rotation.y = MathUtils.lerp(head.rotation.y, pointerRef.current.x * 0.55, factor);
    head.rotation.x = MathUtils.lerp(head.rotation.x, pointerRef.current.y * 0.28, factor);

    const blink = stepBlink(elapsed, delta);
    const eyeScaleY = Math.max(0.08, 1 - blink * 0.92);
    if (leftEyeRef.current) leftEyeRef.current.scale.y = eyeScaleY;
    if (rightEyeRef.current) rightEyeRef.current.scale.y = eyeScaleY;
  });

  return (
    <group ref={rootRef}>
      {/* Torso */}
      <mesh position={[0, -0.36, 0]}>
        <capsuleGeometry args={[0.28, 0.22, 12, 24]} />
        <meshStandardMaterial color="#b5472b" roughness={0.45} metalness={0.08} />
      </mesh>

      {/* Gold collar ring */}
      <mesh position={[0, -0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.24, 0.045, 12, 28]} />
        <meshStandardMaterial color="#c9993f" roughness={0.35} metalness={0.25} />
      </mesh>

      {/* Head assembly tracking cursor */}
      <group ref={headRef} position={[0, 0.24, 0]}>
        <mesh>
          <sphereGeometry args={[0.38, 28, 28]} />
          <meshStandardMaterial color="#fbf6ef" roughness={0.35} metalness={0.05} />
        </mesh>

        {/* Cap crown */}
        <mesh position={[0, 0.19, -0.02]}>
          <sphereGeometry args={[0.34, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
          <meshStandardMaterial color="#b5472b" roughness={0.5} />
        </mesh>

        {/* Cap brim */}
        <mesh position={[0, 0.2, 0.24]} rotation={[0.18, 0, 0]}>
          <cylinderGeometry
            args={[0.24, 0.26, 0.04, 20, 1, false, -Math.PI * 0.45, Math.PI * 0.9]}
          />
          <meshStandardMaterial color="#c9993f" roughness={0.4} />
        </mesh>

        {/* Eyes */}
        <mesh ref={leftEyeRef} position={[-0.13, 0.03, 0.34]}>
          <sphereGeometry args={[0.052, 16, 16]} />
          <meshStandardMaterial color="#231f1c" roughness={0.2} />
        </mesh>
        <mesh ref={rightEyeRef} position={[0.13, 0.03, 0.34]}>
          <sphereGeometry args={[0.052, 16, 16]} />
          <meshStandardMaterial color="#231f1c" roughness={0.2} />
        </mesh>
      </group>
    </group>
  );
}

export function CornerMascot() {
  const reducedMotion = usePrefersReducedMotion();
  const containerRef = useRef(null);
  const pointerRef = useRef({ x: 0, y: 0 });

  const [hasGlbAsset, setHasGlbAsset] = useState(false);
  const [bubbleOpen, setBubbleOpen] = useState(false);
  const [quipIndex, setQuipIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch(MASCOT_GLB_URL, { method: "HEAD" })
      .then((res) => {
        if (!cancelled && res.ok) {
          setHasGlbAsset(true);
        }
      })
      .catch(() => {
        // Keep procedural fallback if public/assets/mascot.glb is unavailable.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handlePointerMove = (event) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const nx = MathUtils.clamp((event.clientX - cx) / (window.innerWidth * 0.45), -1, 1);
      const ny = MathUtils.clamp((event.clientY - cy) / (window.innerHeight * 0.45), -1, 1);
      pointerRef.current.x = nx;
      pointerRef.current.y = ny;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", handlePointerMove);
  }, []);

  useEffect(() => {
    if (!bubbleOpen) return undefined;
    const timer = window.setTimeout(() => setBubbleOpen(false), 4500);
    return () => window.clearTimeout(timer);
  }, [bubbleOpen, quipIndex]);

  const handleClick = () => {
    setQuipIndex((prev) => (bubbleOpen ? (prev + 1) % MASCOT_QUIPS.length : prev));
    setBubbleOpen(true);
  };

  const fallbackMascot = <ProceduralMascot pointerRef={pointerRef} reducedMotion={reducedMotion} />;

  return (
    <div
      ref={containerRef}
      data-mascot-widget="true"
      className="pointer-events-none fixed right-5 bottom-5 z-30 hidden flex-col items-end md:flex"
    >
      {bubbleOpen ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto relative mb-2 max-w-[220px] rounded-2xl border border-line bg-surface px-3.5 py-2 text-body-sm font-medium text-ink shadow-float"
        >
          <span>{MASCOT_QUIPS[quipIndex]}</span>
          <span
            aria-hidden="true"
            className="absolute -bottom-1.5 right-6 size-3 rotate-45 border-r border-b border-line bg-surface"
          />
        </div>
      ) : null}

      <button
        type="button"
        onClick={handleClick}
        aria-label="Loom & Line mascot — click for a quick tip"
        className="pointer-events-auto relative size-32 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [0, 0.05, 3.2], fov: 36 }}
          gl={{ alpha: true, antialias: true }}
        >
          <ambientLight intensity={0.9} />
          <directionalLight position={[2.5, 3.5, 4]} intensity={1.25} />
          <directionalLight position={[-2, -1, 2]} intensity={0.45} color="#ebdcc8" />

          {hasGlbAsset ? (
            <MascotErrorBoundary fallback={fallbackMascot}>
              <Suspense fallback={fallbackMascot}>
                <GlbMascot
                  url={MASCOT_GLB_URL}
                  pointerRef={pointerRef}
                  reducedMotion={reducedMotion}
                />
              </Suspense>
            </MascotErrorBoundary>
          ) : (
            fallbackMascot
          )}
        </Canvas>
      </button>
    </div>
  );
}
