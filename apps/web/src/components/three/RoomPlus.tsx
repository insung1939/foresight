// 내 방 가구 2탄(21~50번째). 후기: '가구 20개를 다 모으면 별이 쓸모없다' → 가구 50개 + 복층(★80).
//  - 원룸부터 바로 보이는 작은 소품(벽시계·돼지 저금통·턴테이블·빈백·네온·기타)
//  - 펜트하우스 소품(홈바·오락기·망원경·안마의자·러닝머신·불멍 테이블·시바견·로봇청소기·시세 전광판·황소상)
//  - 복층(천장 6m · 2층 다락 · 나선 계단): 2층 서재·해먹·트레이딩 룸·지구본·황금 왕좌,
//    1층 샹들리에·큰 나무·자쿠지·드론·슈퍼카·미끄럼틀·로켓·원통 수족관
// 모두 코드로 그린다(외부 파일 없음). 위치는 방 크기(Layout)에 맞춰 정한다.
import { RoundedBox } from "./RBox";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { CanvasTexture, CatmullRomCurve3, Color, DoubleSide, Object3D, RepeatWrapping, SRGBColorSpace, TubeGeometry, Vector3, type Group, type InstancedMesh, type Mesh, type MeshStandardMaterial, type PointLight } from "three";
import { fabric, marble, rnd, tex, useTexRepeat, woodFloor, type Layout } from "./Room3D";

type V3 = [number, number, number];
const Wood = ({ c = "#8a5a3b", r = 0.55 }: { c?: string; r?: number }) => <meshStandardMaterial color={c} roughness={r} />;
const Metal = ({ c = "#2b2b30", r = 0.35 }: { c?: string; r?: number }) => <meshStandardMaterial color={c} metalness={0.85} roughness={r} />;
const Gold = () => <meshStandardMaterial color="#f2c14e" metalness={1} roughness={0.22} />;
const Glow = ({ c }: { c: string }) => <meshBasicMaterial color={c} toneMapped={false} />;

/** 같은 모양 여러 개(책·크리스털)를 한 번에 그린다(인스턴싱) — 책 수백 권을 따로 그리면 느려진다 */
export function Inst({ items, children, shadow = true }: { items: { p: V3; s: V3; c: string; rz?: number }[]; children: ReactNode; shadow?: boolean }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    const col = new Color();
    items.forEach((b, i) => {
      o.position.set(...b.p);
      o.rotation.set(0, 0, b.rz ?? 0);
      o.scale.set(...b.s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, col.set(b.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow={shadow} receiveShadow>
      {children}
    </instancedMesh>
  );
}

/** 펜트하우스·복층에서 위치가 다른 가구: [펜트하우스, 복층] */
const at = (L: Layout, pent: V3, loft: V3): V3 => (L.loft ? loft : pent);

// ---------------------------------------------------------------- 복층 구조(다락 · 유리 난간 · 나선 계단)
/** 나선 계단 중심 · 칸 수(그림과 걷는 길이 같은 값을 쓴다) */
const stairAt = (L: Layout) => ({ SX: L.mx + 0.95, SZ: -L.hz + 1.05, N: 16 });
const stepAngle = (i: number, N: number) => Math.PI - (N - 1 - i) * 0.42; // 마지막 칸 = π(다락 쪽)
/** 1층 → 2층으로 걷는 점들: 계단 아래 → 칸마다 → 다락 위 */
export function stairPath(L: Layout): Vector3[] {
  const { SX, SZ, N } = stairAt(L);
  const pts = [new Vector3(SX - 0.8, 0, SZ + 0.35)];
  for (let i = 0; i < N; i++) {
    const a = stepAngle(i, N);
    pts.push(new Vector3(SX + Math.cos(a) * 0.5, ((i + 1) * L.MZ) / N, SZ + Math.sin(a) * 0.5));
  }
  pts.push(new Vector3(L.mx - 0.45, L.MZ, SZ));
  return pts;
}
/** 미끄럼틀 길(그림의 관과 같은 곡선) — 첫 점이 다락 위 입구 */
export function slidePath(L: Layout, n = 40): Vector3[] {
  const z0 = -L.hz + L.mzD;
  const c = new CatmullRomCurve3([
    new Vector3(L.slideX, L.MZ + 0.25, z0 - 0.3),
    new Vector3(L.slideX, L.MZ - 0.2, z0 + 0.5),
    new Vector3(L.slideX + 0.9, L.MZ * 0.55, z0 + 1.4),
    new Vector3(L.slideX + 0.2, L.MZ * 0.25, z0 + 2.3),
    new Vector3(L.slideX - 0.3, 0.3, z0 + 3.0),
    new Vector3(L.slideX - 0.4, 0.22, z0 + 3.5),
  ]);
  const pts = c.getSpacedPoints(n).map((p) => p.clone().setY(Math.max(0, p.y - 0.3)));
  pts[0] = new Vector3(L.slideX, L.MZ, z0 - 0.5);
  pts.push(new Vector3(L.slideX - 0.5, 0, z0 + 4.1));
  return pts;
}

export function Mezzanine({ L, onUpper, onStairs }: { L: Layout; onUpper: (e: ThreeEvent<MouseEvent>) => void; onStairs: (e: ThreeEvent<MouseEvent>) => void }) {
  const top = useTexRepeat(woodFloor(), (L.mx + L.hx) / 1.5, L.mzD / 1.5);
  const w = L.mx + L.hx;
  const cx = (-L.hx + L.mx) / 2;
  const fz = -L.hz + L.mzD; // 다락 앞 끝
  const sx = L.slideX; // 미끄럼틀 들어가는 자리(난간 틈)
  const glass = <meshStandardMaterial color="#dbe9ff" transparent opacity={0.18} roughness={0.05} side={DoubleSide} />;
  const rail = (x0: number, x1: number, z: number) => (
    <group key={`${x0}`}>
      <mesh position={[(x0 + x1) / 2, L.MZ + 0.5, z]}>
        <planeGeometry args={[x1 - x0, 1]} />
        {glass}
      </mesh>
      <mesh position={[(x0 + x1) / 2, L.MZ + 1.02, z]} castShadow>
        <boxGeometry args={[x1 - x0, 0.05, 0.07]} />
        <Metal c="#1f1f24" />
      </mesh>
    </group>
  );
  // 나선 계단: 다락 오른쪽 끝(mx) 바로 옆. 마지막 칸이 다락 쪽(-x)을 향한다
  const { SX, SZ, N } = stairAt(L);
  return (
    <group>
      <mesh position={[cx, L.MZ - 0.1, -L.hz + L.mzD / 2]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.2, L.mzD]} />
        <meshStandardMaterial color="#f3efe8" roughness={0.7} />
      </mesh>
      <mesh position={[cx, L.MZ + 0.003, -L.hz + L.mzD / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={onUpper}>
        <planeGeometry args={[w, L.mzD]} />
        <meshStandardMaterial map={top} roughness={0.5} />
      </mesh>
      {/* 다락 아래 매입 조명 */}
      {Array.from({ length: Math.floor(w / 1.6) }, (_, i) => (
        <mesh key={i} position={[-L.hx + 0.8 + i * 1.6, L.MZ - 0.205, -L.hz + L.mzD / 2]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.08, 20]} />
          <Glow c="#fff4d6" />
        </mesh>
      ))}
      {rail(-L.hx, sx - 0.45, fz)}
      {rail(sx + 0.45, L.mx, fz)}
      {/* 오른쪽 난간(계단 도착 자리는 비움) */}
      <group rotation={[0, Math.PI / 2, 0]} position={[L.mx, 0, 0]}>
        {[
          [-fz, -(SZ - 0.55)],
          [-(SZ + 0.55), L.hz],
        ].map(([a, b]) => (
          <group key={a}>
            <mesh position={[(a + b) / 2, L.MZ + 0.5, 0]}>
              <planeGeometry args={[Math.abs(b - a), 1]} />
              {glass}
            </mesh>
            <mesh position={[(a + b) / 2, L.MZ + 1.02, 0]} castShadow>
              <boxGeometry args={[Math.abs(b - a), 0.05, 0.07]} />
              <Metal c="#1f1f24" />
            </mesh>
          </group>
        ))}
      </group>
      {/* 나선 계단 */}
      <group position={[SX, 0, SZ]} onClick={onStairs} onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
        <mesh position={[0, (L.MZ + 1) / 2, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, L.MZ + 1, 16]} />
          <Metal c="#1f1f24" />
        </mesh>
        {Array.from({ length: N }, (_, i) => {
          const a = stepAngle(i, N);
          const y = ((i + 1) * L.MZ) / N;
          return (
            <group key={i} position={[0, y - 0.03, 0]} rotation={[0, -a, 0]}>
              <RoundedBox args={[0.85, 0.06, 0.34]} radius={0.015} position={[0.48, 0, 0]} castShadow receiveShadow>
                <Wood c="#a07250" r={0.45} />
              </RoundedBox>
              <mesh position={[0.88, 0.45, 0]} castShadow>
                <cylinderGeometry args={[0.012, 0.012, 0.9, 6]} />
                <Metal c="#1f1f24" />
              </mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
}

// ---------------------------------------------------------------- 원룸부터 보이는 소품
function Clock({ L }: { L: Layout }) {
  const hour = useRef<Group>(null);
  const min = useRef<Group>(null);
  useFrame(() => {
    const d = new Date();
    const m = d.getMinutes() + d.getSeconds() / 60;
    if (min.current) min.current.rotation.z = -(m / 60) * Math.PI * 2;
    if (hour.current) hour.current.rotation.z = -(((d.getHours() % 12) + m / 60) / 12) * Math.PI * 2;
  });
  return (
    <group position={[-L.hx + 0.04, 2.25, L.bedZ + 1.05]} rotation={[0, Math.PI / 2, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.24, 0.05, 40]} />
        <Wood c="#2b2b30" />
      </mesh>
      <mesh position={[0, 0, 0.027]}>
        <circleGeometry args={[0.21, 40]} />
        <meshStandardMaterial color="#fbf8f1" roughness={0.4} />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i} position={[Math.sin((i / 12) * Math.PI * 2) * 0.17, Math.cos((i / 12) * Math.PI * 2) * 0.17, 0.03]}>
          <circleGeometry args={[i % 3 ? 0.008 : 0.016, 8]} />
          <meshBasicMaterial color="#333" />
        </mesh>
      ))}
      <group ref={hour} position={[0, 0, 0.035]}>
        <mesh position={[0, 0.05, 0]}>
          <boxGeometry args={[0.018, 0.11, 0.005]} />
          <meshBasicMaterial color="#222" />
        </mesh>
      </group>
      <group ref={min} position={[0, 0, 0.04]}>
        <mesh position={[0, 0.075, 0]}>
          <boxGeometry args={[0.012, 0.16, 0.005]} />
          <meshBasicMaterial color="#e8590c" />
        </mesh>
      </group>
    </group>
  );
}

function Piggy({ L }: { L: Layout }) {
  const pink = <meshStandardMaterial color="#ff9fb4" roughness={0.25} />;
  return (
    <group position={[L.deskX + 0.62, 0.785, -L.hz + 0.6]} rotation={[0, -0.5, 0]} scale={0.9}>
      <mesh position={[0, 0.1, 0]} scale={[1.25, 1, 1]} castShadow>
        <sphereGeometry args={[0.09, 24, 18]} />
        {pink}
      </mesh>
      <mesh position={[0.115, 0.1, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.035, 0.035, 0.03, 16]} />
        {pink}
      </mesh>
      {[-0.012, 0.012].map((z) => (
        <mesh key={z} position={[0.131, 0.1, z]}>
          <sphereGeometry args={[0.007, 8, 8]} />
          <meshBasicMaterial color="#c2255c" />
        </mesh>
      ))}
      {[-0.04, 0.04].map((z) => (
        <mesh key={z} position={[0.06, 0.18, z]} rotation={[0, 0, -0.4]} castShadow>
          <coneGeometry args={[0.022, 0.04, 8]} />
          {pink}
        </mesh>
      ))}
      {[-0.055, 0.055].flatMap((x) =>
        [-0.045, 0.045].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 0.025, z]} castShadow>
            <cylinderGeometry args={[0.016, 0.016, 0.05, 10]} />
            {pink}
          </mesh>
        )),
      )}
      <mesh position={[0, 0.192, 0]}>
        <boxGeometry args={[0.05, 0.004, 0.008]} />
        <meshBasicMaterial color="#5c1a2e" />
      </mesh>
      <mesh position={[0, 0.215, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.022, 0.022, 0.006, 20]} />
        <Gold />
      </mesh>
    </group>
  );
}

