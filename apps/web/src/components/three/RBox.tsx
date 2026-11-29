// 둥근 상자: drei RoundedBox 는 상자마다 모양을 새로 깎고(익스트루드 + 법선 다듬기) 무거워서, 방 하나에 수십 개면 열 때 몇 초가 걸렸다.
// three 의 RoundedBoxGeometry 로 가볍게 만들고, 같은 크기는 한 번만 만들어 돌려 쓴다.
import { forwardRef, type ReactNode } from "react";
import type { ThreeElements } from "@react-three/fiber";
import type { BufferGeometry, Mesh } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const cache = new Map<string, BufferGeometry>();
type Props = Omit<ThreeElements["mesh"], "args"> & { args?: [number, number, number]; radius?: number; smoothness?: number; children?: ReactNode };

export const RoundedBox = forwardRef<Mesh, Props>(function RoundedBox({ args = [1, 1, 1], radius = 0.05, smoothness = 2, children, ...rest }, ref) {
  const r = Math.min(radius, Math.min(...args) / 2 - 1e-4);
  const key = `${args[0]},${args[1]},${args[2]}|${r}|${smoothness}`;
  let g = cache.get(key);
  if (!g) {
    g = new RoundedBoxGeometry(args[0], args[1], args[2], smoothness, r);
    cache.set(key, g);
  }
  return (
    <mesh ref={ref} geometry={g} {...rest} dispose={null}>
      {children}
    </mesh>
  );
});
