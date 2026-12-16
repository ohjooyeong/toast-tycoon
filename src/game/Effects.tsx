"use client";

// 손맛을 살리는 효과. 칸 위로 떠오르는 점수와 판정 글자, 튀는 불티, 퍼지는 고리.

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { CanvasTexture, Color, DoubleSide, SRGBColorSpace } from "three";
import type { Group, Mesh, MeshBasicMaterial, Sprite, SpriteMaterial } from "three";
import { TIMING_LABEL } from "./labels";
import { cellPosition } from "./layout";
import { onGameEvents } from "./store";

type Popup = { id: number; text: string; color: string; x: number; z: number; size: number };

let nextId = 0;

const GOLD = "#fbbf24";
const GREEN = "#4ade80";
const RED = "#f87171";
const GREY = "#d6d3d1";

/** 글씨에 쓸 글꼴. 간판 글꼴을 받아 두었으면 그것을, 아니면 기본 글꼴을 쓴다. */
let popupFont = "system-ui, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";

export function Effects() {
  const [popups, setPopups] = useState<Popup[]>([]);

  // 간판 글꼴은 글자 묶음별로 필요할 때 받아 온다. 판정 글씨에 쓸 글자를 미리 받아 둔다.
  useEffect(() => {
    const sign = getComputedStyle(document.documentElement).getPropertyValue("--font-sign-src").trim();
    if (!sign) return;
    void document.fonts
      .load(`84px ${sign}`, "완벽!좋아요늦었어요너무 일러요탔어요완성+0123456789")
      .then(() => {
        popupFont = `${sign}, ${popupFont}`;
      })
      .catch(() => undefined);
  }, []);

  useEffect(
    () =>
      onGameEvents((events) => {
        const added: Popup[] = [];
        const add = (cell: number, text: string, color: string, size = 1) => {
          const [x, z] = cellPosition(cell);
          // 가장자리 칸의 글씨가 화면 밖으로 잘리지 않게 가운데 쪽으로 당긴다.
          added.push({ id: (nextId += 1), text, color, x: Math.max(-1.05, Math.min(1.05, x)), z, size });
        };
        for (const event of events) {
          // 연속으로 내보낼수록 점수 글씨가 달아오르고 조금 커진다. 옆 칸을 덮을 만큼 키우지는 않는다.
          if (event.type === "served") add(event.cell, `+${event.gained}`, event.combo >= 10 ? "#ff7a45" : event.combo >= 5 ? "#ff9d3a" : GOLD, 1.3 + Math.min(event.combo, 15) * 0.015);
          else if (event.type === "flipped")
            add(event.cell, TIMING_LABEL[event.timing], event.timing === "perfect" ? GREEN : event.timing === "good" ? "#fde68a" : GREY, event.timing === "perfect" ? 1.6 : event.timing === "good" ? 1.15 : 0.9);
          else if (event.type === "rushed") add(event.cell, "너무 일러요", RED, 0.85);
          else if (event.type === "burnt") add(event.cell, "탔어요!", RED, 1.1);
        }
        // 한꺼번에 너무 많이 쌓이지 않게 최근 것만 둔다.
        if (added.length > 0) setPopups((list) => [...list, ...added].slice(-8));
      }),
    [],
  );

  return (
    <>
      {popups.map((popup) => (
        <PopupText key={popup.id} popup={popup} onDone={() => setPopups((list) => list.filter((p) => p.id !== popup.id))} />
      ))}
      <Sparks />
      <Rings />
    </>
  );
}

const POPUP_SECONDS = 0.85;