function Turntable({ L }: { L: Layout }) {
  const disc = useRef<Group>(null);
  useFrame((_, dt) => {
    if (disc.current) disc.current.rotation.y -= dt * 3.5;
  });
  const recs = ["#e03131", "#1971c2", "#f59f00", "#2b8a3e", "#862e9c", "#212529", "#e8590c"];
  return (
    <group position={[L.hx - 0.42, 0, L.hz - 0.8]} rotation={[0, -Math.PI / 2, 0]}>
      <RoundedBox args={[0.95, 0.55, 0.42]} radius={0.02} position={[0, 0.3, 0]} castShadow receiveShadow>
        <Wood c="#c08552" r={0.5} />
      </RoundedBox>
      {recs.map((c, i) => (
        <mesh key={i} position={[-0.36 + i * 0.045, 0.3, 0.17]} castShadow>
          <boxGeometry args={[0.012, 0.32, 0.3]} />
          <meshStandardMaterial color={c} roughness={0.5} />
        </mesh>
      ))}
      <RoundedBox args={[0.46, 0.07, 0.36]} radius={0.015} position={[0.12, 0.61, 0]} castShadow>
        <meshStandardMaterial color="#e9ecef" roughness={0.4} />
      </RoundedBox>
      <group ref={disc} position={[0.08, 0.655, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.15, 0.15, 0.012, 40]} />
          <meshStandardMaterial color="#111" roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.007, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.002, 24]} />
          <meshStandardMaterial color="#e03131" />
        </mesh>
        <mesh position={[0.1, 0.008, 0]}>
          <boxGeometry args={[0.02, 0.002, 0.01]} />
          <meshBasicMaterial color="#fff" />
        </mesh>
      </group>
      <mesh position={[0.3, 0.68, -0.08]} rotation={[0, 0.5, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.006, 0.006, 0.26, 6]} />
        <Metal c="#c9ced6" />
      </mesh>
      {[-0.42, 0.62].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <RoundedBox args={[0.22, 0.38, 0.22]} radius={0.02} position={[0, 0.76, 0]} castShadow>
            <Wood c="#3d2b1f" />
          </RoundedBox>
          <mesh position={[0, 0.8, 0.112]}>
            <circleGeometry args={[0.07, 24]} />
            <meshStandardMaterial color="#222" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Beanbag({ L }: { L: Layout }) {
  const f = fabric("bean", "#f08c4b");
  const pos: V3 = L.loft ? [1.6, 0, 4.4] : L.pent ? [-0.6, 0, 3.4] : [-1.9, 0, L.hz - 1.3];
  return (
    <group position={pos} rotation={[0, 0.6, 0]}>
      <mesh position={[0, 0.26, 0]} scale={[1, 0.58, 1]} castShadow receiveShadow>
        <sphereGeometry args={[0.5, 32, 24]} />
        <meshStandardMaterial map={f} roughness={0.95} />
      </mesh>
      <mesh position={[-0.12, 0.5, 0]} scale={[0.55, 0.75, 0.9]} castShadow>
        <sphereGeometry args={[0.45, 24, 18]} />
        <meshStandardMaterial map={f} roughness={0.95} />
      </mesh>
    </group>
  );
}

const neonTex = () =>
  tex("neon", 512, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = "bold 58px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowBlur = 22;
    g.shadowColor = "#ff4fa3";
    g.fillStyle = "#ffd1ea";
    g.fillText("BUY LOW", w * 0.27, h / 2);
    g.shadowColor = "#3ee6ff";
    g.fillStyle = "#d6fbff";
    g.fillText("SELL HIGH", w * 0.73, h / 2);
  });
