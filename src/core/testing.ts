// 테스트에서 쓰는 간단한 자동 플레이어. 열린 주문을 보고 한 틱에 할 수 있는 입력을 모두 낸다.

import { act, cookState, createGame, step } from "./reduce";
import { CELL_COUNT, DEFAULT_DIFFICULTY, menuById } from "./rules";
import { TOOLS } from "./types";
import type { Difficulty, GameState, InputRecord, Tool } from "./types";

export type BotRun = { final: GameState; inputs: InputRecord[] };

/** reactionTicks: 할 수 있게 된 뒤 몇 틱 늦게 손이 가는지. 클수록 서툰 플레이어다. */
export function playWithBot(seed: number, reactionTicks = 0, difficulty: Difficulty = DEFAULT_DIFFICULTY): BotRun {
  let state = createGame(seed, difficulty);
  const inputs: InputRecord[] = [];
  /** 칸 번호 → 그 칸의 토스트가 맡은 주문 */
  const assigned = new Map<number, number>();
  let busyUntil = 0;

  const press = (cell: number, tool: Tool) => {
    inputs.push([state.tick, cell, TOOLS.indexOf(tool)]);
    state = act(state, cell, tool).state;
  };

  while (!state.over) {
    if (state.tick >= busyUntil) {
      const before = inputs.length;
      const openIds = new Set(state.orders.map((order) => order.id));

      for (let cell = 0; cell < CELL_COUNT; cell++) {
        const toast = state.cells[cell];
        if (!toast) {
          assigned.delete(cell);
          continue;
        }
        const cooked = cookState(toast, state.tick);
        if (cooked === "burnt") {
          press(cell, "spatula");
          assigned.delete(cell);
          continue;
        }
        if (toast.side === 1) {
          if (cooked === "done") press(cell, "spatula");
          continue;
        }
        const orderId = assigned.get(cell);
        const order = state.orders.find((o) => o.id === orderId);
        if (!order) {
          // 맡은 주문이 사라졌다. 다른 주문으로 돌리거나 소스를 발라 치운다.
          const free = state.orders.find((o) => ![...assigned.values()].includes(o.id));
          if (free && toast.toppings.every((t) => menuById(free.menuId).toppings.includes(t)) && !toast.sauced) {
            assigned.set(cell, free.id);
          } else if (!toast.sauced) {
            press(cell, "sauce");
          } else if (cooked === "done") {
            press(cell, "spatula");
            assigned.delete(cell);
          }
          continue;
        }
        const missing = menuById(order.menuId).toppings.filter((t) => !toast.toppings.includes(t));
        if (missing.length > 0) {
          for (const topping of missing) press(cell, topping);
          continue;
        }
        if (!toast.sauced) {
          press(cell, "sauce");
          continue;
        }
        if (cooked === "done") {
          press(cell, "spatula");
          assigned.delete(cell);
        }
      }

      // 아직 아무 토스트도 맡지 않은 주문마다 빵을 한 장 깐다.
      for (const order of state.orders) {
        if ([...assigned.values()].includes(order.id)) continue;
        const cell = state.cells.findIndex((value, index) => value === null && !assigned.has(index));
        if (cell === -1) break;
        press(cell, "bread");
        assigned.set(cell, order.id);
      }

      for (const [cell, orderId] of assigned) {
        if (!openIds.has(orderId) && !state.cells[cell]) assigned.delete(cell);
      }
      if (inputs.length > before) busyUntil = state.tick + reactionTicks;
    }
    state = step(state).state;
  }

  return { final: state, inputs };
}
