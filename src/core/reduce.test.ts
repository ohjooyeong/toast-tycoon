import { describe, expect, it } from "vitest";
import { act, advanceTo, cookState, createGame, step } from "./reduce";
import {
  COOK_TICKS,
  MENUS,
  ORDER_RULES,
  RUN_TICKS,
  SCORE,
  TIMING_TICKS,
  menuById,
  patienceAt,
  scoreFor,
  streakBonusFor,
  toTicks,
} from "./rules";
import { replay } from "./replay";
import { playWithBot } from "./testing";
import { DIFFICULTIES } from "./types";
import type { Difficulty, GameEvent, GameState, Tool } from "./types";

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

/** 0번 칸에서 첫 주문에 맞는 토스트를 만들어 다 익기 한 틱 전까지 간다. 다음 틱에 저절로 포장된다. */
function cookFirstOrder(seed: number) {
  let state = createGame(seed);
  const order = state.orders[0];
  state = press(state, 0, "bread").state;
  state = advanceTo(state, COOK_TICKS[1].doneAt).state;
  state = press(state, 0, "spatula", ...menuById(order.menuId).toppings, "sauce").state;
  state = advanceTo(state, state.tick + COOK_TICKS[2].doneAt - 1).state;
  return { state, order };
}

describe("시작", () => {
  it("0틱에 첫 주문이 들어와 있고 철판은 비어 있다", () => {
    const state = createGame(1);
    expect(state.tick).toBe(0);
    expect(state.orders).toHaveLength(1);
    expect(state.cells.every((cell) => cell === null)).toBe(true);
    expect(state.orders[0].expiresAt).toBe(patienceAt(0, state.difficulty));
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
    expect(flipped.events).toEqual([{ type: "flipped", cell: 0, timing: "perfect" }]);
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

  it("소스까지 바르고 다 익으면 누르지 않아도 나가고, 점수를 얻고 주문이 사라진다", () => {
    const { state, order } = cookFirstOrder(1);
    expect(state.cells[0]).not.toBeNull();
    const result = step(state);
    // cookFirstOrder는 익자마자 뒤집으므로 판정은 perfect다.
    const expected = scoreFor(order.expiresAt - result.state.tick, order.expiresAt - order.spawnedAt, 0, "perfect");

    expect(result.events).toEqual([{ type: "served", cell: 0, orderId: order.id, gained: expected, combo: 1, bonus: 0 }]);
    expect(result.state.score).toBe(expected);
    expect(result.state.served).toBe(1);
    expect(result.state.maxCombo).toBe(1);
    expect(result.state.cells[0]).toBeNull();
    expect(result.state.orders.some((o) => o.id === order.id)).toBe(false);
    expect(expected).toBeGreaterThan(100);
    expect(expected).toBeLessThanOrEqual(100 + SCORE.maxTimeBonus + SCORE.timingBonus.perfect);
  });

  it("토핑 순서는 상관없다", () => {
    let state = createGame(1);
    const order = state.orders[0];
    const reversed = [...menuById(order.menuId).toppings].reverse();
    state = press(state, 0, "bread").state;
    state = advanceTo(state, COOK_TICKS[1].doneAt).state;
    state = press(state, 0, "spatula", ...reversed, "sauce").state;
    const result = advanceTo(state, state.tick + COOK_TICKS[2].doneAt);
    expect(result.events).toContainEqual(expect.objectContaining({ type: "served", orderId: order.id }));
  });

  it("이미 다 익은 뒤에 소스를 바르면 그 자리에서 나간다", () => {
    let state = createGame(1);
    const order = state.orders[0];
    state = press(state, 0, "bread").state;
    state = advanceTo(state, COOK_TICKS[1].doneAt).state;
    state = press(state, 0, "spatula", ...menuById(order.menuId).toppings).state;
    state = advanceTo(state, state.tick + COOK_TICKS[2].doneAt + 5).state;
    const result = press(state, 0, "sauce");
    expect(result.events.map((event) => event.type)).toEqual(["sauced", "served"]);
    expect(result.state.cells[0]).toBeNull();
  });

  it("맞는 주문이 없으면 철판에 남았다가 맞는 주문이 오면 나간다", () => {
    // 맞지 않는 주문 하나를 열어 둔다. 주문이 하나도 없으면 바로 새 주문이 들어오기 때문이다.
    const other = { id: 40, menuId: "ham-cheese", spawnedAt: 0, expiresAt: RUN_TICKS };
    let state: GameState = { ...createGame(1), orders: [other], nextOrderAt: RUN_TICKS };
    state = press(state, 0, "bread").state;
    state = advanceTo(state, COOK_TICKS[1].doneAt).state;
    state = press(state, 0, "spatula", "egg", "sauce").state;
    state = advanceTo(state, state.tick + COOK_TICKS[2].doneAt + 10).state;
    expect(state.cells[0]).not.toBeNull();
    expect(state.served).toBe(0);

    const arrived: GameState = { ...state, orders: [other, { id: 50, menuId: "egg", spawnedAt: state.tick, expiresAt: state.tick + 300 }] };
    const result = step(arrived);
    expect(result.events).toContainEqual(expect.objectContaining({ type: "served", orderId: 50 }));
  });

  it("맞는 주문이 없는 토스트를 눌러 치우면 버려지고 콤보가 끊긴다", () => {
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
    const result = advanceTo(state, state.tick + COOK_TICKS[2].doneAt);
    expect(result.events).toContainEqual(expect.objectContaining({ type: "served", orderId: 11 }));
    expect(result.state.orders.map((o) => o.id)).toEqual([10]);
  });

  it("점수는 100점에 시간 보너스 최대 100점, 콤보당 10%로 최대 3배다", () => {
    expect(scoreFor(0, 600, 0)).toBe(100);
    expect(scoreFor(600, 600, 0)).toBe(200);
    expect(scoreFor(300, 600, 0)).toBe(150);
    expect(scoreFor(0, 600, 1)).toBe(110);
    expect(scoreFor(0, 600, 5)).toBe(150);
    expect(scoreFor(0, 600, 10)).toBe(200);
    expect(scoreFor(0, 600, 20)).toBe(300);
    expect(scoreFor(0, 600, 35)).toBe(300);
    expect(scoreFor(600, 600, 10)).toBe(400);
  });

  it("5연속마다 연속 보너스를 받고, 이어 갈수록 커진다", () => {
    expect(streakBonusFor(1)).toBe(0);
    expect(streakBonusFor(4)).toBe(0);
    expect(streakBonusFor(5)).toBe(150);
    expect(streakBonusFor(10)).toBe(300);
    expect(streakBonusFor(15)).toBe(450);

    // 4연속인 상태에서 한 건을 더 내보내면 그 점수에 보너스가 붙는다.
    let game = createGame(7);
    const order = game.orders[0];
    game = act(game, 0, "bread").state;
    game = advanceTo(game, COOK_TICKS[1].doneAt).state;
    game = act(game, 0, "spatula").state;
    for (const topping of menuById(order.menuId).toppings) game = act(game, 0, topping).state;
    game = advanceTo(game, game.tick + COOK_TICKS[2].doneAt).state;
    const result = act({ ...game, combo: 4 }, 0, "sauce");
    const served = result.events.find((event) => event.type === "served");
    expect(served).toMatchObject({ combo: 5, bonus: 150 });
    const plain = scoreFor(order.expiresAt - game.tick, order.expiresAt - order.spawnedAt, 4, "perfect");
    expect(served).toMatchObject({ gained: plain + 150 });
  });
});

describe("주문", () => {
  it("동시에 열리는 주문 수는 난이도가 정한 상한을 넘지 않는다", () => {
    for (const difficulty of DIFFICULTIES) {
      let state = createGame(3, difficulty);
      let max = 0;
      while (!state.over) {
        state = step(state).state;
        max = Math.max(max, state.orders.length);
      }
      expect(max).toBe(ORDER_RULES[difficulty].maxOpen);
    }
  });

  it("열린 주문을 모두 내보내면 간격을 기다리지 않고 바로 다음 주문이 들어온다", () => {
    const { state } = cookFirstOrder(1);
    // 첫 주문 하나만 열려 있게 하고 다음 주문은 한참 뒤로 미룬다.
    const only: GameState = { ...state, orders: state.orders.slice(0, 1), nextOrderAt: RUN_TICKS };
    const served = step(only);
    expect(served.events.some((event) => event.type === "served")).toBe(true);
    expect(served.state.orders).toHaveLength(0);

    const next = step(served.state);
    expect(next.events.some((event) => event.type === "ordered")).toBe(true);
    expect(next.state.orders).toHaveLength(1);
  });

  it("쉬운 난이도일수록 한 판에 들어오는 주문이 적고 오래 기다려 준다", () => {
    const count = (difficulty: Difficulty) => {
      let state = createGame(5, difficulty);
      while (!state.over) state = step(state).state;
      return state.nextOrderId - 1;
    };
    expect(count("easy")).toBeLessThan(count("normal"));
    expect(count("normal")).toBeLessThan(count("hard"));
    expect(patienceAt(0, "easy")).toBeGreaterThan(patienceAt(0, "normal"));
    expect(patienceAt(0, "normal")).toBeGreaterThan(patienceAt(0, "hard"));
  });

  it("난이도가 다르면 같은 시드와 입력이라도 다른 판이다", () => {
    const { inputs, final } = playWithBot(9, 0, "hard");
    expect(replay(9, inputs, "hard")).toMatchObject({ ok: true, score: final.score });
    expect(replay(9, inputs, "easy")).not.toMatchObject({ score: final.score });
    expect(replay(9, inputs, "impossible")).toMatchObject({ ok: false });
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

  it("어려움에서는 뒤로 갈수록 기다리는 시간이 13초에서 9초로 줄어든다", () => {
    expect(patienceAt(0, "hard")).toBe(toTicks(13));
    expect(patienceAt(RUN_TICKS, "hard")).toBe(toTicks(9));
    expect(patienceAt(RUN_TICKS / 2, "hard")).toBeLessThan(patienceAt(0, "hard"));
    expect(patienceAt(RUN_TICKS / 2, "hard")).toBeGreaterThan(patienceAt(RUN_TICKS, "hard"));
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

describe("뒤집기 판정", () => {
  /** 식빵을 올리고, 익은 뒤 late틱 지나 뒤집는다. */
  const flipAfter = (late: number) => {
    let state = press(createGame(1), 0, "bread").state;
    state = advanceTo(state, state.tick + COOK_TICKS[1].doneAt + late).state;
    return press(state, 0, "spatula");
  };

  it("익은 순간에 가까울수록 좋은 판정을 받는다", () => {
    expect(flipAfter(0).events).toEqual([{ type: "flipped", cell: 0, timing: "perfect" }]);
    expect(flipAfter(TIMING_TICKS.perfect).state.cells[0]?.timing).toBe("perfect");
    expect(flipAfter(TIMING_TICKS.perfect + 1).state.cells[0]?.timing).toBe("good");
    expect(flipAfter(TIMING_TICKS.good).state.cells[0]?.timing).toBe("good");
    expect(flipAfter(TIMING_TICKS.good + 1).state.cells[0]?.timing).toBe("late");
  });

  it("익기 한참 전에 누르면 성급함으로 남아 판정이 late가 된다", () => {
    let state = press(createGame(1), 0, "bread").state;
    state = advanceTo(state, state.tick + 10).state;
    const early = press(state, 0, "spatula");
    expect(early.events).toEqual([{ type: "rushed", cell: 0 }]);
    expect(early.state.cells[0]).toMatchObject({ side: 1, rushed: true });

    // 두 번째부터는 그냥 거절된다.
    expect(press(early.state, 0, "spatula").events[0]).toMatchObject({ type: "rejected", reason: "not-ready" });

    // 성급하게 누르면 연속 기록이 끊긴다. 거절된 누름은 끊지 않는다.
    const streak = press({ ...state, combo: 7 }, 0, "spatula");
    expect(streak.state.combo).toBe(0);
    expect(press({ ...streak.state, combo: 3 }, 0, "spatula").state.combo).toBe(3);

    state = advanceTo(early.state, state.cells[0]!.sideStartedAt + COOK_TICKS[1].doneAt).state;
    expect(press(state, 0, "spatula").events).toEqual([{ type: "flipped", cell: 0, timing: "late" }]);
  });

  it("익기 직전의 누름은 성급함으로 치지 않는다", () => {
    let state = press(createGame(1), 0, "bread").state;
    state = advanceTo(state, state.tick + COOK_TICKS[1].doneAt - TIMING_TICKS.earlyGrace).state;
    const result = press(state, 0, "spatula");
    expect(result.events[0]).toMatchObject({ type: "rejected", reason: "not-ready" });
    expect(result.state).toBe(state);
  });

  it("판정 보너스는 콤보 배수 전에 더해진다", () => {
    expect(scoreFor(0, 600, 0, "perfect")).toBe(100 + SCORE.timingBonus.perfect);
    expect(scoreFor(0, 600, 0, "good")).toBe(100 + SCORE.timingBonus.good);
    expect(scoreFor(0, 600, 0, "late")).toBe(100);
    expect(scoreFor(600, 600, 10, "perfect")).toBe((100 + SCORE.maxTimeBonus + SCORE.timingBonus.perfect) * 2);
    expect(scoreFor(600, 600, 20, "perfect")).toBe((100 + SCORE.maxTimeBonus + SCORE.timingBonus.perfect) * 3);
  });
});