function Neon({ L }: { L: Layout }) {
  return (
    <group position={[L.deskX, 2.3, -L.hz + 0.03]}>
      <RoundedBox args={[1.62, 0.46, 0.03]} radius={0.02} position={[0, 0, -0.005]}>
        <meshStandardMaterial color="#141420" roughness={0.3} />
      </RoundedBox>
      <mesh position={[0, 0, 0.02]}>
        <planeGeometry args={[1.5, 0.375]} />
        <meshBasicMaterial map={neonTex()} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

function Guitar({ L }: { L: Layout }) {
  const body = <meshStandardMaterial color="#c2410c" roughness={0.25} />;
  return (
    <group position={[L.sofaX - 1.45, 0, L.hz - 0.35]} rotation={[0, 0.5, 0]}>
      {/* 스탠드 */}
      {[-0.12, 0.12].map((x) => (
        <mesh key={x} position={[x, 0.15, 0.05]} rotation={[0.3, 0, 0]} castShadow>
          <cylinderGeometry args={[0.01, 0.01, 0.32, 6]} />
          <Metal />
        </mesh>
      ))}
      <group position={[0, 0.02, 0]} rotation={[-0.18, 0, 0]}>
        <mesh position={[0, 0.3, 0]} scale={[1, 1.15, 0.35]} castShadow>
          <sphereGeometry args={[0.2, 24, 16]} />
          {body}
        </mesh>
        <mesh position={[0, 0.58, 0]} scale={[1, 1.05, 0.35]} castShadow>
          <sphereGeometry args={[0.15, 24, 16]} />
          {body}
        </mesh>
        <mesh position={[0, 0.45, 0.075]}>
          <circleGeometry args={[0.055, 24]} />
          <meshBasicMaterial color="#1a0f08" />
        </mesh>
        <mesh position={[0, 0.98, 0.02]} castShadow>
          <boxGeometry args={[0.055, 0.62, 0.03]} />
          <Wood c="#5c3a21" />
        </mesh>
        <mesh position={[0, 1.33, 0.02]} castShadow>
          <boxGeometry args={[0.08, 0.13, 0.03]} />
          <Wood c="#2b1a0e" />
        </mesh>
      </group>
    </group>
  );
}

// ---------------------------------------------------------------- 펜트하우스 소품
function Bar({ L }: { L: Layout }) {
  const bottles = useMemo(() => {
    const r = rnd(21);
    const pal = ["#2b8a3e", "#a61e4d", "#f59f00", "#c92a2a", "#1864ab", "#e9ecef", "#5c3a21"];
    return [0.95, 1.45].flatMap((y) => Array.from({ length: 9 }, (_, i) => ({ x: -0.8 + i * 0.2 + r() * 0.04, y, h: 0.24 + r() * 0.1, c: pal[Math.floor(r() * pal.length)] })));
  }, []);
  return (
    <group position={[-L.hx + 0.25, 0, 0.5]} rotation={[0, Math.PI / 2, 0]}>
      <RoundedBox args={[1.9, 0.9, 0.48]} radius={0.02} position={[0, 0.45, 0]} castShadow receiveShadow>
        <Wood c="#2b1d14" r={0.4} />
      </RoundedBox>
      <mesh position={[0, 0.915, 0.02]} castShadow>
        <boxGeometry args={[1.95, 0.04, 0.52]} />
        <meshStandardMaterial map={marble()} roughness={0.15} />
      </mesh>
      {/* 뒤판(불빛) + 선반 */}
      <mesh position={[0, 1.45, -0.2]}>
        <planeGeometry args={[1.85, 1.05]} />
        <meshStandardMaterial color="#3a2414" emissive="#ffb36b" emissiveIntensity={0.25} />
      </mesh>
      {[0.93, 1.43, 1.95].map((y) => (
        <mesh key={y} position={[0, y, -0.1]} castShadow>
          <boxGeometry args={[1.9, 0.03, 0.22]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.35} roughness={0.05} />
        </mesh>
      ))}
      {bottles.map((b, i) => (
        <group key={i} position={[b.x, b.y + 0.015, -0.1]}>
          <mesh position={[0, b.h / 2, 0]} castShadow>
            <cylinderGeometry args={[0.035, 0.035, b.h, 12]} />
            <meshStandardMaterial color={b.c} transparent opacity={0.85} roughness={0.08} />
          </mesh>
          <mesh position={[0, b.h + 0.04, 0]}>
            <cylinderGeometry args={[0.012, 0.03, 0.08, 10]} />
            <meshStandardMaterial color={b.c} transparent opacity={0.85} roughness={0.08} />
          </mesh>
        </group>
      ))}
      {[-0.5, 0, 0.5].map((x) => (
        <mesh key={x} position={[x, 1.0, 0.18]}>
          <cylinderGeometry args={[0.035, 0.025, 0.09, 12]} />
          <meshStandardMaterial color="#fff" transparent opacity={0.4} roughness={0.05} />
        </mesh>
      ))}
    </group>
  );
}

const arcadeTex = () =>
  tex("arcade", 128, 160, (g, w, h) => {
    g.fillStyle = "#0b0b2a";
    g.fillRect(0, 0, w, h);
    const r = rnd(5);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = "#ffffff";
      g.fillRect(r() * w, r() * h, 1.5, 1.5);
    }
    g.fillStyle = "#3ee6ff";
    for (let row = 0; row < 3; row++) for (let c = 0; c < 6; c++) g.fillRect(14 + c * 18, 18 + row * 16, 10, 8);
    g.fillStyle = "#ffd43b";
    g.fillRect(w / 2 - 8, h - 30, 16, 10);
    g.fillRect(w / 2 - 2, h - 36, 4, 6);
    g.fillStyle = "#ff6b6b";
    g.font = "bold 12px monospace";
    g.fillText("HI 999,999", 30, h - 6);
  });
function Arcade({ L }: { L: Layout }) {
  return (
    <group position={at(L, [0.7, 0, -3.75], [1.3, 0, -L.hz + 0.6])}>
      <RoundedBox args={[0.72, 1.75, 0.7]} radius={0.03} position={[0, 0.875, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#5b3fd6" roughness={0.4} />
      </RoundedBox>
      <mesh position={[0, 1.28, 0.33]} rotation={[-0.2, 0, 0]}>
        <planeGeometry args={[0.56, 0.5]} />
        <meshBasicMaterial map={arcadeTex()} toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.66, 0.36]}>
        <boxGeometry args={[0.66, 0.16, 0.04]} />
        <meshStandardMaterial color="#ff4fa3" emissive="#ff4fa3" emissiveIntensity={1.4} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.95, 0.42]} rotation={[0.5, 0, 0]} castShadow>
        <boxGeometry args={[0.7, 0.05, 0.3]} />
        <meshStandardMaterial color="#1a1a2e" />
      </mesh>
      <mesh position={[-0.15, 1.02, 0.44]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, 0.1, 8]} />
        <Metal />
      </mesh>
      <mesh position={[-0.15, 1.08, 0.44]}>
        <sphereGeometry args={[0.03, 12, 12]} />
        <meshStandardMaterial color="#e03131" />
      </mesh>
      {[0.05, 0.14, 0.23].map((x, i) => (
        <mesh key={x} position={[x, 1.0, 0.45]}>
          <cylinderGeometry args={[0.022, 0.022, 0.02, 14]} />
          <meshStandardMaterial color={["#ffd43b", "#3ee6ff", "#69db7c"][i]} emissive={["#ffd43b", "#3ee6ff", "#69db7c"][i]} emissiveIntensity={0.5} />
        </mesh>
      ))}
    </group>
  );
}

function Telescope({ L }: { L: Layout }) {
  return (
    <group position={at(L, [2.2, 0, -3.45], [3.0, 0, -L.hz + 1.1])} rotation={[0, 0.3, 0]}>
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.18, 0.55, Math.sin(a) * 0.18]} rotation={[Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32]} castShadow>
            <cylinderGeometry args={[0.015, 0.02, 1.15, 8]} />
            <Wood c="#5c3a21" />
          </mesh>
        );
      })}
      <group position={[0, 1.15, 0]} rotation={[0.55, 0, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.06, 1.1, 24]} />
          <meshStandardMaterial color="#f8f9fa" metalness={0.3} roughness={0.3} />
        </mesh>
        {[-0.5, 0.2].map((z) => (
          <mesh key={z} position={[0, 0, z]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.082, 0.082, 0.05, 24]} />
            <meshStandardMaterial color="#c9a227" metalness={1} roughness={0.25} />
          </mesh>
        ))}
        <mesh position={[0, 0.04, 0.6]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.12, 10]} />
          <Metal />
        </mesh>
      </group>
    </group>
  );
}

