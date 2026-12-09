import { describe, expect, it } from "vitest";
import { act, advanceTo, cookState, createGame, step } from "./reduce";
import { COOK_TICKS, MENUS, ORDERS, RUN_TICKS, menuById, patienceAt, scoreFor, toTicks } from "./rules";
import type { GameEvent, GameState, Tool } from "./types";

/** 입력을 차례로 넣고 마지막 상태와 모든 이벤트를 돌려준다. */
function press(state: GameState, cell: number, ...tools: Tool[]) {
  const events: GameEvent[] = [];
  let current = state;
  for (const tool of tools) {
    const result = act(current, cell, tool);
    current = result.state;
    events.push(...result.events);
  }
  return { state: current, events };
}

/** 0번 칸에서 첫 주문에 맞는 토스트를 만들어 포장 직전까지 간다. */
function cookFirstOrder(seed: number) {
  let state = createGame(seed);
  const order = state.orders[0];
  state = press(state, 0, "bread").state;
  state = advanceTo(state, COOK_TICKS[1].doneAt).state;
  state = press(state, 0, "spatula", ...menuById(order.menuId).toppings, "sauce").state;
  state = advanceTo(state, state.tick + COOK_TICKS[2].doneAt).state;
  return { state, order };
}

describe("시작", () => {
  it("0틱에 첫 주문이 들어와 있고 철판은 비어 있다", () => {
    const state = createGame(1);
    expect(state.tick).toBe(0);
    expect(state.orders).toHaveLength(1);
    expect(state.cells.every((cell) => cell === null)).toBe(true);
    expect(state.orders[0].expiresAt).toBe(patienceAt(0));
  });

  it("처음에는 0초에 등장하는 메뉴만 나온다", () => {
    const early = MENUS.filter((m) => m.unlockAt === 0).map((m) => m.id);
    for (let seed = 0; seed < 50; seed++) {
      expect(early).toContain(createGame(seed).orders[0].menuId);
    }
  });
});

describe("굽기", () => {
  it("빈 칸에만 빵을 깔 수 있다", () => {
    const first = press(createGame(1), 0, "bread");
    expect(first.events).toEqual([{ type: "placed", cell: 0 }]);
    const second = press(first.state, 0, "bread");
    expect(second.events[0]).toMatchObject({ type: "rejected", reason: "occupied" });
    expect(second.state).toBe(first.state);
  });

  it("익기 전에는 뒤집을 수 없고, 익으면 뒤집힌다", () => {
    let state = press(createGame(1), 0, "bread").state;
    state = advanceTo(state, COOK_TICKS[1].doneAt - 1).state;
    expect(cookState(state.cells[0]!, state.tick)).toBe("raw");
    expect(press(state, 0, "spatula").events[0]).toMatchObject({ type: "rejected", reason: "not-ready" });

    state = step(state).state;
    const flipped = press(state, 0, "spatula");
    expect(flipped.events).toEqual([{ type: "flipped", cell: 0 }]);
    expect(flipped.state.cells[0]).toMatchObject({ side: 2, sideStartedAt: state.tick });
  });

  it("뒤집기 전에는 토핑과 소스를 올릴 수 없다", () => {
    const state = press(createGame(1), 0, "bread").state;
    expect(press(state, 0, "egg").events[0]).toMatchObject({ type: "rejected", reason: "not-flipped" });
    expect(press(state, 0, "sauce").events[0]).toMatchObject({ type: "rejected", reason: "not-flipped" });
  });

  it("늦으면 타고, 타면 콤보가 끊기며 뒤집개로 버릴 수만 있다", () => {
    let state: GameState = { ...press(createGame(1), 0, "bread").state, combo: 3 };
    const result = advanceTo(state, COOK_TICKS[1].burnAt);
    state = result.state;
    expect(result.events).toContainEqual({ type: "burnt", cell: 0 });
    expect(state.combo).toBe(0);
    expect(cookState(state.cells[0]!, state.tick)).toBe("burnt");
    expect(press(state, 0, "egg").events[0]).toMatchObject({ type: "rejected", reason: "burnt" });

    const discarded = press(state, 0, "spatula");
    expect(discarded.events).toEqual([{ type: "discarded", cell: 0 }]);
    expect(discarded.state.cells[0]).toBeNull();
  });

  it("같은 토핑은 두 번 올라가지 않고, 소스를 바른 뒤에는 토핑을 못 올린다", () => {
    let state = press(createGame(1), 0, "bread").state;
    state = advanceTo(state, COOK_TICKS[1].doneAt).state;
    state = press(state, 0, "spatula", "egg").state;
    expect(press(state, 0, "egg").events[0]).toMatchObject({ type: "rejected", reason: "duplicate" });
    state = press(state, 0, "sauce").state;
    expect(press(state, 0, "ham").events[0]).toMatchObject({ type: "rejected", reason: "sauced" });
    expect(state.cells[0]).toMatchObject({ toppings: ["egg"], sauced: true });
  });
});

