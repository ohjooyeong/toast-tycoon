"use client";

// 1인칭으로 내려다보는 철판 장면.

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useRef } from "react";
import { type Group, type PerspectiveCamera, Vector3 } from "three";
import { Effects } from "./Effects";
import { Grill } from "./Grill";
import { Hands } from "./Hand";
import { nextHint } from "./guide";
import { COUNTER_BACK, COUNTER_TOP, GRILL_DEPTH, GRILL_WIDTH, cellPosition } from "./layout";
import { useGame } from "./store";
import { track } from "./analytics";

const FOV = 38;
/** 카메라가 철판을 바라보는 방향 (철판에서 카메라 쪽) */
// 거의 위에서 내려다본다. 칸이 화면에서 세로로 넉넉해야 누르기 쉽다.
const VIEW = { x: 0, y: 0.92, z: 0.39 };
// 철판보다 조금 뒤를 본다. 철판이 화면 아래로 내려가고, 그 위에 손님이 설 자리가 생긴다.
const LOOK_AT = { x: 0, y: 0, z: -0.67 };
/** 화면 세로에 담을 깊이의 절반. 철판, 그 뒤 손님 자리, 앞쪽 손끝까지다. */
const HALF_DEPTH = GRILL_DEPTH / 2 + 0.85;

/**
 * 화면 비율이 달라도 철판 전체가 가로로 들어오게 카메라 거리를 맞춘다.
 * 조리대 뒤 모서리가 화면의 어느 높이에 오는지(위에서부터 px)도 알려 준다. 그 위가 손님 자리다.
 */
function CameraRig({ onCounter }: { onCounter?: (y: number) => void }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const aspect = useThree((s) => s.size.width / s.size.height);
  const height = useThree((s) => s.size.height);

  useLayoutEffect(() => {
    const half = Math.tan((FOV * Math.PI) / 360);
    const forWidth = (GRILL_WIDTH / 2 + 0.12) / (half * aspect);
    const forDepth = HALF_DEPTH / half;
    const distance = Math.max(forWidth, forDepth);
    camera.position.set(LOOK_AT.x + VIEW.x * distance, LOOK_AT.y + VIEW.y * distance, LOOK_AT.z + VIEW.z * distance);
    camera.lookAt(LOOK_AT.x, LOOK_AT.y, LOOK_AT.z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const edge = new Vector3(0, COUNTER_TOP, COUNTER_BACK).project(camera);
    onCounter?.(((1 - edge.y) / 2) * height);
  }, [camera, aspect, height, onCounter]);

  return null;
}

/** 안내가 가리키는 칸 위에서 까딱이는 화살표 */
function GuideArrow() {
  const arrow = useRef<Group>(null);

  useFrame(({ clock }) => {
    if (!arrow.current) return;
    const { guide, phase, game, selected } = useGame.getState();
    const cell = guide && phase === "playing" ? nextHint(game, selected).cell : undefined;
    arrow.current.visible = cell !== undefined;
    if (cell === undefined) return;
    const [x, z] = cellPosition(cell);
    arrow.current.position.set(x, 0.5 + Math.abs(Math.sin(clock.elapsedTime * 5)) * 0.15, z);
  });

  return (
    <group ref={arrow} visible={false}>
      <mesh rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.18, 0.3, 4]} />
        <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={0.9} />
      </mesh>
    </group>
  );
}

export function Scene({ onCounter }: { onCounter?: (y: number) => void }) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      camera={{ fov: FOV, near: 0.1, far: 50, position: [0, 5, 4] }}
      style={{ touchAction: "none" }}
      // 3D 화면이 처음 그려질 준비가 됐다. 여기까지 못 오는 기기가 얼마나 되는지 본다.
      onCreated={() => track("scene_ready")}
    >
      {/* 배경은 비워 둔다. 조리대 너머로 뒤에 깔린 손님 그림이 비친다 (ui/Customers). */}
      <CameraRig onCounter={onCounter} />
      <hemisphereLight args={["#fff3dc", "#3a2d24", 0.9]} />
      <directionalLight
        position={[-2.5, 6, 3]}
        intensity={2.1}
        color="#ffe9c4"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-bias={-0.0005}
      />
      <pointLight position={[0, 1.6, -2.4]} intensity={6} color="#ffb45e" />
      {/* 모형 파일을 받는 동안은 철판과 손을 그리지 않는다. */}
      <Suspense fallback={null}>
        <Grill />
        <Hands />
      </Suspense>
      <GuideArrow />
      <Effects />
    </Canvas>
  );
}