function Massage({ L }: { L: Layout }) {
  const leather = <meshStandardMaterial color="#1f1b18" roughness={0.45} />;
  return (
    <group position={at(L, [-0.6, 0, -1.4], [0.7, 0, -0.7])} rotation={[0, 0.75, 0]}>
      <RoundedBox args={[0.75, 0.35, 0.8]} radius={0.12} position={[0, 0.42, 0]} castShadow receiveShadow>
        {leather}
      </RoundedBox>
      <RoundedBox args={[0.75, 1.1, 0.3]} radius={0.14} position={[0, 0.95, -0.45]} rotation={[-0.45, 0, 0]} castShadow>
        {leather}
      </RoundedBox>
      <RoundedBox args={[0.5, 0.3, 0.55]} radius={0.12} position={[0, 0.3, 0.62]} rotation={[0.9, 0, 0]} castShadow>
        {leather}
      </RoundedBox>
      {[-0.43, 0.43].map((x) => (
        <group key={x}>
          <RoundedBox args={[0.16, 0.45, 0.85]} radius={0.07} position={[x, 0.58, -0.05]} castShadow>
            {leather}
          </RoundedBox>
          <mesh position={[x * 1.02, 0.62, 0.2]}>
            <boxGeometry args={[0.165, 0.05, 0.4]} />
            <Gold />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.2, 0]} castShadow>
        <boxGeometry args={[0.6, 0.2, 0.6]} />
        <Metal c="#c9ced6" />
      </mesh>
    </group>
  );
}

function Treadmill({ L }: { L: Layout }) {
  return (
    <group position={at(L, [1.3, 0, -1.7], [2.1, 0, -2.3])} rotation={[0, Math.PI, 0]}>
      <RoundedBox args={[0.82, 0.16, 1.8]} radius={0.04} position={[0, 0.1, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#343a40" roughness={0.5} />
      </RoundedBox>
      <mesh position={[0, 0.185, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.56, 1.5]} />
        <meshStandardMaterial color="#111" roughness={0.9} />
      </mesh>
      {[-0.38, 0.38].map((x) => (
        <mesh key={x} position={[x, 0.7, 0.78]} rotation={[-0.15, 0, 0]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, 1.15, 10]} />
          <Metal c="#adb5bd" />
        </mesh>
      ))}
      <RoundedBox args={[0.85, 0.28, 0.12]} radius={0.04} position={[0, 1.28, 0.9]} rotation={[-0.6, 0, 0]} castShadow>
        <meshStandardMaterial color="#212529" />
      </RoundedBox>
      <mesh position={[0, 1.31, 0.86]} rotation={[-0.6 - Math.PI, Math.PI, 0]}>
        <planeGeometry args={[0.4, 0.14]} />
        <meshBasicMaterial color="#69db7c" toneMapped={false} />
      </mesh>
    </group>
  );
}

function FireTable({ L }: { L: Layout }) {
  const flames = useRef<Group>(null);
  const light = useRef<PointLight>(null);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    flames.current?.children.forEach((c, i) => {
      c.scale.y = 0.75 + Math.sin(t * 9 + i * 1.7) * 0.18 + Math.sin(t * 13 + i) * 0.08;
    });
    if (light.current) light.current.intensity = 2.2 + Math.sin(t * 11) * 0.4;
  });
  return (
    <group position={at(L, [0.2, 0, 2.2], [1.0, 0, 2.0])}>
      <RoundedBox args={[1.3, 0.38, 0.62]} radius={0.03} position={[0, 0.19, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#8a8580" roughness={0.85} />
      </RoundedBox>
      <mesh position={[0, 0.385, 0]}>
        <boxGeometry args={[0.8, 0.01, 0.16]} />
        <meshStandardMaterial color="#111" />
      </mesh>
      <group ref={flames} position={[0, 0.39, 0]}>
        {Array.from({ length: 7 }, (_, i) => (
          <mesh key={i} position={[-0.33 + i * 0.11, 0.1, 0]} scale={[1, 1, 1]}>
            <coneGeometry args={[0.05, 0.24, 10]} />
            <meshBasicMaterial color={i % 2 ? "#ffa94d" : "#ff6b1a"} transparent opacity={0.85} toneMapped={false} />
          </mesh>
        ))}
      </group>
      {[-0.12, 0.12].map((z) => (
        <mesh key={z} position={[0, 0.55, z]}>
          <planeGeometry args={[0.9, 0.32]} />
          <meshStandardMaterial color="#fff" transparent opacity={0.12} roughness={0.05} side={DoubleSide} />
        </mesh>
      ))}
      <pointLight ref={light} position={[0, 0.7, 0]} color="#ff8a3d" intensity={2.2} distance={3.5} />
    </group>
  );
}

/** 방을 돌아다니는 것(시바견·로봇청소기): 정해진 구역 안에서 다음 자리로 천천히 */
function Wander({ area, speed, rest, children, onTap, y = 0, seed }: { area: [number, number, number, number]; speed: number; rest: number; children: ReactNode; onTap?: () => void; y?: number; seed: number }) {
  const g = useRef<Group>(null);
  const r = useMemo(() => rnd(seed), [seed]);
  const goal = useRef(new Vector3((area[0] + area[1]) / 2, y, (area[2] + area[3]) / 2));
  const wait = useRef(0);
  useFrame((_, dt) => {
    if (!g.current) return;
    const p = g.current.position;
    const d = goal.current.clone().sub(p);
    d.y = 0;
    const dist = d.length();
    if (dist < 0.05) {
      wait.current -= dt;
      if (wait.current <= 0) {
        goal.current.set(area[0] + r() * (area[1] - area[0]), y, area[2] + r() * (area[3] - area[2]));
        wait.current = rest * (0.5 + r());
      }
      return;
    }
    const step = Math.min(dist, dt * speed);
    p.addScaledVector(d.normalize(), step);
    let diff = Math.atan2(d.x, d.z) - g.current.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    g.current.rotation.y += diff * Math.min(1, dt * 6);
  });
  const tap = (e: ThreeEvent<MouseEvent>) => {
    if (!onTap || e.delta > 6) return;
    e.stopPropagation();
    onTap();
  };
  return (
    <group ref={g} position={[(area[0] + area[1]) / 2, y, (area[2] + area[3]) / 2]} onClick={tap}>
      {children}
    </group>
  );
}

function Shiba() {
  const tail = useRef<Group>(null);
  useFrame((s) => {
    if (tail.current) tail.current.rotation.z = Math.sin(s.clock.elapsedTime * 10) * 0.35;
  });
  const fur = <meshStandardMaterial color="#d9822b" roughness={0.9} />;
  const white = <meshStandardMaterial color="#fff4e6" roughness={0.9} />;
  return (
    <group scale={0.9}>
      <mesh position={[0, 0.26, 0]} scale={[0.7, 0.7, 1.2]} castShadow>
        <sphereGeometry args={[0.17, 20, 16]} />
        {fur}
      </mesh>
      <mesh position={[0, 0.22, 0.08]} scale={[0.55, 0.55, 0.9]}>
        <sphereGeometry args={[0.17, 16, 12]} />
        {white}
      </mesh>
      <group position={[0, 0.42, 0.2]}>
        <mesh castShadow>
          <sphereGeometry args={[0.11, 20, 16]} />
          {fur}
        </mesh>
        <mesh position={[0, -0.03, 0.08]} scale={[0.8, 0.65, 1]}>
          <sphereGeometry args={[0.06, 14, 12]} />
          {white}
        </mesh>
        <mesh position={[0, -0.01, 0.14]}>
          <sphereGeometry args={[0.016, 8, 8]} />
          <meshBasicMaterial color="#111" />
        </mesh>
        {[-0.045, 0.045].map((x) => (
          <group key={x}>
            <mesh position={[x, 0.03, 0.095]}>
              <sphereGeometry args={[0.012, 8, 8]} />
              <meshBasicMaterial color="#111" />
            </mesh>
            <mesh position={[x * 1.3, 0.11, 0]} rotation={[0, 0, x > 0 ? -0.25 : 0.25]} castShadow>
              <coneGeometry args={[0.035, 0.08, 4]} />
              {fur}
            </mesh>
          </group>
        ))}
      </group>
      {[-0.06, 0.06].flatMap((x) =>
        [-0.12, 0.12].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 0.08, z]} castShadow>
            <cylinderGeometry args={[0.025, 0.022, 0.16, 8]} />
            {z > 0 ? white : fur}
          </mesh>
        )),
      )}
      <group ref={tail} position={[0, 0.36, -0.2]}>
        <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
          <torusGeometry args={[0.05, 0.025, 8, 16, Math.PI * 1.5]} />
          {fur}
        </mesh>
      </group>
    </group>
  );
}

function Robot() {
  const led = useRef<Mesh>(null);
  useFrame((s) => {
    if (led.current) (led.current.material as { opacity: number }).opacity = 0.5 + Math.sin(s.clock.elapsedTime * 4) * 0.5;
  });
  return (
    <group>
      <mesh position={[0, 0.045, 0]} castShadow>
        <cylinderGeometry args={[0.17, 0.17, 0.08, 32]} />
        <meshStandardMaterial color="#e9ecef" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.087, 0]}>
        <cylinderGeometry args={[0.12, 0.12, 0.005, 32]} />
        <meshStandardMaterial color="#343a40" roughness={0.3} />
      </mesh>
      <mesh ref={led} position={[0, 0.092, 0.08]}>
        <sphereGeometry args={[0.015, 10, 10]} />
        <meshBasicMaterial color="#3ee6ff" transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

