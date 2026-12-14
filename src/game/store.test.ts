import { describe, expect, it } from "vitest";
import { replay } from "@/core/replay";
import { RUN_TICKS, TICKS_PER_SECOND } from "@/core/rules";
import { playWithBot } from "@/core/testing";
import { TOOLS } from "@/core/types";
import type { Tool } from "@/core/types";
import { INGREDIENTS, useGame } from "./store";
import type { Ingredient } from "./store";

const isIngredient = (tool: Tool): tool is Ingredient => (INGREDIENTS as readonly Tool[]).includes(tool);

const MS_PER_TICK = 1000 / TICKS_PER_SECOND;

describe("게임 저장소", () => {
  it("화면에서 진행한 판을 입력 기록으로 다시 돌리면 같은 점수가 나온다", () => {
    const seed = 20261211;
    const bot = playWithBot(seed);
    const { start, add, tap, frame } = useGame.getState();

    start(seed);
    const startedAt = useGame.getState().startedAt;
    for (const [tick, cell, tool] of bot.inputs) {
      // 틱 중간 시각에 눌러도 그 틱의 입력으로 기록된다.
      const at = startedAt + tick * MS_PER_TICK + MS_PER_TICK / 2;
      // 식빵과 뒤집개는 칸의 상태를 보고 저장소가 정한다. 재료는 칸을 골라 두고 버튼을 누른다.
      const wanted = TOOLS[tool];
      tap(cell, at);
      if (isIngredient(wanted)) add(wanted, at);
    }
    frame(startedAt + RUN_TICKS * MS_PER_TICK + 1);

    const { phase, game, inputs } = useGame.getState();
    expect(phase).toBe("over");
    // 칸만 눌러도 자동 플레이어가 도구를 골라 낸 것과 같은 입력이 기록된다.
    expect(inputs).toEqual(bot.inputs);
    expect(game.score).toBe(bot.final.score);
    expect(game.score).toBeGreaterThan(0);
    expect(replay(seed, inputs)).toMatchObject({ ok: true, score: game.score, served: game.served });
  });

  it("상태를 바꾸지 않는 입력은 기록하지 않는다", () => {
    const { start, add, tap } = useGame.getState();
    start(1);
    const startedAt = useGame.getState().startedAt;
    tap(0, startedAt + 100);
    // 익기 전의 첫 누름은 성급함으로 남으므로 기록된다. 판정이 달라지기 때문이다.
    tap(0, startedAt + 200);
    expect(useGame.getState().inputs).toHaveLength(2);
    expect(useGame.getState().game.cells[0]).toMatchObject({ side: 1, rushed: true });
    // 두 번째 누름은 아무것도 바꾸지 않는다.
    tap(0, startedAt + 300);
    expect(useGame.getState().inputs).toHaveLength(2);

    // 익은 뒤 뒤집고, 같은 재료를 두 번 올리면 두 번째는 기록되지 않는다.
    tap(0, startedAt + 2200);
    add("egg", startedAt + 2300);
    add("egg", startedAt + 2400);
    expect(useGame.getState().game.cells[0]).toMatchObject({ side: 2, timing: "late", toppings: ["egg"] });
    expect(useGame.getState().inputs).toHaveLength(4);
  });

  it("재료는 골라 둔 칸에 올라가고, 그 칸이 받을 수 없으면 받을 수 있는 칸으로 간다", () => {
    const { start, add, tap } = useGame.getState();
    start(1);
    const startedAt = useGame.getState().startedAt;
    tap(0, startedAt + 100);
    tap(1, startedAt + 100);
    tap(0, startedAt + 2200);
    tap(1, startedAt + 2200);
    // 마지막에 누른 1번 칸이 골라져 있다.
    add("egg", startedAt + 2300);
    expect(useGame.getState().game.cells[1]?.toppings).toEqual(["egg"]);
    expect(useGame.getState().game.cells[0]?.toppings).toEqual([]);
    // 뒤집은 토스트를 누르면 고르기만 하고 기록은 남지 않는다.
    const before = useGame.getState().inputs.length;
    tap(0, startedAt + 2400);
    expect(useGame.getState().inputs).toHaveLength(before);
    add("egg", startedAt + 2500);
    expect(useGame.getState().game.cells[0]?.toppings).toEqual(["egg"]);
    // 소스를 바른 칸은 더 받을 수 없으니 다음 재료는 1번 칸으로 넘어간다.
    add("sauce", startedAt + 2600);
    add("cabbage", startedAt + 2700);
    expect(useGame.getState().game.cells[1]?.toppings).toEqual(["egg", "cabbage"]);
  });

  it("끝난 뒤에는 입력을 받지 않는다", () => {
    const { start, tap, frame } = useGame.getState();
    start(1);
    const end = useGame.getState().startedAt + RUN_TICKS * MS_PER_TICK + 1;
    frame(end);
    tap(0, end + 10);
    expect(useGame.getState().phase).toBe("over");
    expect(useGame.getState().inputs).toEqual([]);
  });

  it("태운 토스트를 세고, 판이 끝나면 조건에 맞는 손님 평가를 고른다", () => {
    const { start, tap, frame } = useGame.getState();
    start(7);
    const startedAt = useGame.getState().startedAt;
    // 식빵 넷을 올려 두고 끝까지 내버려 둔다.
    for (const cell of [0, 1, 2, 3]) tap(cell, startedAt + 100 + cell * 10);
    frame(startedAt + 30_000);
    expect(useGame.getState().burnts).toBe(4);
    frame(startedAt + RUN_TICKS * MS_PER_TICK + 1);

    const { phase, review, reviewIsNew, game } = useGame.getState();
    expect(phase).toBe("over");
    expect(game.served).toBe(0);
    // 하나도 못 내보내고 넷을 태운 판에만 나오는 희귀 평가다.
    expect(review).toBe("ghost");
    expect(reviewIsNew).toBe(true);
  });
});
