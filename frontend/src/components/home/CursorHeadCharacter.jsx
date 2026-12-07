"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { buildRig, poseRig, WAVE_MS } from "./characterRig";

/**
 * Camera framing + voice pitch per character.
 * y = height the camera looks at (metres), dist = camera distance.
 */
const PRESETS = {
  men: { y: 1.3, dist: 2.75, pitch: 0.9 },
  women: { y: 1.26, dist: 2.7, pitch: 1.25 },
  child: { y: 1.02, dist: 2.15, pitch: 1.6 },
};

function Rig({ src, side, pointerRef, stateRef, reduce }) {
  const gltf = useGLTF(src, false, true); // no draco, meshopt on
  const { camera } = useThree();
  const rig = useMemo(() => {
    const model = cloneSkinned(gltf.scene);
    model.traverse((o) => {
      if (o.isSkinnedMesh) o.frustumCulled = false;
    });
    return { model, ...buildRig(model, side) };
  }, [gltf, side]);

  useLayoutEffect(() => {
    rig.model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rig.model);
    if (!box.isEmpty()) {
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const framedHeight = size.y * 0.48;
      const topY = box.max.y + size.y * 0.1;
      const targetY = topY - framedHeight / 2;
      const halfFov = THREE.MathUtils.degToRad((camera.fov || 30) / 2);
      const dist = framedHeight / (2 * Math.tan(halfFov));
      camera.position.set(center.x, targetY, center.z + dist);
      camera.lookAt(center.x, targetY, center.z);
      camera.updateProjectionMatrix();
    }
  }, [rig, camera]);

  const sm = useRef({ hx: 0, hy: 0, ex: 0, ey: 0, wave: 0 });

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const t = state.clock.elapsedTime;
    const s = sm.current;
    const p = pointerRef?.current;
    const act = !!p?.active;

    // Where the character looks: the cursor, or a slow idle look-around
    const idle = reduce || act ? 0 : 1;
    const tx = act ? p.x : Math.sin(t * 0.55) * 0.28 * idle;
    const ty = act ? p.y : Math.sin(t * 0.8 + 1) * 0.1 * idle;

    // Frame-rate independent smoothing: head is calm, eyes are quicker
    const kHead = 1 - Math.exp(-dt * 5.5);
    const kEye = 1 - Math.exp(-dt * 13);
    s.hx += (tx - s.hx) * kHead;
    s.hy += (ty - s.hy) * kHead;
    s.ex += (tx - s.ex) * kEye;
    s.ey += (ty - s.ey) * kEye;

    const st = stateRef.current;
    const now = performance.now();
    const waving = now < st.until;
    const wavePhase = waving ? Math.max(0, Math.min(1, 1 - (st.until - now) / WAVE_MS)) : 1;
    s.wave += ((waving ? 1 : 0) - s.wave) * (1 - Math.exp(-dt * (waving ? 24 : 10)));
    if (!waving && s.wave < 0.002) s.wave = 0;

    poseRig(rig, { hx: s.hx, hy: s.hy, ex: s.ex, ey: s.ey, wave: s.wave, wavePhase, t });
  });

  return <primitive object={rig.model} />;
}