const tickerTex = () => {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#050507";
  g.fillRect(0, 0, c.width, c.height);
  g.font = "bold 40px monospace";
  g.textBaseline = "middle";
  const items: [string, boolean][] = [
    ["KOSPI ▲1.24%", true],
    ["NASDAQ ▲0.87%", true],
    ["BTC ▼2.10%", false],
    ["개미지수 ▲999%", true],
    ["반도체 ▲3.4%", true],
    ["2차전지 ▼1.8%", false],
    ["금 ▲0.6%", true],
    ["원/달러 ▼0.3%", false],
  ];
  let x = 20;
  for (const [t, up] of items) {
    g.fillStyle = up ? "#ff5c5c" : "#4dabf7";
    g.fillText(t, x, 34);
    x += g.measureText(t).width + 70;
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = RepeatWrapping;
  return t;
};
function Ticker({ L }: { L: Layout }) {
  const t = useMemo(tickerTex, []);
  const x0 = L.deskX + 1.15;
  const w = L.hx - x0;
  t.repeat.set(w / 7, 1);
  useFrame((_, dt) => {
    t.offset.x += dt * 0.04;
  });
  const y = L.loft ? L.MZ + 0.4 : L.H - 0.32;
  return (
    <group position={[x0 + w / 2, y, -L.hz + 0.08]}>
      <mesh castShadow>
        <boxGeometry args={[w, 0.3, 0.06]} />
        <Metal c="#111" />
      </mesh>
      <mesh position={[0, 0, 0.032]}>
        <planeGeometry args={[w - 0.06, 0.22]} />
        <meshBasicMaterial map={t} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Bull({ L }: { L: Layout }) {
  return (
    <group position={at(L, [-2.2, 0, 3.5], [-4.6, 0, 4.5])} rotation={[0, -0.7, 0]}>
      <RoundedBox args={[1.2, 0.3, 0.6]} radius={0.03} position={[0, 0.15, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={marble()} roughness={0.2} />
      </RoundedBox>
      <group position={[0, 0.3, 0]}>
        <mesh position={[0, 0.42, 0]} scale={[1.5, 0.85, 0.8]} castShadow>
          <sphereGeometry args={[0.28, 24, 18]} />
          <Gold />
        </mesh>
        <mesh position={[0.36, 0.5, 0]} scale={[0.9, 1, 0.9]} castShadow>
          <sphereGeometry args={[0.22, 20, 16]} />
          <Gold />
        </mesh>
        <group position={[0.58, 0.42, 0]} rotation={[0, 0, -0.5]}>
          <mesh castShadow scale={[1.2, 0.9, 0.8]}>
            <sphereGeometry args={[0.12, 16, 12]} />
            <Gold />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[0.02, 0.1, s * 0.1]} rotation={[s * -0.9, 0, 0.4]} castShadow>
              <coneGeometry args={[0.025, 0.2, 8]} />
              <Gold />
            </mesh>
          ))}
        </group>
        {[-0.28, 0.3].flatMap((x) =>
          [-0.12, 0.12].map((z) => (
            <mesh key={`${x}${z}`} position={[x, 0.15, z]} rotation={[0, 0, x > 0 ? 0.25 : -0.15]} castShadow>
              <cylinderGeometry args={[0.045, 0.035, 0.32, 10]} />
              <Gold />
            </mesh>
          )),
        )}
        <mesh position={[-0.45, 0.55, 0]} rotation={[0, 0, 0.9]} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.32, 6]} />
          <Gold />
        </mesh>
      </group>
    </group>
  );
}