describe("포장과 점수", () => {
  it("소스를 바르고 뒷면이 익어야 포장된다", () => {
    let state = press(createGame(1), 0, "bread").state;
    state = advanceTo(state, COOK_TICKS[1].doneAt).state;
    state = press(state, 0, "spatula", "egg").state;
    expect(press(state, 0, "spatula").events[0]).toMatchObject({ type: "rejected", reason: "not-ready" });
    state = advanceTo(state, state.tick + COOK_TICKS[2].doneAt).state;
    expect(press(state, 0, "spatula").events[0]).toMatchObject({ type: "rejected", reason: "not-sauced" });
  });

  it("주문과 맞으면 점수를 얻고 주문이 사라진다", () => {
    const { state, order } = cookFirstOrder(1);
    const result = press(state, 0, "spatula");
    const expected = scoreFor(order.expiresAt - state.tick, order.expiresAt - order.spawnedAt, 0);

    expect(result.events).toEqual([{ type: "served", cell: 0, orderId: order.id, gained: expected, combo: 1 }]);
    expect(result.state.score).toBe(expected);
    expect(result.state.served).toBe(1);
    expect(result.state.maxCombo).toBe(1);
    expect(result.state.cells[0]).toBeNull();
    expect(result.state.orders.some((o) => o.id === order.id)).toBe(false);
    expect(expected).toBeGreaterThan(100);
    expect(expected).toBeLessThanOrEqual(150);
  });

  it("토핑 순서는 상관없다", () => {
    let state = createGame(1);
    const order = state.orders[0];
    const reversed = [...menuById(order.menuId).toppings].reverse();
    state = press(state, 0, "bread").state;
    state = advanceTo(state, COOK_TICKS[1].doneAt).state;
    state = press(state, 0, "spatula", ...reversed, "sauce").state;
    state = advanceTo(state, state.tick + COOK_TICKS[2].doneAt).state;
    expect(press(state, 0, "spatula").events[0]).toMatchObject({ type: "served", orderId: order.id });
  });

  it("맞는 주문이 없으면 버려지고 콤보가 끊긴다", () => {
    let state: GameState = { ...createGame(1), orders: [], nextOrderAt: RUN_TICKS, combo: 4 };
    state = press(state, 0, "bread").state;
    state = advanceTo(state, COOK_TICKS[1].doneAt).state;
    state = press(state, 0, "spatula", "sauce").state;
    state = advanceTo(state, state.tick + COOK_TICKS[2].doneAt).state;
    const result = press(state, 0, "spatula");
    expect(result.events).toEqual([{ type: "wasted", cell: 0 }]);
    expect(result.state).toMatchObject({ combo: 0, score: 0, served: 0 });
    expect(result.state.cells[0]).toBeNull();
  });

  it("같은 메뉴 주문이 여럿이면 더 급한 주문부터 나간다", () => {
    const base = createGame(1);
    const orders = [
      { id: 10, menuId: "egg", spawnedAt: 0, expiresAt: 500 },
      { id: 11, menuId: "egg", spawnedAt: 0, expiresAt: 300 },
    ];
    let state: GameState = { ...base, orders, nextOrderAt: RUN_TICKS };
    state = press(state, 0, "bread").state;
    state = advanceTo(state, COOK_TICKS[1].doneAt).state;
    state = press(state, 0, "spatula", "egg", "sauce").state;
    state = advanceTo(state, state.tick + COOK_TICKS[2].doneAt).state;
    expect(press(state, 0, "spatula").events[0]).toMatchObject({ type: "served", orderId: 11 });
  });

  it("점수는 100점에 시간 보너스 최대 50점, 콤보당 10%로 최대 2배다", () => {
    expect(scoreFor(0, 600, 0)).toBe(100);
    expect(scoreFor(600, 600, 0)).toBe(150);
    expect(scoreFor(300, 600, 0)).toBe(125);
    expect(scoreFor(0, 600, 1)).toBe(110);
    expect(scoreFor(0, 600, 5)).toBe(150);
    expect(scoreFor(0, 600, 10)).toBe(200);
    expect(scoreFor(0, 600, 25)).toBe(200);
    expect(scoreFor(600, 600, 10)).toBe(300);
  });
});

