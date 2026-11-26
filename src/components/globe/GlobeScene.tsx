import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { markerPosition, PLACES, type Place } from "@/data/places";
import { gesture } from "@/components/globe/gesture";

export type GlobeMode = "drift" | "hand" | "hold";

const GLOBE_R = 1;
const MIN_PHI = 0.28;
const MAX_PHI = Math.PI - 0.28;
const MIN_R = 1.72;
const MAX_R = 5.4;
const FOCUS_R = 2.08;
const DRIFT_SPEED = 0.15;

const ATMOS_VERT = /* glsl */ `
  out vec3 vNormal;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ATMOS_FRAG = /* glsl */ `
  in vec3 vNormal;
  out vec4 fragColor;
  void main() {
    float intensity = pow(0.68 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.1);
    vec3 color = mix(vec3(0.45, 0.68, 0.95), vec3(0.96, 0.78, 0.46), clamp(intensity, 0.0, 1.0));
    fragColor = vec4(color, 1.0) * intensity;
  }
`;

type SceneProps = {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onMode: (mode: GlobeMode) => void;
};

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

function lerpAngle(a: number, b: number, t: number) {
  const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + diff * t;
}

function pointerSpan(points: Map<number, { x: number; y: number }>) {
  const [a, b] = [...points.values()];
  if (!a || !b) return 0;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function makeGlowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);
  const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, "rgba(255,255,255,1)");
  glow.addColorStop(0.22, "rgba(255,255,255,0.72)");
  glow.addColorStop(0.5, "rgba(255,255,255,0.16)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function Stars() {
  const geometry = useMemo(() => {
    const count = 480;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const radius = 11 + Math.random() * 9;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi);
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  return (
    <points geometry={geometry} raycast={() => null}>
      <pointsMaterial
        color="#d5e2f2"
        size={0.028}
        sizeAttenuation
        transparent
        opacity={0.7}
        depthWrite={false}
      />
    </points>
  );
}

function Earth({ onEmpty }: { onEmpty: () => void }) {
  const gl = useThree((state) => state.gl);
  const [day, night, bump] = useLoader(THREE.TextureLoader, [
    "/textures/earth-day.jpg",
    "/textures/earth-night.jpg",
    "/textures/earth-bump.png",
  ]);

  useEffect(() => {
    const max = gl.capabilities.getMaxAnisotropy();
    day.colorSpace = THREE.SRGBColorSpace;
    night.colorSpace = THREE.SRGBColorSpace;
    day.anisotropy = max;
    night.anisotropy = max;
    bump.anisotropy = max;
  }, [gl, day, night, bump]);

  return (
    <mesh
      onClick={(event) => {
        event.stopPropagation();
        if (gesture.travel > 8) return;
        onEmpty();
      }}
    >
      <sphereGeometry args={[GLOBE_R, 64, 64]} />
      <meshStandardMaterial
        map={day}
        bumpMap={bump}
        bumpScale={0.032}
        roughness={0.78}
        metalness={0.05}
        emissive="#ffd2a8"
        emissiveMap={night}
        emissiveIntensity={1.15}
      />
    </mesh>
  );
}

function Clouds() {
  const clouds = useLoader(THREE.TextureLoader, "/textures/earth-clouds.png");
  const ref = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.rotation.y += Math.min(delta, 0.05) * 0.018;
  });

  return (
    <mesh ref={ref} scale={1.01} raycast={() => null}>
      <sphereGeometry args={[GLOBE_R, 48, 48]} />
      <meshStandardMaterial
        color="#f4f7fb"
        alphaMap={clouds}
        transparent
        opacity={0.42}
        depthWrite={false}
        roughness={1}
        metalness={0}
      />
    </mesh>
  );
}

function Atmosphere() {
  return (
    <mesh scale={1.14} raycast={() => null}>
      <sphereGeometry args={[GLOBE_R, 48, 48]} />
      <shaderMaterial
        glslVersion={THREE.GLSL3}
        side={THREE.BackSide}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        vertexShader={ATMOS_VERT}
        fragmentShader={ATMOS_FRAG}
      />
    </mesh>
  );
}

function Marker({
  place,
  selected,
  glow,
  onSelect,
}: {
  place: Place;
  selected: boolean;
  glow: THREE.Texture;
  onSelect: (id: string) => void;
}) {
  const position = useMemo(() => markerPosition(place.lat, place.lon, GLOBE_R * 1.028), [place]);
  const outward = useMemo(() => position.clone().multiplyScalar(2), [position]);
  const core = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Sprite>(null);
  const ring = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + place.lat * 0.05;
    const pulse = 1 + Math.sin(t * 2.3) * (selected ? 0.06 : 0.14);
    if (core.current) core.current.scale.setScalar((selected ? 1.35 : 1) * pulse);
    if (halo.current) {
      const size = (selected ? 0.26 : 0.15) * pulse;
      halo.current.scale.set(size, size, 1);
    }
    if (ring.current) {
      const scale = 1 + Math.sin(t * 2.8) * 0.08;
      ring.current.scale.setScalar(scale);
      ring.current.lookAt(outward);
    }
  });

  return (
    <group position={position}>
      <mesh ref={core}>
        <sphereGeometry args={[0.016, 16, 16]} />
        <meshBasicMaterial color={selected ? "#fff6df" : "#f2b544"} />
      </mesh>
      <sprite ref={halo}>
        <spriteMaterial
          map={glow}
          color={selected ? "#ffe7b8" : "#f2b544"}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      {selected ? (
        <mesh ref={ring}>
          <ringGeometry args={[0.042, 0.05, 40]} />
          <meshBasicMaterial color="#f2b544" transparent opacity={0.95} side={THREE.DoubleSide} />
        </mesh>
      ) : null}
      <mesh
        onClick={(event) => {
          event.stopPropagation();
          if (gesture.travel > 8) return;
          onSelect(place.id);
        }}
      >
        <sphereGeometry args={[0.072, 12, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Rig({ selectedId, onSelect, onMode }: SceneProps) {
  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);
  const start = PLACES.find((place) => place.id === "lisbon") ?? PLACES[0];
  const theta = useRef(start?.theta ?? 0);
  const phi = useRef(start?.phi ?? 1.1);
  const radius = useRef(3.25);
  const velTheta = useRef(0);
  const velPhi = useRef(0);
  const dragging = useRef(false);
  const locked = useRef(false);
  const focusing = useRef(false);
  const idle = useRef(3);
  const appliedId = useRef<string | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<number | null>(null);
  const lastMove = useRef(0);
  const reduceMotion = useRef(false);
  const mode = useRef<GlobeMode>("drift");
  const onSelectRef = useRef(onSelect);
  const onModeRef = useRef(onMode);
  const selectedRef = useRef(selectedId);
  onSelectRef.current = onSelect;
  onModeRef.current = onMode;
  selectedRef.current = selectedId;

  const setMode = (next: GlobeMode) => {
    if (mode.current === next) return;
    mode.current = next;
    onModeRef.current(next);
  };

  useEffect(() => {
    reduceMotion.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = gl.domElement;

    const onDown = (event: PointerEvent) => {
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      gesture.travel = 0;
      dragging.current = true;
      idle.current = 0;
      lastMove.current = performance.now();
      setMode("hand");
      if (pointers.current.size >= 2) pinch.current = pointerSpan(pointers.current);
    };

    const onMove = (event: PointerEvent) => {
      const prev = pointers.current.get(event.pointerId);
      if (!prev) return;
      const dx = event.clientX - prev.x;
      const dy = event.clientY - prev.y;
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      gesture.travel += Math.abs(dx) + Math.abs(dy);

      if (pointers.current.size >= 2 && pinch.current) {
        const span = pointerSpan(pointers.current);
        if (span > 0) {
          radius.current = clamp(radius.current * (pinch.current / span), MIN_R, MAX_R);
          pinch.current = span;
        }
        return;
      }

      const now = performance.now();
      const dt = Math.max((now - lastMove.current) / 1000, 0.008);
      lastMove.current = now;
      const fov = (camera as THREE.PerspectiveCamera).fov * (Math.PI / 180);
      const globePx =
        (GLOBE_R / radius.current) * ((el.clientHeight || 1) / 2) / Math.tan(fov / 2);
      const sens = 1 / Math.max(globePx, 40);
      const dTheta = -dx * sens;
      const dPhi = -dy * sens;
      theta.current += dTheta;
      phi.current = clamp(phi.current + dPhi, MIN_PHI, MAX_PHI);
      velTheta.current = dTheta / dt;
      velPhi.current = dPhi / dt;

      if (gesture.travel > 8) {
        locked.current = false;
        focusing.current = false;
        if (selectedRef.current) {
          selectedRef.current = null;
          onSelectRef.current(null);
        }
      }
    };

    const onUp = (event: PointerEvent) => {
      pointers.current.delete(event.pointerId);
      if (pointers.current.size < 2) pinch.current = null;
      if (pointers.current.size === 0) {
        dragging.current = false;
        velTheta.current = clamp(velTheta.current, -1.8, 1.8);
        velPhi.current = clamp(velPhi.current, -1.4, 1.4);
      }
    };

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      idle.current = 0;
      radius.current = clamp(radius.current * Math.exp(event.deltaY * 0.0011), MIN_R, MAX_R);
    };

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("wheel", onWheel);
    };
  }, [camera, gl]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const id = selectedRef.current;

    if (id !== appliedId.current) {
      appliedId.current = id;
      velTheta.current = 0;
      velPhi.current = 0;
      if (id) {
        locked.current = true;
        focusing.current = true;
        idle.current = 0;
        setMode("hold");
      } else if (!dragging.current) {
        locked.current = false;
        focusing.current = false;
      }
    }

    if (dragging.current) {
      setMode("hand");
    } else if (focusing.current && id) {
      const place = PLACES.find((item) => item.id === id);
      if (place) {
        const k = reduceMotion.current ? 1 : 1 - Math.exp(-4.8 * dt);
        theta.current = lerpAngle(theta.current, place.theta, k);
        phi.current = THREE.MathUtils.lerp(
          phi.current,
          clamp(place.phi, MIN_PHI, MAX_PHI),
          k,
        );
        radius.current = THREE.MathUtils.lerp(radius.current, FOCUS_R, k);
        const remain = Math.abs(
          Math.atan2(Math.sin(place.theta - theta.current), Math.cos(place.theta - theta.current)),
        );
        if (remain < 0.004 && Math.abs(radius.current - FOCUS_R) < 0.012) {
          focusing.current = false;
        }
      }
      setMode("hold");
    } else if (locked.current) {
      setMode("hold");
    } else {
      const damp = Math.exp(-2.6 * dt);
      velTheta.current *= damp;
      velPhi.current *= damp;
      theta.current += velTheta.current * dt;
      phi.current = clamp(phi.current + velPhi.current * dt, MIN_PHI, MAX_PHI);
      idle.current += dt;
      const coasting = Math.abs(velTheta.current) > 0.03 || Math.abs(velPhi.current) > 0.03;
      if (!reduceMotion.current && !coasting && idle.current > 1.45) {
        theta.current += DRIFT_SPEED * dt;
        setMode("drift");
      } else if (coasting) {
        setMode("hand");
      }
    }

    const r = radius.current;
    const p = phi.current;
    const t = theta.current;
    camera.position.set(
      r * Math.sin(p) * Math.sin(t),
      r * Math.cos(p),
      r * Math.sin(p) * Math.cos(t),
    );
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
  });

  return null;
}

function SceneContents({ selectedId, onSelect, onMode }: SceneProps) {
  const glow = useMemo(() => makeGlowTexture(), []);
  useEffect(() => () => glow.dispose(), [glow]);

  return (
    <>
      <ambientLight intensity={0.32} color="#b7c6dc" />
      <hemisphereLight args={["#c5d6ee", "#2a2118", 0.32]} />
      <directionalLight position={[1.4, 0.7, 4.6]} intensity={2.15} color="#fff5e8" />
      <directionalLight position={[-3.2, -0.4, -1.5]} intensity={0.22} color="#7aa2d4" />
      <Stars />
      <Earth onEmpty={() => onSelect(null)} />
      <Clouds />
      <Atmosphere />
      {PLACES.map((place) => (
        <Marker
          key={place.id}
          place={place}
          selected={place.id === selectedId}
          glow={glow}
          onSelect={onSelect}
        />
      ))}
      <Rig selectedId={selectedId} onSelect={onSelect} onMode={onMode} />
    </>
  );
}

export function GlobeScene(props: SceneProps) {
  return (
    <Canvas
      camera={{ fov: 42, near: 0.08, far: 50, position: [0, 0.55, 3.25] }}
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      style={{ touchAction: "none" }}
    >
      <color attach="background" args={["#061018"]} />
      <fog attach="fog" args={["#061018", 10, 26]} />
      <Suspense fallback={null}>
        <SceneContents {...props} />
      </Suspense>
    </Canvas>
  );
}