// ---------------------------------------------------------------- 복층 2층
function Library({ L }: { L: Layout }) {
  const books = useMemo(() => {
    const r = rnd(33);
    const pal = ["#7b2d26", "#2f4858", "#b5563a", "#d9b26f", "#33658a", "#55443d", "#86bbd8", "#3a5a40", "#f6ae2d", "#e9e2d6"];
    const out: { p: V3; s: V3; c: string }[] = [];
    for (const y of [0.05, 0.5, 0.95, 1.4, 1.85]) {
      let x = -1.1;
      while (x < 1.08) {
        const w = 0.03 + r() * 0.035;
        if (r() < 0.06) {
          x += 0.12;
          continue;
        }
        const h = 0.26 + r() * 0.12;
        out.push({ p: [x + w / 2, y + 0.04 + h / 2, 0.02] as V3, s: [w, h, 0.22] as V3, c: pal[Math.floor(r() * pal.length)] });
        x += w + 0.004;
      }
    }
    return out;
  }, []);
  return (
    <group position={[-L.hx + 1.9, L.MZ, -L.hz + 0.22]}>
      <mesh position={[0, 1.15, -0.15]} castShadow receiveShadow>
        <boxGeometry args={[2.35, 2.3, 0.04]} />
        <Wood c="#4a3020" />
      </mesh>
      {[0, 0.45, 0.9, 1.35, 1.8, 2.28].map((y) => (
        <mesh key={y} position={[0, y + 0.02, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.35, 0.04, 0.32]} />
          <Wood c="#6b4a33" />
        </mesh>
      ))}
      {[-1.16, -0.39, 0.39, 1.16].map((x) => (
        <mesh key={x} position={[x, 1.15, 0]} castShadow>
          <boxGeometry args={[0.04, 2.3, 0.32]} />
          <Wood c="#6b4a33" />
        </mesh>
      ))}
      <Inst items={books}>
        <boxGeometry />
        <meshStandardMaterial roughness={0.7} />
      </Inst>
      {/* 사다리 */}
      <group position={[0.75, 0, 0.42]} rotation={[-0.22, 0, 0]}>
        {[-0.18, 0.18].map((x) => (
          <mesh key={x} position={[x, 1.1, 0]} castShadow>
            <boxGeometry args={[0.03, 2.25, 0.03]} />
            <Wood c="#a07250" />
          </mesh>
        ))}
        {Array.from({ length: 7 }, (_, i) => (
          <mesh key={i} position={[0, 0.2 + i * 0.3, 0]} castShadow>
            <boxGeometry args={[0.36, 0.025, 0.03]} />
            <Wood c="#a07250" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Hammock({ L }: { L: Layout }) {
  const net = fabric("hammock", "#e9d8a6");
  const z0 = -L.hz + 0.85;
  const z1 = -L.hz + L.mzD - 0.25;
  const curve = useMemo(() => new CatmullRomCurve3([new Vector3(0, 1.45 / 0.3, 0), new Vector3(0, 0.75 / 0.3, (z1 - z0) * 0.3), new Vector3(0, 0.68 / 0.3, (z1 - z0) * 0.55), new Vector3(0, 0.8 / 0.3, (z1 - z0) * 0.8), new Vector3(0, 1.45 / 0.3, z1 - z0)]), [z0, z1]);
  const geo = useMemo(() => new TubeGeometry(curve, 32, 0.3, 12, false), [curve]);
  return (
    <group position={[-L.hx + 0.55, L.MZ, z0]}>
      {[0, z1 - z0].map((z) => (
        <mesh key={z} position={[0, 0.8, z]} castShadow>
          <cylinderGeometry args={[0.05, 0.06, 1.6, 12]} />
          <Wood c="#5c3a21" />
        </mesh>
      ))}
      <mesh geometry={geo} scale={[1, 0.3, 1]} castShadow>
        <meshStandardMaterial map={net} roughness={0.95} side={DoubleSide} transparent opacity={0.95} />
      </mesh>
    </group>
  );
}

const quoteTex = (seed: number) =>
  tex(`quote-${seed}`, 160, 100, (g, w, h) => {
    g.fillStyle = "#0b0f19";
    g.fillRect(0, 0, w, h);
    const r = rnd(seed * 7 + 1);
    let y = h * 0.6;
    g.lineWidth = 2;
    g.strokeStyle = r() > 0.4 ? "#ff5c5c" : "#4dabf7";
    g.beginPath();
    for (let x = 0; x <= w; x += 6) {
      y += (r() - 0.48) * 10;
      y = Math.max(10, Math.min(h - 10, y));
      x ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
    for (let i = 0; i < 14; i++) {
      g.fillStyle = r() > 0.5 ? "#ff5c5c" : "#4dabf7";
      const bh = 4 + r() * 18;
      g.fillRect(6 + i * 11, h - bh - 4, 6, bh);
    }
  });
function Trading({ L }: { L: Layout }) {
  return (
    <group position={[L.mx - 1.6, L.MZ, -L.hz + 0.5]}>
      <RoundedBox args={[2.2, 0.05, 0.8]} radius={0.015} position={[0, 0.76, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#1f1f24" roughness={0.3} />
      </RoundedBox>
      {[-1.0, 1.0].map((x) => (
        <mesh key={x} position={[x, 0.38, 0]} castShadow>
          <boxGeometry args={[0.05, 0.76, 0.7]} />
          <Metal />
        </mesh>
      ))}
      {[0, 1].flatMap((row) =>
        [-1, 0, 1].map((c) => (
          <group key={`${row}${c}`} position={[c * 0.62, 1.1 + row * 0.38, -0.2 - Math.abs(c) * 0.06]} rotation={[0, -c * 0.22, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.6, 0.36, 0.03]} />
              <meshStandardMaterial color="#111" />
            </mesh>
            <mesh position={[0, 0, 0.017]}>
              <planeGeometry args={[0.56, 0.32]} />
              <meshBasicMaterial map={quoteTex(row * 3 + c + 2)} toneMapped={false} />
            </mesh>
          </group>
        )),
      )}
      <mesh position={[0, 0.95, -0.24]} castShadow>
        <boxGeometry args={[0.05, 0.4, 0.05]} />
        <Metal />
      </mesh>
      {/* 게이밍 의자 */}
      <group position={[0, 0, 0.7]} rotation={[0, Math.PI, 0]}>
        <RoundedBox args={[0.55, 0.12, 0.55]} radius={0.04} position={[0, 0.48, 0]} castShadow>
          <meshStandardMaterial color="#c92a2a" roughness={0.5} />
        </RoundedBox>
        <RoundedBox args={[0.55, 0.85, 0.1]} radius={0.05} position={[0, 0.95, 0.26]} rotation={[0.12, 0, 0]} castShadow>
          <meshStandardMaterial color="#c92a2a" roughness={0.5} />
        </RoundedBox>
        <mesh position={[0, 0.22, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 0.44, 10]} />
          <Metal />
        </mesh>
      </group>
    </group>
  );
}

const earthTex = () =>
  tex("earth", 256, 128, (g, w, h) => {
    g.fillStyle = "#1c7ed6";
    g.fillRect(0, 0, w, h);
    const r = rnd(11);
    g.fillStyle = "#69db7c";
    for (let i = 0; i < 26; i++) {
      g.beginPath();
      g.ellipse(r() * w, 20 + r() * (h - 40), 8 + r() * 22, 5 + r() * 14, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  });
function Globe({ L }: { L: Layout }) {
  const s = useRef<Mesh>(null);
  useFrame((_, dt) => {
    if (s.current) s.current.rotation.y += dt * 0.4;
  });
  return (
    <group position={[L.mx - 0.75, L.MZ, -L.hz + L.mzD - 0.55]}>
      <mesh position={[0, 0.05, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.24, 0.1, 24]} />
        <Wood c="#3d2b1f" />
      </mesh>
      <mesh position={[0, 0.4, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.03, 0.6, 10]} />
        <Gold />
      </mesh>
      <group position={[0, 1.0, 0]} rotation={[0, 0, 0.41]}>
        <mesh ref={s} castShadow>
          <sphereGeometry args={[0.34, 32, 24]} />
          <meshStandardMaterial map={earthTex()} roughness={0.5} />
        </mesh>
        <mesh>
          <torusGeometry args={[0.38, 0.012, 8, 48, Math.PI * 1.4]} />
          <Gold />
        </mesh>
      </group>
    </group>
  );
}

function Throne({ L }: { L: Layout }) {
  const velvet = <meshStandardMaterial color="#9c1c3c" roughness={0.85} />;
  return (
    <group position={[-L.hx + 3.0, L.MZ, -L.hz + L.mzD - 0.75]} rotation={[0, 0.35, 0]}>
      <mesh position={[0, 0.03, 0.4]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[0.9, 1.6]} />
        <meshStandardMaterial color="#a61e4d" roughness={0.9} />
      </mesh>
      <RoundedBox args={[0.9, 0.12, 0.75]} radius={0.03} position={[0, 0.48, 0]} castShadow>
        <Gold />
      </RoundedBox>
      <RoundedBox args={[0.78, 0.1, 0.65]} radius={0.04} position={[0, 0.58, 0.02]} castShadow>
        {velvet}
      </RoundedBox>
      <RoundedBox args={[0.9, 1.55, 0.12]} radius={0.04} position={[0, 1.2, -0.34]} castShadow>
        <Gold />
      </RoundedBox>
      <RoundedBox args={[0.7, 1.2, 0.04]} radius={0.04} position={[0, 1.15, -0.27]}>
        {velvet}
      </RoundedBox>
      {[-0.32, 0, 0.32].map((x, i) => (
        <mesh key={x} position={[x, 2.05 + (i === 1 ? 0.1 : 0), -0.34]} castShadow>
          <coneGeometry args={[0.07, 0.22, 4]} />
          <Gold />
        </mesh>
      ))}
      <mesh position={[0, 1.95, -0.27]}>
        <sphereGeometry args={[0.05, 16, 12]} />
        <meshStandardMaterial color="#e03131" metalness={0.3} roughness={0.1} emissive="#e03131" emissiveIntensity={0.4} />
      </mesh>
      {[-0.46, 0.46].map((x) => (
        <group key={x}>
          <RoundedBox args={[0.1, 0.35, 0.7]} radius={0.03} position={[x, 0.72, 0]} castShadow>
            <Gold />
          </RoundedBox>
          {[-0.3, 0.3].map((z) => (
            <mesh key={z} position={[x * 0.9, 0.22, z]} castShadow>
              <cylinderGeometry args={[0.05, 0.07, 0.44, 10]} />
              <Gold />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- 복층 1층(천장 6m)
function Chandelier({ L }: { L: Layout }) {
  const crystals = useMemo(() => {
    const out: { p: V3; s: V3; c: string }[] = [];
    [0.95, 0.65, 0.35].forEach((rad, ring) => {
      const n = Math.round(rad * 26);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const k = 0.045 - ring * 0.006;
        out.push({ p: [Math.cos(a) * rad, -ring * 0.32 - (i % 2) * 0.08, Math.sin(a) * rad], s: [k, k * 1.6, k], c: "#ffffff" });
      }
    });
    return out;
  }, []);
  const top = L.H;
  return (
    <group position={[0.6, top - 1.6, 0.4]}>
      <mesh position={[0, 0.8, 0]}>
        <cylinderGeometry args={[0.008, 0.008, 1.6, 6]} />
        <Gold />
      </mesh>
      {[0.95, 0.65, 0.35].map((rad, ring) => (
        <mesh key={rad} position={[0, -ring * 0.32 + 0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[rad, 0.018, 8, 64]} />
          <Gold />
        </mesh>
      ))}
      <Inst items={crystals} shadow={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial roughness={0.05} metalness={0.2} emissive="#fff4d6" emissiveIntensity={0.7} />
      </Inst>
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.95, 0.12, Math.sin(a) * 0.95]}>
            <sphereGeometry args={[0.05, 12, 12]} />
            <Glow c="#fff1c1" />
          </mesh>
        );
      })}
      <pointLight position={[0, -0.4, 0]} color="#ffe6b0" intensity={6} distance={9} />
    </group>
  );
}

function BigTree({ L }: { L: Layout }) {
  const leaves = useMemo(() => {
    const r = rnd(77);
    return Array.from({ length: 26 }, () => ({ p: [(r() - 0.5) * 2.2, 3.4 + r() * 1.7, (r() - 0.5) * 2.2] as V3, s: 0.38 + r() * 0.35, c: ["#2f9e44", "#37b24d", "#2b8a3e", "#40c057"][Math.floor(r() * 4)] }));
  }, []);
  return (
    <group position={[L.hx - 0.95, 0, -L.hz + 2.2]}>
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.5, 0.42, 0.7, 32]} />
        <meshStandardMaterial color="#e9ecef" roughness={0.5} />
      </mesh>
      <mesh position={[0, 2.0, 0]} rotation={[0, 0, 0.06]} castShadow>
        <cylinderGeometry args={[0.1, 0.16, 3.0, 12]} />
        <Wood c="#6b4a33" r={0.9} />
      </mesh>
      {[-0.7, 0.8].map((a) => (
        <mesh key={a} position={[a * 0.35, 3.2, 0]} rotation={[0, 0, -a]} castShadow>
          <cylinderGeometry args={[0.04, 0.07, 1.1, 8]} />
          <Wood c="#6b4a33" r={0.9} />
        </mesh>
      ))}
      {leaves.map((l, i) => (
        <mesh key={i} position={l.p} castShadow>
          <icosahedronGeometry args={[l.s, 1]} />
          <meshStandardMaterial color={l.c} roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

function Jacuzzi(_: { L: Layout }) {
  const water = useRef<Mesh>(null);
  const steam = useRef<Group>(null);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    if (water.current) water.current.position.y = 0.52 + Math.sin(t * 2) * 0.008;
    // 김이 모락모락: 올라가며 커지고 옅어진다
    steam.current?.children.forEach((c, i) => {
      const u = (t * 0.22 + i / 5) % 1;
      c.position.y = 0.6 + u * 1.1;
      c.scale.setScalar(0.5 + u * 1.2);
      ((c as Mesh).material as MeshStandardMaterial).opacity = 0.22 * (1 - u);
    });
  });
  return (
    <group position={[3.0, 0, 0.6]}>
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.05, 1.05, 0.6, 48, 1, true]} />
        <meshStandardMaterial map={marble()} roughness={0.15} side={DoubleSide} />
      </mesh>
      <mesh position={[0, 0.6, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.92, 1.12, 48]} />
        <meshStandardMaterial map={marble()} roughness={0.15} />
      </mesh>
      <mesh ref={water} position={[0, 0.52, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.94, 48]} />
        <meshStandardMaterial color="#4dd4e8" transparent opacity={0.75} roughness={0.05} emissive="#15aabf" emissiveIntensity={0.35} />
      </mesh>
      {Array.from({ length: 10 }, (_, i) => (
        <mesh key={i} position={[Math.cos(i * 2.1) * (0.2 + (i % 4) * 0.17), 0.535, Math.sin(i * 2.1) * (0.2 + (i % 4) * 0.17)]}>
          <sphereGeometry args={[0.03, 8, 8]} />
          <meshStandardMaterial color="#fff" transparent opacity={0.8} />
        </mesh>
      ))}
      <group ref={steam}>
        {Array.from({ length: 5 }, (_, i) => (
          <mesh key={i} position={[Math.cos(i * 2.4) * 0.45, 0.6, Math.sin(i * 2.4) * 0.45]}>
            <sphereGeometry args={[0.16, 10, 8]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.2} depthWrite={false} />
          </mesh>
        ))}
      </group>
      {/* 고무 오리 */}
      <group position={[0.35, 0.56, 0.2]}>
        <mesh scale={[1.2, 0.9, 1]}>
          <sphereGeometry args={[0.07, 14, 12]} />
          <meshStandardMaterial color="#ffd43b" />
        </mesh>
        <mesh position={[0.06, 0.07, 0]}>
          <sphereGeometry args={[0.045, 12, 10]} />
          <meshStandardMaterial color="#ffd43b" />
        </mesh>
        <mesh position={[0.11, 0.065, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.02, 0.04, 8]} />
          <meshStandardMaterial color="#f76707" />
        </mesh>
      </group>
    </group>
  );
}

function Drone({ L }: { L: Layout }) {
  const g = useRef<Group>(null);
  const props = useRef<Group>(null);
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime * 0.35;
    if (g.current) {
      g.current.position.set(0.8 + Math.cos(t) * 2.6, L.MZ + 0.3 + Math.sin(t * 2.3) * 0.35, 0.8 + Math.sin(t) * 2.0);
      g.current.rotation.y = -t;
    }
    props.current?.children.forEach((c) => (c.rotation.y += dt * 40));
  });
  return (
    <group ref={g}>
      <RoundedBox args={[0.22, 0.07, 0.22]} radius={0.02} castShadow>
        <meshStandardMaterial color="#f8f9fa" roughness={0.3} />
      </RoundedBox>
      <mesh position={[0, -0.03, 0.1]}>
        <sphereGeometry args={[0.03, 12, 10]} />
        <meshStandardMaterial color="#111" roughness={0.1} />
      </mesh>
      <group ref={props}>
        {[
          [0.18, 0.18],
          [-0.18, 0.18],
          [0.18, -0.18],
          [-0.18, -0.18],
        ].map(([x, z]) => (
          <group key={`${x}${z}`} position={[x, 0.05, z]}>
            <mesh>
              <boxGeometry args={[0.16, 0.004, 0.02]} />
              <meshStandardMaterial color="#adb5bd" transparent opacity={0.6} />
            </mesh>
          </group>
        ))}
      </group>
      {[
        [0.18, 0.18],
        [-0.18, 0.18],
        [0.18, -0.18],
        [-0.18, -0.18],
      ].map(([x, z]) => (
        <mesh key={`a${x}${z}`} position={[x / 2, 0, z / 2]} rotation={[0, Math.atan2(x, z), 0]}>
          <boxGeometry args={[0.02, 0.02, 0.25]} />
          <meshStandardMaterial color="#495057" />
        </mesh>
      ))}
      <mesh position={[0, -0.05, -0.1]}>
        <sphereGeometry args={[0.012, 8, 8]} />
        <Glow c="#ff4d4d" />
      </mesh>
    </group>
  );
}

function SuperCar({ L }: { L: Layout }) {
  const paint = <meshStandardMaterial color="#e03131" metalness={0.6} roughness={0.25} />;
  const glass = <meshStandardMaterial color="#111" roughness={0.05} metalness={0.5} />;
  return (
    <group position={[-1.6, 0, L.hz - 1.5]} rotation={[0, 0.25, 0]}>
      {/* 전시 받침(천천히 도는 무대 대신 은은한 원판) */}
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <cylinderGeometry args={[2.3, 2.3, 0.04, 64]} />
        <meshStandardMaterial color="#2b2b30" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.2, 2.28, 64]} />
        <Glow c="#74c0fc" />
      </mesh>
      <group position={[0, 0.04, 0]}>
        <RoundedBox args={[3.6, 0.45, 1.7]} radius={0.18} position={[0, 0.45, 0]} castShadow>
          {paint}
        </RoundedBox>
        <RoundedBox args={[1.6, 0.42, 1.4]} radius={0.2} position={[-0.25, 0.82, 0]} castShadow>
          {glass}
        </RoundedBox>
        <RoundedBox args={[0.9, 0.18, 1.5]} radius={0.08} position={[1.2, 0.72, 0]} rotation={[0, 0, -0.18]} castShadow>
          {paint}
        </RoundedBox>
        <mesh position={[-1.75, 0.82, 0]} castShadow>
          <boxGeometry args={[0.12, 0.05, 1.5]} />
          {paint}
        </mesh>
        {[-0.6, 0.6].map((z) => (
          <mesh key={z} position={[-1.65, 0.68, z]}>
            <boxGeometry args={[0.04, 0.22, 0.04]} />
            <Metal />
          </mesh>
        ))}
        {[-1.1, 1.15].flatMap((x) =>
          [-0.82, 0.82].map((z) => (
            <group key={`${x}${z}`} position={[x, 0.36, z]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.34, 0.34, 0.26, 32]} />
                <meshStandardMaterial color="#111" roughness={0.8} />
              </mesh>
              <mesh position={[0, z > 0 ? 0.135 : -0.135, 0]}>
                <cylinderGeometry args={[0.22, 0.22, 0.01, 24]} />
                <Metal c="#c9ced6" r={0.2} />
              </mesh>
            </group>
          )),
        )}
        {[-0.55, 0.55].map((z) => (
          <mesh key={z} position={[1.81, 0.5, z]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[0.35, 0.08]} />
            <Glow c="#fff9db" />
          </mesh>
        ))}
        {[-0.55, 0.55].map((z) => (
          <mesh key={z} position={[-1.81, 0.55, z]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[0.4, 0.06]} />
            <Glow c="#ff2b2b" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Slide({ L }: { L: Layout }) {
  const geo = useMemo(() => {
    const z0 = -L.hz + L.mzD;
    const c = new CatmullRomCurve3([
      new Vector3(L.slideX, L.MZ + 0.25, z0 - 0.3),
      new Vector3(L.slideX, L.MZ - 0.2, z0 + 0.5),
      new Vector3(L.slideX + 0.9, L.MZ * 0.55, z0 + 1.4),
      new Vector3(L.slideX + 0.2, L.MZ * 0.25, z0 + 2.3),
      new Vector3(L.slideX - 0.3, 0.3, z0 + 3.0),
      new Vector3(L.slideX - 0.4, 0.22, z0 + 3.5),
    ]);
    return new TubeGeometry(c, 80, 0.32, 16, false);
  }, [L.slideX, L.MZ, L.hz, L.mzD]);
  return (
    <mesh geometry={geo} castShadow>
      <meshStandardMaterial color="#fcc419" transparent opacity={0.55} roughness={0.15} side={DoubleSide} />
    </mesh>
  );
}

function Rocket(_: { L: Layout }) {
  const flame = useRef<Mesh>(null);
  useFrame((s) => {
    if (flame.current) flame.current.scale.y = 0.8 + Math.sin(s.clock.elapsedTime * 20) * 0.2;
  });
  const white = <meshStandardMaterial color="#f8f9fa" metalness={0.3} roughness={0.3} />;
  return (
    <group position={[-0.6, 0, 1.6]}>
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.6, 0.7, 0.2, 6]} />
        <Metal c="#495057" />
      </mesh>
      <group position={[0, 0.55, 0]}>
        <mesh position={[0, 1.2, 0]} castShadow>
          <cylinderGeometry args={[0.28, 0.3, 2.2, 32]} />
          {white}
        </mesh>
        <mesh position={[0, 2.65, 0]} castShadow>
          <coneGeometry args={[0.28, 0.7, 32]} />
          <meshStandardMaterial color="#e03131" metalness={0.3} roughness={0.3} />
        </mesh>
        <mesh position={[0, 1.7, 0.27]}>
          <circleGeometry args={[0.1, 24]} />
          <meshStandardMaterial color="#74c0fc" roughness={0.05} emissive="#1c7ed6" emissiveIntensity={0.3} />
        </mesh>
        {[0, 1, 2].map((i) => {
          const a = (i / 3) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.33, 0.25, Math.sin(a) * 0.33]} rotation={[0, -a, 0]} castShadow>
              <boxGeometry args={[0.3, 0.6, 0.04]} />
              <meshStandardMaterial color="#e03131" />
            </mesh>
          );
        })}
        <mesh position={[0, 0.98, 0.3]}>
          <planeGeometry args={[0.36, 0.8]} />
          <meshBasicMaterial map={moonTex()} transparent />
        </mesh>
        <mesh ref={flame} position={[0, -0.25, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.18, 0.5, 16]} />
          <meshBasicMaterial color="#ffa94d" transparent opacity={0.85} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}
const moonTex = () =>
  tex("tothemoon", 64, 160, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.save();
    g.translate(w / 2, h / 2);
    g.rotate(-Math.PI / 2);
    g.fillStyle = "#1c7ed6";
    g.font = "bold 22px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("TO THE MOON", 0, 0);
    g.restore();
  });

function TallTank({ L }: { L: Layout }) {
  const fish = useRef<Group>(null);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    fish.current?.children.forEach((c, i) => {
      const a = t * (0.4 + (i % 3) * 0.15) + i;
      c.position.set(Math.cos(a) * 0.4, 0.8 + ((i * 0.37) % 1) * 3.6 + Math.sin(t + i) * 0.1, Math.sin(a) * 0.4);
      c.rotation.y = -a;
    });
  });
  const H = L.H - 0.3;
  return (
    <group position={[3.8, 0, -2.4]}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.72, 0.75, 0.5, 40]} />
        <Metal c="#1f1f24" />
      </mesh>
      <mesh position={[0, H - 0.15, 0]} castShadow>
        <cylinderGeometry args={[0.75, 0.72, 0.3, 40]} />
        <Metal c="#1f1f24" />
      </mesh>
      <mesh position={[0, (H + 0.2) / 2, 0]}>
        <cylinderGeometry args={[0.66, 0.66, H - 0.8, 40, 1, true]} />
        <meshStandardMaterial color="#5fd0f0" transparent opacity={0.32} roughness={0.05} emissive="#1098ad" emissiveIntensity={0.35} side={DoubleSide} />
      </mesh>
      <group ref={fish}>
        {Array.from({ length: 14 }, (_, i) => (
          <mesh key={i} scale={[1, 0.6, 0.3]}>
            <sphereGeometry args={[0.08, 12, 10]} />
            <meshStandardMaterial color={["#ff922b", "#ffd43b", "#f06595", "#74c0fc"][i % 4]} emissive={["#ff922b", "#ffd43b", "#f06595", "#74c0fc"][i % 4]} emissiveIntensity={0.25} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

// ---------------------------------------------------------------- 표: 아이디 → 그림 · 개미가 서는 자리
type Item = { id: string; C: (p: { L: Layout }) => JSX.Element; stand: (L: Layout) => [number, number] | [number, number, number] };
export const PLUS: Item[] = [
  { id: "clock", C: Clock, stand: (L) => [-L.hx + 1.0, L.bedZ + 1.05] },
  { id: "piggy", C: Piggy, stand: (L) => [L.deskX + 0.4, -L.hz + 1.6] },
  { id: "turntable", C: Turntable, stand: (L) => [L.hx - 1.3, L.hz - 0.8] },
  { id: "beanbag", C: Beanbag, stand: (L) => (L.loft ? [1.6, 3.6] : L.pent ? [-0.6, 2.6] : [-1.9, L.hz - 2.1]) },
  { id: "neon", C: Neon, stand: (L) => [L.deskX - 0.3, -L.hz + 1.7] },
  { id: "guitar", C: Guitar, stand: (L) => [L.sofaX - 1.45, L.hz - 1.1] },
  { id: "bar", C: Bar, stand: (L) => [-L.hx + 1.1, 0.5] },
  { id: "arcade", C: Arcade, stand: (L) => (L.loft ? [1.3, -L.hz + 1.4] : [0.7, -2.95]) },
  { id: "telescope", C: Telescope, stand: (L) => (L.loft ? [3.0, -L.hz + 1.9] : [2.2, -2.7]) },
  { id: "massage", C: Massage, stand: (L) => (L.loft ? [1.4, 0.1] : [0.1, -0.6]) },
  { id: "treadmill", C: Treadmill, stand: (L) => (L.loft ? [2.1, -1.0] : [1.3, -0.5]) },
  { id: "firetable", C: FireTable, stand: (L) => (L.loft ? [1.0, 2.8] : [0.2, 3.0]) },
  { id: "ticker", C: Ticker, stand: (L) => [L.tvX - 1.2, -L.hz + 1.4] },
  { id: "bull", C: Bull, stand: (L) => (L.loft ? [-3.8, 4.0] : [-1.3, 3.0]) },
  { id: "library", C: Library, stand: (L) => [-L.hx + 1.9, -L.hz + 0.95, 1] },
  { id: "hammock", C: Hammock, stand: (L) => [-L.hx + 1.25, -L.hz + 1.8, 1] },
  { id: "trading", C: Trading, stand: (L) => [L.mx - 1.6, -L.hz + 1.55, 1] },
  { id: "chandelier", C: Chandelier, stand: () => [0.6, 0.4] },
  { id: "tree", C: BigTree, stand: (L) => [L.hx - 1.9, -L.hz + 2.4] },
  { id: "jacuzzi", C: Jacuzzi, stand: () => [1.8, 1.2] },
  { id: "drone", C: Drone, stand: () => [0.8, 0.8] },
  { id: "globe", C: Globe, stand: (L) => [L.mx - 1.3, -L.hz + L.mzD - 0.5, 1] },
  { id: "car", C: SuperCar, stand: (L) => [0.4, L.hz - 0.8] },
  { id: "slide", C: Slide, stand: (L) => [L.slideX - 0.4, -L.hz + L.mzD + 3.9] },
  { id: "rocket", C: Rocket, stand: () => [0.3, 1.9] },
  { id: "tank", C: TallTank, stand: () => [3.8, -1.2] },
  { id: "throne", C: Throne, stand: (L) => [-L.hx + 3.55, -L.hz + L.mzD - 0.45, 1] },
];
/** 돌아다니는 가구(누르면 한마디) */
export function Roamers({ L, has, speak }: { L: Layout; has: (id: string) => boolean; speak: (s: string) => void }) {
  const area: [number, number, number, number] = L.loft ? [-1.0, 2.5, 1.0, 3.2] : [-1.2, 1.6, -0.5, 1.6];
  return (
    <>
      {has("dog") && (
        <Wander area={area} speed={1.1} rest={2.5} seed={3} onTap={() => speak(["멍멍! 🐕 (꼬리 흔드는 중)", "시바견이 간식을 달래요 🦴", "산책 가자 멍!"][Math.floor(Math.random() * 3)])}>
          <Shiba />
        </Wander>
      )}
      {has("robot") && (
        <Wander area={[area[0] - 0.6, area[1] + 0.4, area[2] - 0.6, area[3] + 0.3]} speed={0.45} rest={0.6} seed={9} onTap={() => speak("위잉… 🤖 (청소 중이에요)")}>
          <Robot />
        </Wander>
      )}
    </>
  );
}

export const LINES_PLUS: Record<string, string[]> = {
  clock: ["벌써 이 시간?! ⏰", "장 마감까지 얼마 남았지"],
  piggy: ["꿀꿀, 오늘도 저금 🐷", "티끌 모아 태산!"],
  turntable: ["🎶 LP 감성…", "오늘의 BGM은 로파이"],
  beanbag: ["푹 꺼진다… 일어나기 싫어", "빈백은 사랑이야"],
  neon: ["싸게 사서 비싸게… 말은 쉽지 😅", "BUY LOW, SELL HIGH!"],
  guitar: ["🎸 띠링~ 수익률 송", "코드 세 개만 알아"],
  bar: ["🥂 오늘은 축배!", "논알콜로 한 잔"],
  arcade: ["한 판만 더! 🕹️", "최고 점수 999,999"],
  telescope: ["저 멀리 미래 차트가 보인다 🔭", "달까지 가즈아?"],
  massage: ["으아~ 멘탈 회복 중 💆", "어깨가 사르르"],
  treadmill: ["뛰면서 생각 정리 🏃", "체력도 장기 투자"],
  firetable: ["불멍… 🔥 아무 생각 없음", "따뜻하다"],
  ticker: ["시세가 흘러간다 📈📉", "빨간 건 오른 거!"],
  bull: ["황소처럼 우직하게 🐂", "상승장 가즈아!"],
  library: ["2층 서재 📚 투자 고전 정주행", "책 냄새 좋아"],
  hammock: ["해먹에서 낮잠… 😴", "흔들흔들"],
  trading: ["모니터 여섯 대! 🖥️", "프로 트레이더 모드"],
  chandelier: ["반짝반짝 ✨", "샹들리에라니…"],
  tree: ["실내에 나무가! 🌳", "공기 좋다"],
  jacuzzi: ["보글보글 🛁", "고무 오리 안녕"], // 누르면 물속으로 들어간다(Room3D visit)
  drone: ["드론이 날아다녀 🚁", "항공 촬영 중"],
  globe: ["다음 투자처는 어디? 🌍", "세계는 넓다"],
  car: ["내 첫 슈퍼카 🏎️", "운전은… 못 해"],
  slide: ["2층에서 슈웅~ 🛝", "어른도 미끄럼틀!"],
  duplex: ["복층이다! 🏢", "계단 올라가 볼까"],
  rocket: ["TO THE MOON 🚀", "발사 준비 완료"],
  tank: ["천장까지 수족관 🐟", "물고기 엘리베이터"],
  throne: ["황금 왕좌 👑 개미 왕국의 주인", "여기까지 오다니…!"],
};