function PopupText({ popup, onDone }: { popup: Popup; onDone: () => void }) {
  const sprite = useRef<Sprite>(null);
  const material = useRef<SpriteMaterial>(null);
  const age = useRef(0);

  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 384;
    canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    ctx.font = `900 76px ${popupFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 18;
    ctx.strokeStyle = "#1f2a44";
    ctx.strokeText(popup.text, 192, 68, 360);
    ctx.fillStyle = popup.color;
    ctx.fillText(popup.text, 192, 68, 360);
    const made = new CanvasTexture(canvas);
    made.colorSpace = SRGBColorSpace;
    return made;
  }, [popup.text, popup.color]);

  useEffect(() => () => texture.dispose(), [texture]);

  useFrame((_, delta) => {
    if (age.current >= 1) return;
    age.current = Math.min(age.current + delta / POPUP_SECONDS, 1);
    const t = age.current;
    if (sprite.current && material.current) {
      // 통 튀어나와 커졌다가 떠오르며 사라진다.
      const pop = t < 0.18 ? 0.5 + (t / 0.18) * 0.75 : 1.25 - Math.min((t - 0.18) / 0.15, 1) * 0.25;
      const scale = popup.size * pop;
      sprite.current.scale.set(1.5 * scale, 0.5 * scale, 1);
      sprite.current.position.y = 0.55 + (1 - (1 - t) ** 2) * 0.7;
      material.current.opacity = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
    }
    if (t >= 1) onDone();
  });

  return (
    <sprite ref={sprite} position={[popup.x, 0.55, popup.z]} renderOrder={20}>
      <spriteMaterial ref={material} map={texture} transparent depthTest={false} depthWrite={false} toneMapped={false} />
    </sprite>
  );
}

const RING_COUNT = 6;
const RING_SECONDS = 0.42;

/** 주문이 나가거나 완벽하게 뒤집으면 그 칸에서 고리가 퍼져 나간다. 어느 칸에서 일어난 일인지 한눈에 보인다. */
function Rings() {
  const group = useRef<Group>(null);
  const rings = useRef(Array.from({ length: RING_COUNT }, () => ({ age: 1, reach: 1 })));
  const cursor = useRef(0);

  useEffect(() => {
    const colour = new Color();
    const fire = (cell: number, color: string, reach: number) => {
      const index = cursor.current;
      cursor.current = (cursor.current + 1) % RING_COUNT;
      const mesh = group.current?.children[index] as Mesh | undefined;
      if (!mesh) return;
      const [x, z] = cellPosition(cell);
      mesh.position.set(x, 0.07, z);
      (mesh.material as MeshBasicMaterial).color.copy(colour.set(color));
      rings.current[index] = { age: 0, reach };
    };
    return onGameEvents((events) => {
      for (const event of events) {
        if (event.type === "served") fire(event.cell, GOLD, 3.4);
        else if (event.type === "flipped" && event.timing === "perfect") fire(event.cell, GREEN, 2.4);
        else if (event.type === "burnt") fire(event.cell, RED, 2);
      }
    });
  }, []);

  useFrame((_, delta) => {
    const meshes = group.current?.children;
    if (!meshes) return;
    rings.current.forEach((ring, i) => {
      const mesh = meshes[i] as Mesh;
      if (ring.age >= 1) {
        mesh.visible = false;
        return;
      }
      ring.age = Math.min(ring.age + delta / RING_SECONDS, 1);
      const eased = 1 - (1 - ring.age) ** 3;
      mesh.visible = true;
      mesh.scale.setScalar(0.6 + eased * ring.reach);
      (mesh.material as MeshBasicMaterial).opacity = 1 - ring.age ** 2;
    });
  });

  return (
    <group ref={group}>
      {Array.from({ length: RING_COUNT }, (_, i) => (
        <mesh key={i} visible={false} rotation={[-Math.PI / 2, 0, 0]} renderOrder={14}>
          <ringGeometry args={[0.2, 0.26, 40]} />
          <meshBasicMaterial transparent depthTest={false} depthWrite={false} toneMapped={false} side={DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

const SPARK_COUNT = 60;
const GRAVITY = 7;

type Spark = { life: number; span: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number };

/** 주문이 나가거나 완벽하게 뒤집으면 칸에서 불티가 튄다. 미리 만들어 둔 조각을 돌려 쓴다. */
function Sparks() {
  const group = useRef<Group>(null);
  const sparks = useRef<Spark[]>(Array.from({ length: SPARK_COUNT }, () => ({ life: 0, span: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 })));
  const cursor = useRef(0);

  useEffect(() => {
    const colour = new Color();
    const burst = (cell: number, count: number, colors: string[], power: number) => {
      const [x, z] = cellPosition(cell);
      for (let i = 0; i < count; i++) {
        const index = cursor.current;
        cursor.current = (cursor.current + 1) % SPARK_COUNT;
        const angle = Math.random() * Math.PI * 2;
        const speed = (0.6 + Math.random() * 1.2) * power;
        const span = 0.45 + Math.random() * 0.35;
        sparks.current[index] = {
          life: span,
          span,
          x: x + Math.cos(angle) * 0.15,
          y: 0.25,
          z: z + Math.sin(angle) * 0.15,
          vx: Math.cos(angle) * speed,
          vy: 2.2 + Math.random() * 1.6 * power,
          vz: Math.sin(angle) * speed,
          spin: (Math.random() - 0.5) * 14,
        };
        const mesh = group.current?.children[index] as Mesh | undefined;
        if (mesh) (mesh.material as MeshBasicMaterial).color.copy(colour.set(colors[i % colors.length]));
      }
    };

    return onGameEvents((events) => {
      for (const event of events) {
        if (event.type === "served") burst(event.cell, 12 + Math.min(event.combo, 20) + (event.bonus > 0 ? 14 : 0), [GOLD, "#fff7d6", "#fb923c"], 1.1 + Math.min(event.combo, 20) * 0.02);
        else if (event.type === "flipped" && event.timing === "perfect") burst(event.cell, 8, [GREEN, "#ffffff"], 0.8);
        else if (event.type === "flipped" && event.timing === "good") burst(event.cell, 4, ["#fde68a"], 0.6);
        else if (event.type === "burnt") burst(event.cell, 8, ["#44403c", "#78716c"], 0.6);
      }
    });
  }, []);

  useFrame((_, delta) => {
    const meshes = group.current?.children;
    if (!meshes) return;
    const dt = Math.min(delta, 0.05);
    sparks.current.forEach((spark, i) => {
      const mesh = meshes[i];
      if (spark.life <= 0) {
        mesh.visible = false;
        return;
      }
      spark.life -= dt;
      spark.vy -= GRAVITY * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.z += spark.vz * dt;
      mesh.visible = true;
      mesh.position.set(spark.x, Math.max(spark.y, 0.03), spark.z);
      mesh.rotation.x += spark.spin * dt;
      mesh.rotation.z += spark.spin * dt * 0.7;
      mesh.scale.setScalar(Math.max(spark.life / spark.span, 0) * 0.9 + 0.1);
    });
  });

  return (
    <group ref={group}>
      {Array.from({ length: SPARK_COUNT }, (_, i) => (
        <mesh key={i} visible={false} renderOrder={15}>
          <boxGeometry args={[0.07, 0.07, 0.07]} />
          <meshBasicMaterial toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
