"use client";

// 1인칭으로 내려다보는 철판 장면.

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useRef } from "react";
import type { Group, PerspectiveCamera } from "three";
import { Effects } from "./Effects";
import { Grill } from "./Grill";
import { Hands } from "./Hand";
import { nextHint } from "./guide";
import { GRILL_DEPTH, GRILL_WIDTH, cellPosition } from "./layout";
import { useGame } from "./store";
import { track } from "./analytics";

const FOV = 38;
/** 카메라가 철판을 바라보는 방향 (철판에서 카메라 쪽) */
// 거의 위에서 내려다본다. 칸이 화면에서 세로로 넉넉해야 누르기 쉽다.
const VIEW = { x: 0, y: 0.92, z: 0.39 };
const LOOK_AT = { x: 0, y: 0, z: 0.35 };

/** 화면 비율이 달라도 철판 전체가 가로로 들어오게 카메라 거리를 맞춘다. */
function CameraRig() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const aspect = useThree((s) => s.size.width / s.size.height);

  useLayoutEffect(() => {
    const half = Math.tan((FOV * Math.PI) / 360);
    const forWidth = (GRILL_WIDTH / 2 + 0.12) / (half * aspect);
    const forDepth = (GRILL_DEPTH / 2 + 1.0) / half;
    const distance = Math.max(forWidth, forDepth);
    camera.position.set(LOOK_AT.x + VIEW.x * distance, LOOK_AT.y + VIEW.y * distance, LOOK_AT.z + VIEW.z * distance);
    camera.lookAt(LOOK_AT.x, LOOK_AT.y, LOOK_AT.z);
    camera.updateProjectionMatrix();
  }, [camera, aspect]);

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

export function Scene() {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      camera={{ fov: FOV, near: 0.1, far: 50, position: [0, 5, 4] }}
      style={{ touchAction: "none" }}
      // 3D 화면이 처음 그려질 준비가 됐다. 여기까지 못 오는 기기가 얼마나 되는지 본다.
      onCreated={() => track("scene_ready")}
    >
      <color attach="background" args={["#1c1917"]} />
      <CameraRig />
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
      {/* 뒤쪽 벽 */}
      <mesh position={[0, 3, -GRILL_DEPTH / 2 - 1.3]}>
        <planeGeometry args={[20, 10]} />
        <meshStandardMaterial color="#4a3526" roughness={0.9} />
      </mesh>
    </Canvas>
  );
}
