"use client";

// 철판, 누를 수 있는 칸, 칸 위의 토스트.

import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { CanvasTexture, Color, SRGBColorSpace } from "three";
import type { Group, Mesh, MeshStandardMaterial } from "three";
import { cookState } from "@/core/reduce";
import { CELL_COUNT, COOK_TICKS } from "@/core/rules";
import type { Toast } from "@/core/types";
import { BREAD_HEIGHT, BreadSlice, Pop, Sauce, ToppingPiece, TOPPING_HEIGHT } from "./Food";
import { CELL_KEYS, useHasKeyboard } from "./keys";
import { CELL_SIZE, COUNTER_BACK, COUNTER_TOP, GRILL_DEPTH, GRILL_WIDTH, cellPosition } from "./layout";
import { smoothTick, targetCell, useGame } from "./store";

/** 조리대 앞 모서리. 화면 아래 밖까지 뻗는다. */
const COUNTER_FRONT = 8.9;

const CELLS = Array.from({ length: CELL_COUNT }, (_, i) => i);

export function Grill() {
  return (
    <group>
      {/* 조리대 */}
      <RoundedBox args={[GRILL_WIDTH + 6, 0.5, COUNTER_FRONT - COUNTER_BACK]} radius={0.06} position={[0, COUNTER_TOP - 0.25, (COUNTER_FRONT + COUNTER_BACK) / 2]} receiveShadow>
        <meshStandardMaterial color="#8d949b" metalness={0.7} roughness={0.5} />
      </RoundedBox>
      {/* 철판 */}
      <RoundedBox args={[GRILL_WIDTH, 0.12, GRILL_DEPTH]} radius={0.04} position={[0, -0.06, 0]} receiveShadow>
        <meshStandardMaterial color="#26282b" metalness={0.75} roughness={0.42} />
      </RoundedBox>
      {CELLS.map((cell) => (
        <Cell key={cell} cell={cell} />
      ))}
    </group>
  );
}

// 터치는 손가락을 대는 순간 '위에 올라옴'과 '누름'이 함께 올 수 있다. 같은 입력을 두 번 받지 않는다.
let lastTap = { cell: -1, at: 0 };

function tapOnce(cell: number) {
  const now = performance.now();
  if (lastTap.cell === cell && now - lastTap.at < 250) return;
  lastTap = { cell, at: now };
  useGame.getState().tap(cell);
}

/** 아직 익지 않아서 눌러도 소용없는 칸인지 */
function isCooking(cell: number): boolean {
  const { game } = useGame.getState();
  const toast = game.cells[cell];
  if (!toast || (toast.side === 2 && !toast.sauced)) return false;
  return cookState(toast, game.tick) === "raw";
}

function Cell({ cell }: { cell: number }) {
  const [x, z] = cellPosition(cell);
  const toast = useGame((s) => s.game.cells[cell]);
  // 재료 버튼을 누르면 재료가 올라갈 칸
  const usable = useGame((s) => s.phase === "playing" && targetCell(s.game, s.selected) === cell);
  const keys = useHasKeyboard();

  return (
    <group position={[x, 0, z]}>
      {/* 칸 표시. 재료가 올라갈 칸은 밝아진다. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} receiveShadow>
        <planeGeometry args={[CELL_SIZE, CELL_SIZE]} />
        <meshStandardMaterial
          color={usable ? "#40392c" : "#383b3f"}
          emissive={usable ? "#f5b62e" : "#000000"}
          emissiveIntensity={usable ? 0.55 : 0}
          metalness={0.6}
          roughness={0.5}
        />
      </mesh>
      {/* 누르는 영역. 칸보다 조금 넓고 토스트 높이까지 덮는다. */}
      <mesh
        position={[0, 0.15, 0]}
        onPointerDown={(e) => {
          e.stopPropagation();
          tapOnce(cell);
        }}
        onPointerOver={(e) => {
          // 누른 채 쓸고 지나가면 지나간 칸도 처리한다.
          // 덜 익은 빵은 건너뛴다. 스치기만 해도 성급함으로 남으면 억울하다.
          if (e.buttons & 1 && !isCooking(cell)) tapOnce(cell);
        }}
      >
        <boxGeometry args={[CELL_SIZE + 0.07, 0.3, CELL_SIZE + 0.07]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {toast && <ToastOnGrill toast={toast} />}
      {/* 이 칸의 키. 칸 왼쪽 위 구석에 작게 적는다. */}
      {keys && <KeyLabel letter={CELL_KEYS[cell]} />}
    </group>
  );
}

/** 글자 하나를 그린 작은 그림. 빵에 가리지 않게 항상 맨 위에 그린다. */
function KeyLabel({ letter }: { letter: string }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.beginPath();
    ctx.roundRect(4, 4, 56, 56, 12);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.font = "bold 38px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(letter, 32, 35);
    const made = new CanvasTexture(canvas);
    made.colorSpace = SRGBColorSpace;
    return made;
  }, [letter]);

  return (
    <sprite position={[-CELL_SIZE / 2 + 0.12, 0.05, -CELL_SIZE / 2 + 0.12]} scale={0.17} renderOrder={10}>
      <spriteMaterial map={texture} depthTest={false} depthWrite={false} toneMapped={false} />
    </sprite>
  );
}