describe("주문", () => {
  it("동시에 최대 3건까지만 열린다", () => {
    let state = createGame(3);
    let max = 0;
    while (!state.over) {
      state = step(state).state;
      max = Math.max(max, state.orders.length);
    }
    expect(max).toBe(ORDERS.maxOpen);
  });

  it("기다리는 시간이 지나면 주문이 사라지고 콤보가 끊긴다", () => {
    const start: GameState = { ...createGame(1), combo: 2 };
    const order = start.orders[0];
    const before = advanceTo(start, order.expiresAt - 1);
    expect(before.state.orders.some((o) => o.id === order.id)).toBe(true);

    const after = step(before.state);
    expect(after.events).toContainEqual({ type: "expired", orderId: order.id });
    expect(after.state.orders.some((o) => o.id === order.id)).toBe(false);
    expect(after.state.missed).toBe(1);
    expect(after.state.combo).toBe(0);
  });

  it("메뉴는 등장 시점 전에는 주문으로 나오지 않는다", () => {
    for (let seed = 0; seed < 30; seed++) {
      let state = createGame(seed);
      while (!state.over) {
        const result = step(state);
        state = result.state;
        for (const event of result.events) {
          if (event.type !== "ordered") continue;
          expect(toTicks(menuById(event.order.menuId).unlockAt)).toBeLessThanOrEqual(event.order.spawnedAt);
        }
      }
    }
  });

  it("뒤로 갈수록 기다리는 시간이 20초에서 13초로 줄어든다", () => {
    expect(patienceAt(0)).toBe(toTicks(20));
    expect(patienceAt(RUN_TICKS)).toBe(toTicks(13));
    expect(patienceAt(RUN_TICKS / 2)).toBeLessThan(patienceAt(0));
    expect(patienceAt(RUN_TICKS / 2)).toBeGreaterThan(patienceAt(RUN_TICKS));
  });
});

describe("종료", () => {
  it("60초에 끝나고 그 뒤 입력은 받지 않는다", () => {
    const result = advanceTo(createGame(1), RUN_TICKS + 100);
    expect(result.state.over).toBe(true);
    expect(result.state.tick).toBe(RUN_TICKS);
    expect(result.events.filter((e) => e.type === "over")).toHaveLength(1);
    expect(step(result.state).state).toBe(result.state);
    expect(press(result.state, 0, "bread").events[0]).toMatchObject({ type: "rejected", reason: "over" });
  });

  it("상태를 고치지 않고 새 상태를 돌려준다", () => {
    const state = createGame(1);
    const snapshot = JSON.stringify(state);
    press(state, 0, "bread");
    advanceTo(state, 300);
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});
