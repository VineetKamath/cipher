"use client";
import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { zetaAbs, ZEROS } from "@/lib/zeta";
import { useLive } from "@/components/providers/Live";

const S0 = 0.05, S1 = 1.6, T0 = 2, T1 = 52, NS = 36, NT = 150;
const W = 6, L = 16; // world size: x = sigma, z = t
const X = (s: number) => ((s - S0) / (S1 - S0) - 0.5) * W;
const Z = (t: number) => -((t - T0) / (T1 - T0) - 0.5) * L;
const Hgt = (a: number) => Math.min(Math.log1p(a) * 1.1, 1.7);

function Surface() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(W, L, NS, NT); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const s = S0 + ((pos.getX(i) / W) + 0.5) * (S1 - S0);
      const t = T0 + ((-pos.getZ(i) / L) + 0.5) * (T1 - T0);
      pos.setY(i, Hgt(zetaAbs(s, t)));
    }
    return new THREE.WireframeGeometry(g);
  }, []);
  const line = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 400; i++) { const t = T0 + (i / 400) * (T1 - T0); pts.push(new THREE.Vector3(X(0.5), Hgt(zetaAbs(0.5, t)) + 0.01, Z(t))); }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, []);
  return (
    <group>
      <lineSegments geometry={geo}><lineBasicMaterial color="#111111" transparent opacity={0.28} /></lineSegments>
      <primitive object={new THREE.Line(line, new THREE.LineBasicMaterial({ color: "#D7261E" }))} />
    </group>
  );
}

function Zeros() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const pulse = useRef<number[]>(ZEROS.map(() => 0));
  const { on } = useLive();
  useEffect(() => on((e) => { if (e.name === "Committed") pulse.current[Math.floor(Math.random() * ZEROS.length)] = 1; }), [on]);
  useFrame((_, dt) => {
    refs.current.forEach((m, i) => {
      if (!m) return; pulse.current[i] = Math.max(0, pulse.current[i] - dt * 1.2);
      const k = 1 + pulse.current[i] * 2.2; m.scale.setScalar(k);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.55 + pulse.current[i] * 0.45;
    });
  });
  return (
    <>
      {ZEROS.map((t, i) => (
        <mesh key={t} ref={(m) => { refs.current[i] = m; }} position={[X(0.5), 0.02, Z(t)]}>
          <sphereGeometry args={[0.07, 12, 12]} />
          <meshBasicMaterial color="#D7261E" transparent opacity={0.6} />
        </mesh>
      ))}
    </>
  );
}

function Rig() {
  useFrame(({ camera, clock }) => {
    const a = clock.getElapsedTime() * 0.05;
    camera.position.set(Math.sin(a) * 6 + 9, 7.5, Math.cos(a) * 4 + 12);
    camera.lookAt(0, 0.2, -1);
  });
  return null;
}

export default function ZetaSurface() {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ fov: 32, position: [6, 6.5, 10] }} gl={{ antialias: true, alpha: true, powerPreference: "low-power" }} aria-label="Live 3D surface of |ζ(s)|; the critical line Re(s)=1/2 is red, and its zeros pulse once per real attempt">
      <Rig />
      <Surface />
      <Zeros />
    </Canvas>
  );
}
