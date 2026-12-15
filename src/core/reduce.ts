// 게임 상태를 한 틱씩, 입력 한 건씩 진행시키는 순수 함수.
// 상태를 고치지 않고 새 상태와 그때 일어난 일(events)을 돌려준다.

import { randInt, seedRng } from "./rng";
import {
  CELL_COUNT,
  COOK_TICKS,
  DEFAULT_DIFFICULTY,
  ORDER_RULES,
  RUN_TICKS,
  TIMING_TICKS,
  intervalAt,
  menuById,
  patienceAt,
  scoreFor,
  streakBonusFor,
  timingFor,
  unlockedMenus,
} from "./rules";
import type { CookState, Difficulty, GameEvent, GameState, Order, RejectReason, StepResult, Toast, Tool, Topping } from "./types";

export function cookState(toast: Toast, tick: number): CookState {
  const elapsed = tick - toast.sideStartedAt;
  const limits = COOK_TICKS[toast.side];
  if (elapsed >= limits.burnAt) return "burnt";
  if (elapsed >= limits.doneAt) return "done";
  return "raw";
}

export function createGame(seed: number, difficulty: Difficulty = DEFAULT_DIFFICULTY): GameState {
  const initial: GameState = {
    seed: seed >>> 0,
    difficulty,
    tick: 0,
    rng: seedRng(seed),
    over: false,
    cells: Array.from({ length: CELL_COUNT }, () => null),
    orders: [],
    nextOrderAt: 0,
    nextOrderId: 1,
    score: 0,
    served: 0,
    combo: 0,
    maxCombo: 0,
    missed: 0,
  };
  // 0틱의 첫 주문을 넣는다.
  return settle(initial, []).state;
}

/** 한 틱 진행한다. */
export function step(state: GameState): StepResult {
  if (state.over) return { state, events: [] };
  return settle({ ...state, tick: state.tick + 1 }, []);
}

/** 지정한 틱까지 진행한다. 이미 지났으면 그대로 돌려준다. */
export function advanceTo(state: GameState, tick: number): StepResult {
  let current = state;
  const events: GameEvent[] = [];
  while (!current.over && current.tick < tick) {
    const result = step(current);
    current = result.state;
    events.push(...result.events);
  }
  return { state: current, events };
}

/** 현재 틱에 일어나야 할 일을 처리한다: 종료, 주문 만료, 탐, 새 주문. */
function settle(state: GameState, events: GameEvent[]): StepResult {
  const tick = state.tick;

  if (tick >= RUN_TICKS) {
    events.push({ type: "over" });
    return { state: { ...state, tick: RUN_TICKS, over: true }, events };
  }

  let { combo, missed, rng, nextOrderAt, nextOrderId } = state;

  const orders: Order[] = [];
  for (const order of state.orders) {
    if (order.expiresAt <= tick) {
      events.push({ type: "expired", orderId: order.id });
      missed += 1;
      combo = 0;
    } else {
      orders.push(order);
    }
  }

  state.cells.forEach((toast, cell) => {
    if (toast && tick - toast.sideStartedAt === COOK_TICKS[toast.side].burnAt) {
      events.push({ type: "burnt", cell });
      combo = 0;
    }
  });

  // 열린 주문을 모두 내보냈으면 간격을 기다리지 않고 바로 다음 주문이 들어온다.
  if ((tick >= nextOrderAt || orders.length === 0) && orders.length < ORDER_RULES[state.difficulty].maxOpen) {
    const menus = unlockedMenus(tick);
    const pick = randInt(rng, menus.length);
    rng = pick.state;
    const order: Order = {
      id: nextOrderId,
      menuId: menus[pick.value].id,
      spawnedAt: tick,
      expiresAt: tick + patienceAt(tick, state.difficulty),
    };
    orders.push(order);
    events.push({ type: "ordered", order });
    nextOrderId += 1;
    nextOrderAt = tick + intervalAt(tick, state.difficulty);
  }

  return autoPack({ ...state, orders, combo, missed, rng, nextOrderAt, nextOrderId }, events);
}

/**
 * 소스까지 바르고 다 익은 토스트는 맞는 주문이 있으면 누르지 않아도 포장되어 나간다.
 * 맞는 주문이 없으면 철판에 남는다. 나중에 맞는 주문이 오면 그때 나가고, 눌러서 치울 수도 있다.
 */