export function CursorHeadCharacter({
  presetKey = "men",
  src, // path to the .glb, e.g. "/models/men.glb"
  alt = "",
  pointerRef,
  greetTrigger,
  isActive = true,
  showBubble = true,
  greeting = "Hi!",
  subtitle = "Welcome to Loom & Line", // small second line under the greeting
  waveSide = "L", // "L" = the character's left hand (right side of your screen)
  className = "",
}) {
  const preset = PRESETS[presetKey] || PRESETS.men;
  const wrapRef = useRef(null);
  const stateRef = useRef({ until: 0 });
  const hideTimer = useRef(0);
  const lastTriggerRef = useRef(greetTrigger ?? 0);
  const [greet, setGreet] = useState(false);
  const [active, setActive] = useState(true);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    setReduce(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  // Only render continuously while ScrollStory marks this scene as active
  useEffect(() => {
    const scene = wrapRef.current?.closest("[data-active]");
    if (!scene) return;
    const update = () => setActive(scene.dataset.active === "1");
    update();
    const mo = new MutationObserver(update);
    mo.observe(scene, { attributes: true, attributeFilter: ["data-active"] });
    return () => mo.disconnect();
  }, []);

  useEffect(() => () => clearTimeout(hideTimer.current), []);

  const triggerGreet = () => {
    const now = performance.now();
    if (now < stateRef.current.until) return;
    clearTimeout(hideTimer.current);
    stateRef.current.until = now + WAVE_MS;
    setGreet(true);
    hideTimer.current = setTimeout(() => setGreet(false), WAVE_MS + 700);
  };

  useEffect(() => {
    if (greetTrigger === undefined) return;
    if (greetTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = greetTrigger;
      if (isActive && greetTrigger > 0) {
        triggerGreet();
      }
    }
  }, [greetTrigger, isActive]);

  const onEnter = () => {
    if (greetTrigger !== undefined) return;
    triggerGreet();
  };

  const onLeave = () => {
    // Wait for next pointer enter to wave and greet again
  };

  // Position bubble at head height (top ~12% of container), on the waving-arm side
  // Put the bubble on the side OPPOSITE the waving arm (the empty corner),
  // so it never covers his face, hair, body or hand.
  const bubblePos = waveSide === "L"
    ? { left: "5%", top: "4%" }
    : { right: "5%", top: "4%" };

  return (
    <div
      ref={wrapRef}
      className={`relative h-full w-full select-none ${className}`}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      role="img"
      aria-label={alt}
    >
      {/* Canvas is wider than the box so the waving arm never gets clipped */}
      <div
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: "-40%",
          width: "180%",
          pointerEvents: "none",
        }}
      >
        <Canvas
          flat
          dpr={[1, 1.75]}
          frameloop={active ? "always" : "demand"}
          gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
          camera={{ fov: 30, near: 0.1, far: 20, position: [0, preset.y, preset.dist] }}
          onCreated={({ camera }) => {
            camera.lookAt(0, preset.y, 0);
          }}
        >
          <hemisphereLight args={["#ffffff", "#d9d2c3", 1.15]} />
          <directionalLight position={[2.5, 3.5, 4]} intensity={2.1} />
          <directionalLight position={[-3, 1.5, 2]} intensity={0.8} />
          <Suspense fallback={null}>
            <Rig
              src={src}
              side={waveSide}
              pointerRef={pointerRef}
              stateRef={stateRef}
              reduce={reduce}
            />
          </Suspense>
        </Canvas>
      </div>

      {/* Animated hover greeting bubble (no voice) */}
      {showBubble ? (
        <div
          aria-hidden="true"
          className="z-20"
          style={{
            position: "absolute",
            top: "18px",
            ...bubblePos,
            background: "rgba(255, 255, 255, 0.96)",
            backdropFilter: "blur(8px)",
            color: "#1c1b18",
            borderRadius: "20px",
            padding: "10px 18px 11px",
            fontSize: "clamp(16px, 1.8vw, 22px)",
            fontWeight: 700,
            letterSpacing: "-0.01em",
            maxWidth: "36%",
            width: "max-content",
            boxShadow: "0 12px 30px rgba(0, 0, 0, 0.14)",
            border: "1px solid rgba(0, 0, 0, 0.06)",
            pointerEvents: "none",
            opacity: greet ? 1 : 0,
            filter: greet ? "blur(0px)" : "blur(3px)",
            transform: greet
              ? "translateY(0px) scale(1) rotate(0deg)"
              : "translateY(10px) scale(0.8) rotate(-3deg)",
            transition:
              "opacity 140ms ease, filter 140ms ease, transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1)",
          }}
        >
          <style>{`@keyframes hc-wave{0%,100%{transform:rotate(0)}25%{transform:rotate(16deg)}50%{transform:rotate(-10deg)}75%{transform:rotate(14deg)}}`}</style>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            {greeting}
            <span
              style={{
                display: "inline-block",
                transformOrigin: "70% 80%",
                animation: greet ? "hc-wave 0.9s ease-in-out 2" : "none",
              }}
            >
              👋
            </span>
          </div>
          {subtitle ? (
            <div
              style={{
                marginTop: "2px",
                fontSize: "clamp(11px, 1.05vw, 13px)",
                lineHeight: 1.3,
                whiteSpace: "normal",
                textWrap: "balance",
                fontWeight: 500,
                letterSpacing: "0.01em",
                color: "#6b675e",
              }}
            >
              {subtitle}
            </div>
          ) : null}
          <span
            style={{
              position: "absolute",
              bottom: "-6px",
              ...(waveSide === "L" ? { right: "22px" } : { left: "22px" }),
              width: "12px",
              height: "12px",
              background: "rgba(255, 255, 255, 0.96)",
              transform: "rotate(45deg)",
              borderRadius: "2px",
            }}
          />
        </div>
      ) : null}
    </div>
  );
}