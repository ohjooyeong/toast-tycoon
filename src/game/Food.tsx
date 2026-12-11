"use client";

// 재료 모형. 철판 위 토스트와 손에 든 재료가 같이 쓴다.
// 색만으로 구분하지 않도록 재료마다 실루엣이 다르다.

import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useImperativeHandle, useMemo, useRef } from "react";
import type { Ref } from "react";
import { CatmullRomCurve3, Mesh, TubeGeometry, Vector3 } from "three";
import type { Group, MeshStandardMaterial } from "three";
import type { Tool, Topping } from "@/core/types";

// 식빵, 계란, 베이컨, 치즈, 소스 병, 뒤집개는 Kenney의 Food Kit 모형이다 (CC0, www.kenney.nl).
// 얇은 햄 조각과 채 썬 양배추는 묶음에 없어서 코드로 만든 모형을 쓴다.
const MODEL_NAMES = ["bread", "egg-cooked", "bacon", "cheese-cut", "bottle-ketchup", "cooking-spatula"] as const;
type ModelName = (typeof MODEL_NAMES)[number];
const modelUrl = (name: ModelName) => `/models/kenney/${name}.glb`;

for (const name of MODEL_NAMES) useGLTF.preload(modelUrl(name), false);

/**
 * 모형 한 벌. 같은 파일을 여러 곳에서 쓰므로 장면을 복제한다 (도형은 공유된다).
 * materialRef를 넘기면 이 벌만의 재질을 따로 만들어 색을 바꿀 수 있게 한다.
 */
function Model({ name, materialRef }: { name: ModelName; materialRef?: Ref<MeshStandardMaterial> }) {
  const { scene } = useGLTF(modelUrl(name), false);
  const own = materialRef !== undefined;

  const { object, material } = useMemo(() => {
    const clone = scene.clone(true);
    let first: MeshStandardMaterial | null = null;
    clone.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      child.castShadow = true;
      if (own) {
        first ??= (child.material as MeshStandardMaterial).clone();
        child.material = first;
      }
    });
    return { object: clone, material: first as MeshStandardMaterial | null };
  }, [scene, own]);

  useImperativeHandle(materialRef, () => material as MeshStandardMaterial, [material]);

  return <primitive object={object} />;
}

export const BREAD_SIZE = 0.72;
export const BREAD_HEIGHT = 0.1;

/**
 * 식빵 한 장. 굽기 정도에 따라 색을 바꾸려면 materialRef를 넘기고 그 재질의 color를 곱하는 색으로 쓴다.
 */
export function BreadSlice({ materialRef }: { materialRef?: Ref<MeshStandardMaterial> }) {
  // 모형은 볼록한 윗변이 오른쪽을 향하고 가로 0.44, 세로 0.37, 두께 0.04다.
  // 윗변이 뒤쪽(화면 위)을 향하게 돌리고 칸에 맞게 키운다.
  return (
    <group rotation={[0, Math.PI / 2, 0]} scale={[BREAD_SIZE / 0.442, BREAD_HEIGHT / 0.04, (BREAD_SIZE * 0.92) / 0.366]}>
      <Model name="bread" materialRef={materialRef} />
    </group>
  );
}

export function Egg() {
  return (
    <group scale={[1.45, 1.6, 1.45]}>
      <Model name="egg-cooked" />
    </group>
  );
}

// 채 썬 양배추: 구부러진 가닥 여러 개에 당근 채 몇 가닥.
const SHREDS: { x: number; z: number; turn: number; color: string }[] = [
  { x: -0.14, z: -0.12, turn: 0.3, color: "#b7e58f" },
  { x: 0.05, z: -0.15, turn: 2.1, color: "#7cc455" },
  { x: 0.16, z: -0.02, turn: 4.0, color: "#d5f0b5" },
  { x: -0.08, z: 0.03, turn: 5.2, color: "#8fd067" },
  { x: 0.08, z: 0.12, turn: 1.2, color: "#b7e58f" },
  { x: -0.17, z: 0.13, turn: 3.1, color: "#6fb84f" },
  { x: 0.0, z: -0.02, turn: 0.9, color: "#f08a2c" },
  { x: 0.13, z: 0.05, turn: 2.8, color: "#f08a2c" },
  { x: -0.03, z: 0.16, turn: 4.6, color: "#d5f0b5" },
];

export function Cabbage() {
  return (
    <group>
      {SHREDS.map(({ x, z, turn, color }, i) => (
        <mesh key={i} position={[x, 0.02 + (i % 3) * 0.014, z]} rotation={[Math.PI / 2, 0, turn]} castShadow>
          <torusGeometry args={[0.11, 0.016, 5, 10, Math.PI * 1.1]} />
          <meshStandardMaterial color={color} roughness={0.75} />
        </mesh>
      ))}
    </group>
  );
}

