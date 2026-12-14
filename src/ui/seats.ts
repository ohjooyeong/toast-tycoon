// 주문서와 손님이 함께 쓰는 자리. 주문은 한 번 놓인 칸을 끝까지 지키고, 옆 주문이 나가도 당겨 앉지 않는다.
// 나가거나 놓친 주문은 바로 사라지지 않고 잠깐 그 칸에 남는다 (도장 찍힌 주문서, 돌아서는 손님).

import { create } from "zustand";
import type { Order } from "@/core/types";
import { onGameEvents } from "@/game/store";

/** compact는 그 칸에 새 주문이 바로 들어온 경우다. 새 주문서를 가리지 않게 도장만 작게 찍는다. */
export type Ghost = { key: number; order: Order; slot: number; outcome: "served" | "expired"; gained: number; compact: boolean };
export const GHOST_MS = 850;

type Seats = {
  /** 주문 번호 → 칸 (0~2) */
  placed: Readonly<Record<number, number>>;
  ghosts: readonly Ghost[];
};

export const useSeats = create<Seats>(() => ({ placed: {}, ghosts: [] }));

let ghostKey = 0;

/** 게임 화면이 뜰 때 한 번 붙인다. */
export function attachSeats(): () => void {
  /** 칸마다 놓인 주문 */
  const seats: (Order | null)[] = [null, null, null];
  /** 칸마다 지난 주문이 남아 있는 시각 */
  const stampedUntil = [0, 0, 0];
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const setGhosts = (change: (list: readonly Ghost[]) => readonly Ghost[]) => useSeats.setState((s) => ({ ghosts: change(s.ghosts) }));

  const off = onGameEvents((events) => {
    const added: Ghost[] = [];
    const cleared: number[] = [];
    let moved = false;
    for (const event of events) {
      if (event.type === "ordered") {
        // 1번 주문은 새 판의 첫 주문이다. 지난 판(건너뛴 연습 포함)의 자리를 비운다.
        if (event.order.id === 1) seats.fill(null);
        if (seats.some((order) => order?.id === event.order.id)) continue;
        const now = performance.now();
        // 빈 칸 중 지난 주문이 남아 있지 않은 칸에 먼저 놓는다. 그런 칸이 없으면 도장을 작게 줄이고 놓는다.
        const free = seats.flatMap((order, slot) => (order ? [] : [slot]));
        const slot = free.find((index) => stampedUntil[index] <= now) ?? free[0];
        if (slot === undefined) continue;
        if (stampedUntil[slot] > now) {
          stampedUntil[slot] = 0;
          cleared.push(slot);
        }
        seats[slot] = event.order;
        moved = true;
      } else if (event.type === "over") {
        seats.fill(null);
        moved = true;
      } else if (event.type === "served" || event.type === "expired") {
        const slot = seats.findIndex((order) => order?.id === event.orderId);
        if (slot < 0) continue;
        const order = seats[slot]!;
        seats[slot] = null;
        stampedUntil[slot] = performance.now() + GHOST_MS;
        moved = true;
        added.push({ key: (ghostKey += 1), order, slot, outcome: event.type, gained: event.type === "served" ? event.gained : 0, compact: false });
      }
    }
    if (moved) useSeats.setState({ placed: Object.fromEntries(seats.flatMap((order, slot) => (order ? [[order.id, slot]] : []))) });
    const shrink = (ghost: Ghost) => (cleared.includes(ghost.slot) ? { ...ghost, compact: true } : ghost);
    if (cleared.length > 0) setGhosts((list) => list.map(shrink));
    if (added.length === 0) return;
    // 같은 순간에 나가고 들어온 칸이면 처음부터 작은 도장으로 찍는다.
    const fresh = added.map(shrink);
    setGhosts((list) => [...list, ...fresh]);
    const timer = setTimeout(() => {
      timers.delete(timer);
      setGhosts((list) => list.filter((ghost) => !fresh.some((one) => one.key === ghost.key)));
    }, GHOST_MS);
    timers.add(timer);
  });

  return () => {
    off();
    timers.forEach(clearTimeout);
    useSeats.setState({ placed: {}, ghosts: [] });
  };
}