// 식빵 모형의 원래 색에 곱하는 색. 1보다 크면 밝아지고 작으면 어두워진다.
const PALE = new Color(1.35, 1.3, 1.2);
const LIGHT_GOLD = new Color(1.1, 1.0, 0.85);
const GOLD = new Color(0.95, 0.8, 0.6);
const DARK = new Color(0.4, 0.26, 0.16);
const BURNT = new Color(0.1, 0.08, 0.07);

const BAR_RAW = new Color("#f4efe6");
const BAR_DONE = new Color("#4ade80");
const BAR_DANGER = new Color("#ef4444");

const RING_WAIT = new Color("#f4efe6");
const RING_FLIP = new Color("#22c55e");
const RING_PACK = new Color("#fbbf24");
/** 고리가 줄어들기 시작하는 크기 (빵에 닿을 때가 1) */
const RING_START = 1.7;

const BAR_WIDTH = 0.78;
const FLIP_TICKS = 8;
const DROP_TICKS = 5;

function ToastOnGrill({ toast }: { toast: Toast }) {
  const body = useRef<Group>(null);
  const bread = useRef<MeshStandardMaterial>(null);
  const fill = useRef<Mesh>(null);
  const fillMaterial = useRef<MeshStandardMaterial>(null);
  const smoke = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  const ringMaterial = useRef<MeshStandardMaterial>(null);

  const limits = COOK_TICKS[toast.side];

  useFrame(({ clock }) => {
    const elapsed = Math.max(smoothTick() - toast.sideStartedAt, 0);
    const burnt = elapsed >= limits.burnAt;
    const done = elapsed >= limits.doneAt;
    const overcook = Math.min(Math.max((elapsed - limits.doneAt) / (limits.burnAt - limits.doneAt), 0), 1);

    if (bread.current) {
      const color = bread.current.color;
      if (burnt) color.copy(BURNT);
      else if (toast.side === 1) {
        if (!done) color.lerpColors(PALE, LIGHT_GOLD, elapsed / limits.doneAt);
        else color.lerpColors(LIGHT_GOLD, DARK, overcook ** 1.6);
      } else {
        // 뒤집으면 구워진 면이 위로 온다.
        color.lerpColors(GOLD, DARK, overcook ** 1.6);
      }
    }

    if (body.current) {
      if (toast.side === 2 && elapsed < FLIP_TICKS) {
        const t = elapsed / FLIP_TICKS;
        body.current.rotation.x = Math.PI * (1 - t);
        body.current.position.y = Math.sin(Math.PI * t) * 0.5;
        body.current.scale.setScalar(1);
      } else if (toast.side === 1 && elapsed < DROP_TICKS) {
        const t = elapsed / DROP_TICKS;
        body.current.rotation.x = 0;
        body.current.position.y = (1 - t) * 0.3;
        body.current.scale.setScalar(0.8 + 0.2 * t);
      } else {
        body.current.rotation.x = 0;
        body.current.position.y = 0;
        body.current.scale.setScalar(1);
      }
    }

    // 타이밍 고리. 밖에서 줄어들어 빵에 닿는 순간이 익는 순간이다.
    // 닿으면 색이 바뀌어 "지금 누르면 된다"를 알린다: 초록은 뒤집기. 금색 고리는 저절로 포장될 때까지 남은 시간이다.
    const tappable = done && !burnt && (toast.side === 1 || toast.sauced);
    if (ring.current && ringMaterial.current) {
      const waiting = toast.side === 1 || toast.sauced;
      ring.current.visible = !burnt && waiting;
      const pulse = Math.sin(clock.elapsedTime * 10);
      const shrink = Math.min(elapsed / limits.doneAt, 1);
      ring.current.scale.setScalar(done ? 1 + 0.04 * pulse : RING_START - (RING_START - 1) * shrink);
      const color = overcook > 0.6 ? BAR_DANGER : !done ? RING_WAIT : toast.side === 1 ? RING_FLIP : RING_PACK;
      ringMaterial.current.color.copy(color);
      ringMaterial.current.emissive.copy(color);
      ringMaterial.current.emissiveIntensity = done ? 1.1 + 0.5 * pulse : 0.5;
      ringMaterial.current.opacity = done ? 1 : 0.35 + 0.5 * shrink;
    }
    // 누를 때가 된 빵은 들썩인다.
    if (body.current && tappable && elapsed > FLIP_TICKS) {
      body.current.position.y = Math.abs(Math.sin(clock.elapsedTime * 7)) * 0.06;
    }

    if (fill.current && fillMaterial.current) {
      const amount = Math.min(elapsed / limits.burnAt, 1);
      fill.current.scale.x = Math.max(amount, 0.001);
      fill.current.position.x = (-BAR_WIDTH * (1 - amount)) / 2;
      const danger = burnt || overcook > 0.6;
      const blink = danger && !burnt ? 0.6 + 0.4 * Math.sin(clock.elapsedTime * 16) : 1;
      fillMaterial.current.color.copy(danger ? BAR_DANGER : done ? BAR_DONE : BAR_RAW);
      fillMaterial.current.emissive.copy(fillMaterial.current.color);
      fillMaterial.current.emissiveIntensity = 0.7 * blink;
    }

    if (smoke.current) {
      smoke.current.visible = burnt;
      if (burnt) {
        smoke.current.children.forEach((puff, i) => {
          const t = (clock.elapsedTime * 0.7 + i / 3) % 1;
          puff.position.set(Math.sin(i * 2.1 + t * 3) * 0.12, 0.15 + t * 0.9, Math.cos(i * 1.7) * 0.1);
          puff.scale.setScalar(0.5 + t * 0.9);
          ((puff as Mesh).material as MeshStandardMaterial).opacity = 0.45 * (1 - t);
        });
      }
    }
  });

  const layers = toast.toppings.map((topping, i) => ({
    topping,
    y: toast.toppings.slice(0, i).reduce((sum, below) => sum + TOPPING_HEIGHT[below], BREAD_HEIGHT),
  }));
  const stack = toast.toppings.reduce((sum, topping) => sum + TOPPING_HEIGHT[topping], BREAD_HEIGHT);

  return (
    <group>
      <group ref={body}>
<BreadSlice materialRef={bread} />
        {layers.map(({ topping, y }) => (
          <group key={topping} position={[0, y, 0]}>
            <Pop>
              <ToppingPiece topping={topping} />
            </Pop>
          </group>
        ))}
        {toast.sauced && (
          <group position={[0, stack, 0]}>
            <Pop>
              <Sauce />
            </Pop>
          </group>
        )}
      </group>

      {/* 익은 정도. 왼쪽에서 차오르고, 눈금을 넘으면 익은 것, 끝까지 차면 탄 것이다. */}
      <group position={[0, 0.012, CELL_SIZE / 2 - 0.07]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh>
          <planeGeometry args={[BAR_WIDTH + 0.04, 0.14]} />
          <meshBasicMaterial color="#0c0c0d" />
        </mesh>
        <mesh ref={fill} position={[0, 0, 0.002]}>
          <planeGeometry args={[BAR_WIDTH, 0.1]} />
          <meshStandardMaterial ref={fillMaterial} color="#f4efe6" />
        </mesh>
        <mesh position={[-BAR_WIDTH / 2 + (BAR_WIDTH * limits.doneAt) / limits.burnAt, 0, 0.004]}>
          <planeGeometry args={[0.025, 0.14]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>

      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.53, 0.64, 4, 1, Math.PI / 4]} />
        <meshStandardMaterial ref={ringMaterial} color="#f4efe6" transparent depthWrite={false} />
      </mesh>

      <group ref={smoke} visible={false}>
        {[0, 1, 2].map((i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.14, 10, 8]} />
            <meshStandardMaterial color="#8b8b8b" transparent opacity={0.4} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