/** 둥근 햄 한 장. 진한 테두리와 결이 있다. */
export function Ham() {
  return (
    <group position={[0, 0.015, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.3, 0.3, 0.03, 28]} />
        <meshStandardMaterial color="#f6a6b2" roughness={0.55} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.295, 0.018, 6, 28]} />
        <meshStandardMaterial color="#d9697c" roughness={0.6} />
      </mesh>
      {(
        [
          [-0.1, -0.08, 0.05],
          [0.11, 0.04, 0.04],
          [-0.02, 0.13, 0.035],
        ] as const
      ).map(([x, z, r], i) => (
        <mesh key={i} position={[x, 0.016, z]}>
          <cylinderGeometry args={[r, r, 0.004, 12]} />
          <meshStandardMaterial color="#fbcbd2" roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

export function Cheese() {
  return (
    <group scale={[1.5, 1.4, 1.75]}>
      <Model name="cheese-cut" />
    </group>
  );
}

/** 베이컨 두 줄. 모형은 세로로 길어서 가로로 눕힌다. */
export function Bacon() {
  return (
    <group>
      {[-0.14, 0.14].map((z) => (
        <group key={z} position={[0, 0, z]} rotation={[0, Math.PI / 2, 0]} scale={[1.5, 1.3, 1.2]}>
          <Model name="bacon" />
        </group>
      ))}
    </group>
  );
}

const SAUCE_GEOMETRY = new TubeGeometry(
  new CatmullRomCurve3(
    [-0.24, -0.16, -0.08, 0, 0.08, 0.16, 0.24].map((z, i) => new Vector3(i % 2 ? 0.2 : -0.2, 0, z)),
    false,
    "catmullrom",
    0.4,
  ),
  48,
  0.022,
  6,
);

/** 지그재그로 짜 올린 소스 */
export function Sauce() {
  return (
    <mesh geometry={SAUCE_GEOMETRY} position={[0, 0.018, 0]}>
      <meshStandardMaterial color="#d81f1f" roughness={0.18} />
    </mesh>
  );
}

export function ToppingPiece({ topping }: { topping: Topping }) {
  switch (topping) {
    case "egg":
      return <Egg />;
    case "cabbage":
      return <Cabbage />;
    case "ham":
      return <Ham />;
    case "cheese":
      return <Cheese />;
    case "bacon":
      return <Bacon />;
  }
}

/** 토핑 한 겹의 두께. 쌓을 때 이만큼씩 올린다. */
export const TOPPING_HEIGHT: Record<Topping, number> = {
  egg: 0.05,
  cabbage: 0.055,
  ham: 0.03,
  cheese: 0.025,
  bacon: 0.045,
};

/** 올라올 때 통 하고 커지는 효과. 눌린 것이 받아들여졌다는 표시다. */
export function Pop({ children }: { children: React.ReactNode }) {
  const group = useRef<Group>(null);
  const age = useRef(0);

  useFrame((_, delta) => {
    if (!group.current || age.current >= 1) return;
    age.current = Math.min(age.current + delta / 0.22, 1);
    const t = age.current;
    // 살짝 넘쳤다가 제자리로 온다.
    const overshoot = 1 + 0.35 * Math.sin(t * Math.PI) * (1 - t);
    group.current.scale.setScalar((0.4 + 0.6 * t) * overshoot);
    group.current.position.y = (1 - t) * 0.25;
  });

  return (
    <group ref={group} scale={0.4}>
      {children}
    </group>
  );
}

function SauceBottle() {
  // 병 입구가 앞을 향하게 기울여 쥔다.
  return (
    <group rotation={[-Math.PI / 2.6, 0, 0]} position={[0, 0, 0.22]} scale={1.15}>
      <Model name="bottle-ketchup" />
    </group>
  );
}

function Spatula() {
  // 모형은 가로로 길다. 머리가 앞(-z)으로 가게 돌린다.
  return (
    <group rotation={[0, SPATULA_TURN, 0]} position={[0, 0, -0.18]} scale={1.25}>
      <Model name="cooking-spatula" />
    </group>
  );
}

const SPATULA_TURN = Math.PI / 2;

/** 손에 든 재료나 도구 */
export function HeldItem({ tool }: { tool: Tool }) {
  switch (tool) {
    case "bread":
      return (
        <group scale={0.8}>
          <BreadSlice />
        </group>
      );
    case "sauce":
      return <SauceBottle />;
    case "spatula":
      return <Spatula />;
    default:
      return (
        <group scale={0.8}>
          <ToppingPiece topping={tool} />
        </group>
      );
  }
}
