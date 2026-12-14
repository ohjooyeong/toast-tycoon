"use client";

// 철판 너머에 서서 기다리는 손님. 주문서 세 칸 바로 아래에 한 명씩 서고, 조리대가 아랫몸을 가린다.
// 주문이 생기면 옆에서 걸어 들어오고, 받으면 웃으며 나가고, 놓치면 화난 얼굴로 돌아선다.

import { useShallow } from "zustand/react/shallow";
import type { Order } from "@/core/types";
import { useGame } from "@/game/store";
import { CustomerBust, moodFor } from "./CustomerFace";
import { useSeats } from "./seats";

const NO_ORDERS: readonly Order[] = [];
const TIMER_STEP = 6;
/** 조리대 뒤로 숨는 길이 (px). 손님이 조리대에 붙어 서 있는 것처럼 보인다. */
const TUCK = 10;

/** height는 무대 위쪽에서 조리대 뒤 모서리까지의 높이 (px) */
export function Customers({ height }: { height: number }) {
  const orders = useGame(useShallow((s) => (s.phase === "ready" ? NO_ORDERS : s.game.orders)));
  const tick = useGame((s) => s.game.tick - (s.game.tick % TIMER_STEP));
  const placed = useSeats((s) => s.placed);
  const ghosts = useSeats((s) => s.ghosts);

  // 자리가 너무 낮으면 얼굴이 잘린다. 그럴 바에는 그리지 않는다.
  if (height < 30) return null;
  // 세 명이 나란히 서도 어깨가 겹치지 않는 크기까지만 키운다.
  const size = Math.min(height + TUCK - 6, 124);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 grid grid-cols-3 gap-2 overflow-hidden px-3" style={{ height: height + TUCK }} aria-hidden>
      {ghosts.map((ghost) => (
        <div
          key={`g${ghost.key}`}
          className={`flex items-end justify-center ${ghost.outcome === "served" ? "customer-out-happy" : "customer-out-angry"}`}
          style={{ gridColumnStart: ghost.slot + 1, gridRowStart: 1, "--walk": walk(ghost.slot) } as React.CSSProperties}
        >
          <CustomerBust seed={ghost.order.id} mood={ghost.outcome === "served" ? "delighted" : "angry"} height={size} />
        </div>
      ))}
      {orders.map((order) => {
        const slot = placed[order.id];
        if (slot === undefined) return null;
        const ratio = Math.max((order.expiresAt - tick) / (order.expiresAt - order.spawnedAt), 0);
        const mood = moodFor(ratio);
        return (
          <div key={order.id} className="customer-in flex items-end justify-center" style={{ gridColumnStart: slot + 1, gridRowStart: 1, "--walk": walk(slot) } as React.CSSProperties}>
            <div className={mood === "angry" ? "customer-fret" : ""}>
              <CustomerBust seed={order.id} mood={mood} height={size} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** 오가는 방향. 오른쪽 칸 손님만 오른쪽에서 온다. */
function walk(slot: number): string {
  return slot === 2 ? "70px" : "-70px";
}
