"use client";

// 화면 아래 양쪽에서 뻗어 나오는 두 손. 칸을 누르면 그쪽 손이 그 칸까지 갔다가 돌아온다.
// 규칙에는 영향을 주지 않는 연출이다. 입력은 누른 순간 바로 처리된다.

import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from "three";
import type { Group } from "three";
import { GRID } from "@/core/rules";
import type { Tool } from "@/core/types";
import { HeldItem } from "./Food";
import { cellPosition } from "./layout";
import { onGameEvents } from "./store";

const REACH_SECONDS = 0.42;
/** 전체 동작 중 칸에 닿는 시점 */
const CONTACT = 0.32;

type Side = "left" | "right";

// 손 모형은 WebXR Input Profiles의 generic-hand다 (MIT, Amazon). 실제 손 크기(약 0.2)라서 키워 쓴다.
// 원본은 손가락이 아래(-y)를 향하고 손바닥이 옆을 본다. 손가락이 앞(-z), 손바닥이 아래로 가게 돌린다.
const HAND_SCALE = 4.6;
const HANDS: Record<Side, { url: string; rest: Vector3; shoulderX: number; turn: Quaternion }> = {
  left: {
    url: "/models/hands/left.glb",
    rest: new Vector3(-1.3, 0.5, 1.8),
    shoulderX: -1.8,
    turn: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(-1, 0, 0))),
  },
  right: {
    url: "/models/hands/right.glb",
    rest: new Vector3(1.3, 0.5, 1.8),
    shoulderX: 1.8,
    turn: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(0, 1, 0), new Vector3(0, 0, 1), new Vector3(1, 0, 0))),
  },
};
const SHOULDER_Z = 7;
const SKIN = "#e2a987";
// 소매는 이 프로젝트를 위해 Blender에서 만든 모형이다.
const SLEEVE_URL = "/models/hand.glb";
const SLEEVE_SCALE = 0.95;
/** 소매 구멍의 가운데 높이 (소매 모형 기준) */
const SLEEVE_MID_Y = 0.08;
/** 손목 단면의 가운데 (손 묶음 기준, 손 모형을 키우고 돌린 뒤). 손 모형 파일의 손목 쪽 꼭짓점에서 잰 값이다. */
const WRIST_X = 0.045;
const WRIST_Y = 0.175;

useGLTF.preload(HANDS.left.url, false);
useGLTF.preload(HANDS.right.url, false);
useGLTF.preload(SLEEVE_URL, false);

/** 이 칸을 맡는 손. 왼쪽 두 열은 왼손, 오른쪽 두 열은 오른손이다. */
function sideOf(cell: number): Side {
  return cell % GRID.cols < GRID.cols / 2 ? "left" : "right";
}

function HandModel({ side }: { side: Side }) {
  // 좌우 파일을 각각 한 번씩만 쓰므로 복제하지 않는다.
  const { scene } = useGLTF(HANDS[side].url, false);
  const sleeve = useGLTF(SLEEVE_URL, false).scene;

  const skin = useMemo(() => new MeshStandardMaterial({ color: SKIN, roughness: 0.65 }), []);
  useEffect(() => () => skin.dispose(), [skin]);

  const sleeveObject = useMemo(() => {
    const cloth = sleeve.getObjectByName("Sleeve");
    if (!cloth) return null;
    const clone = cloth.clone(true);
    clone.traverse((child) => {
      if (child instanceof Mesh) child.castShadow = true;
    });
    return clone;
  }, [sleeve]);

  useLayoutEffect(() => {
    scene.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      child.material = skin;
      child.castShadow = true;
      // 뼈대로 움직이는 모형은 경계 상자가 원래 자리에 남아서 화면 밖으로 잘못 판정된다.
      child.frustumCulled = false;
    });
  }, [scene, skin]);

  return (
    <>
      <primitive object={scene} quaternion={HANDS[side].turn} scale={HAND_SCALE} />
      {/* 소매는 손목 단면의 가운데에 맞춘다. 손 모형의 손목은 원점에서 옆과 위로 조금 벗어나 있다. */}
      {sleeveObject && <primitive object={sleeveObject} position={[side === "left" ? -WRIST_X : WRIST_X, WRIST_Y - SLEEVE_MID_Y * SLEEVE_SCALE, -0.28]} scale={SLEEVE_SCALE} />}
    </>
  );
}

export function Hands() {
  return (
    <>
      <Hand side="left" />
      <Hand side="right" />
    </>
  );
}

function Hand({ side }: { side: Side }) {
  const { rest, shoulderX } = HANDS[side];
  const group = useRef<Group>(null);
  const target = useRef(new Vector3());
  const startedAt = useRef(-10);
  const rejected = useRef(false);
  // 칸으로 손을 뻗는 동안 든 것. 평소에는 빈손이다.
  const [acting, setActing] = useState<Tool | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = onGameEvents((events) => {
      for (const event of events) {
        if (!("cell" in event) || event.type === "burnt" || sideOf(event.cell) !== side) continue;
        const used: Tool =
          event.type === "placed"
            ? "bread"
            : event.type === "rejected"
              ? event.tool
              : event.type === "topped"
                ? event.topping
                : event.type === "sauced"
                  ? "sauce"
                  : "spatula";
        setActing(used);
        clearTimeout(timer);
        timer = setTimeout(() => setActing(null), REACH_SECONDS * 1000);
        const [x, z] = cellPosition(event.cell);
        target.current.set(x, 0.32, z + 0.5);
        startedAt.current = performance.now() / 1000;
        rejected.current = event.type === "rejected" || event.type === "rushed";
      }
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, [side]);

  useFrame(({ clock }) => {
    const hand = group.current;
    if (!hand) return;
    const t = (performance.now() / 1000 - startedAt.current) / REACH_SECONDS;

    let reach = 0;
    if (t < CONTACT) reach = 1 - (1 - t / CONTACT) ** 3;
    else if (t < 1) reach = 1 - smooth((t - CONTACT) / (1 - CONTACT));

    hand.position.lerpVectors(rest, target.current, reach);
    hand.position.y += Math.sin(clock.elapsedTime * 2.2 + (side === "left" ? 1.5 : 0)) * 0.02 * (1 - reach);
    // 닿는 순간 손목을 눌러 준다. 받아들여지지 않은 입력은 좌우로 턴다.
    hand.rotation.x = -0.2 - reach * 0.3;
    // 팔뚝이 늘 화면 아래 어깨 쪽에서 뻗어 나오게 돌린다.
    hand.rotation.y = Math.atan2(shoulderX - hand.position.x, SHOULDER_Z - hand.position.z) + (rejected.current && t < 1 ? Math.sin(t * 30) * 0.12 * (1 - t) : 0);
  });

  const held = acting;

  return (
    <group ref={group} position={rest}>
      <HandModel side={side} />
      {held && (
        <group position={[0, -0.16, -0.3]} scale={1.3}>
          <HeldItem tool={held} />
        </group>
      )}
    </group>
  );
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}