function autoPack(state: GameState, events: GameEvent[]): StepResult {
  let current = state;
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const toast = current.cells[cell];
    if (!toast || !toast.sauced || cookState(toast, current.tick) !== "done") continue;
    if (!matchingOrder(current, toast)) continue;
    const packed = pack({ ...current, cells: current.cells.map((value, index) => (index === cell ? null : value)) }, cell, toast);
    current = packed.state;
    events.push(...packed.events);
  }
  return { state: current, events };
}

/** 재료 버튼을 고른 채 철판 칸 하나를 누른 입력을 처리한다. */
export function act(state: GameState, cell: number, tool: Tool): StepResult {
  const reject = (reason: RejectReason): StepResult => ({
    state,
    events: [{ type: "rejected", cell, tool, reason }],
  });

  if (state.over) return reject("over");
  if (!Number.isInteger(cell) || cell < 0 || cell >= CELL_COUNT) {
    throw new RangeError(`cell out of range: ${cell}`);
  }

  const toast = state.cells[cell];
  const withCell = (next: Toast | null): GameState => ({
    ...state,
    cells: state.cells.map((value, index) => (index === cell ? next : value)),
  });

  if (tool === "bread") {
    if (toast) return reject("occupied");
    const placed: Toast = { side: 1, sideStartedAt: state.tick, toppings: [], sauced: false, timing: null, rushed: false };
    return { state: withCell(placed), events: [{ type: "placed", cell }] };
  }

  if (!toast) return reject("empty");
  const cooked = cookState(toast, state.tick);

  if (tool === "spatula") {
    if (cooked === "burnt") {
      return { state: withCell(null), events: [{ type: "discarded", cell }] };
    }
    const sinceDone = state.tick - toast.sideStartedAt - COOK_TICKS[toast.side].doneAt;
    if (cooked === "raw") {
      // 첫 면이 익기 한참 전에 누르면 성급했던 것으로 남고 연속 기록이 끊긴다. 마구 두드려서 좋은 판정을 얻지 못하게 한다.
      if (toast.side === 1 && !toast.rushed && -sinceDone > TIMING_TICKS.earlyGrace) {
        return { state: { ...withCell({ ...toast, rushed: true }), combo: 0 }, events: [{ type: "rushed", cell }] };
      }
      return reject("not-ready");
    }
    if (toast.side === 1) {
      const timing = toast.rushed ? "late" : timingFor(sinceDone);
      const flipped: Toast = { ...toast, side: 2, sideStartedAt: state.tick, timing };
      return { state: withCell(flipped), events: [{ type: "flipped", cell, timing }] };
    }
    if (!toast.sauced) return reject("not-sauced");
    return pack(withCell(null), cell, toast);
  }

  if (cooked === "burnt") return reject("burnt");
  if (toast.side === 1) return reject("not-flipped");
  if (toast.sauced) return reject("sauced");

  if (tool === "sauce") {
    // 이미 다 익었으면 소스를 바르는 순간 바로 나간다.
    return autoPack(withCell({ ...toast, sauced: true }), [{ type: "sauced", cell }]);
  }

  const topping: Topping = tool;
  if (toast.toppings.includes(topping)) return reject("duplicate");
  return {
    state: withCell({ ...toast, toppings: [...toast.toppings, topping] }),
    events: [{ type: "topped", cell, topping }],
  };
}

/** 토핑이 같은 주문 중 가장 급한 것 */
function matchingOrder(state: GameState, toast: Toast): Order | undefined {
  return state.orders
    .filter((order) => sameToppings(menuById(order.menuId).toppings, toast.toppings))
    .sort((a, b) => a.expiresAt - b.expiresAt || a.id - b.id)[0];
}

/** 포장한다. 토핑이 같은 주문 중 가장 급한 것에 내보내고, 없으면 버려진다. */
function pack(state: GameState, cell: number, toast: Toast): StepResult {
  const order = matchingOrder(state, toast);

  if (!order) {
    return { state: { ...state, combo: 0 }, events: [{ type: "wasted", cell }] };
  }

  const combo = state.combo + 1;
  const bonus = streakBonusFor(combo);
  const gained =
    scoreFor(order.expiresAt - state.tick, order.expiresAt - order.spawnedAt, state.combo, toast.timing ?? "late") + bonus;
  return {
    state: {
      ...state,
      orders: state.orders.filter((o) => o.id !== order.id),
      score: state.score + gained,
      served: state.served + 1,
      combo,
      maxCombo: Math.max(state.maxCombo, combo),
    },
    events: [{ type: "served", cell, orderId: order.id, gained, combo, bonus }],
  };
}

function sameToppings(a: readonly Topping[], b: readonly Topping[]): boolean {
  return a.length === b.length && a.every((topping) => b.includes(topping));
}
