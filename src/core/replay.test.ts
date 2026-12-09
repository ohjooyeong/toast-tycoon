import { describe, expect, it } from "vitest";
import { MAX_INPUTS, replay, validateInputs } from "./replay";
import { RUN_TICKS } from "./rules";
import { playWithBot } from "./testing";

describe("다시 돌리기", () => {
  it("기록한 입력을 다시 돌리면 실제로 한 판과 같은 결과가 나온다", () => {
    for (const seed of [1, 2, 3, 2026, 0xffffffff]) {
      const { final, inputs } = playWithBot(seed);
      expect(replay(seed, inputs)).toEqual({
        ok: true,
        score: final.score,
        served: final.served,
        maxCombo: final.maxCombo,
        missed: final.missed,
      });
    }
  });

  it("입력 기록이 JSON을 거쳐도 결과가 같다", () => {
    const { inputs } = playWithBot(7);
    expect(replay(7, JSON.parse(JSON.stringify(inputs)))).toEqual(replay(7, inputs));
  });

  it("같은 입력이라도 시드가 다르면 결과가 달라진다", () => {
    const { inputs } = playWithBot(11);
    const original = replay(11, inputs);
    const others = [12, 13, 14, 15].map((seed) => replay(seed, inputs));
    expect(others.some((result) => JSON.stringify(result) !== JSON.stringify(original))).toBe(true);
  });

  it("입력이 없으면 0점이고 주문은 모두 놓친다", () => {
    const result = replay(1, []);
    expect(result).toMatchObject({ ok: true, score: 0, served: 0, maxCombo: 0 });
    expect(result.ok && result.missed).toBeGreaterThan(0);
  });

  it("자동 플레이어가 주문을 꾸준히 내보낼 수 있다", () => {
    const { final } = playWithBot(1);
    expect(final.served).toBeGreaterThanOrEqual(10);
    expect(final.score).toBeGreaterThan(final.served * 100);
  });
});

describe("입력 검증", () => {
  it("시드는 32비트 부호 없는 정수여야 한다", () => {
    for (const seed of [-1, 1.5, 0x100000000, "1", null, undefined, NaN]) {
      expect(replay(seed, [])).toMatchObject({ ok: false });
    }
  });

  it("형식이 틀린 입력을 거절한다", () => {
    const bad: unknown[] = [
      "not an array",
      [[0, 0]],
      [[0, 0, 0, 0]],
      [[0.5, 0, 0]],
      [["0", 0, 0]],
      [[-1, 0, 0]],
      [[RUN_TICKS, 0, 0]],
      [[0, 8, 0]],
      [[0, -1, 0]],
      [[0, 0, 8]],
      [[0, 0, -1]],
      [[10, 0, 0], [9, 1, 0]],
      [null],
    ];
    for (const inputs of bad) {
      expect(validateInputs(inputs), JSON.stringify(inputs)).toMatchObject({ ok: false });
      expect(replay(1, inputs)).toMatchObject({ ok: false });
    }
  });

  it("같은 틱의 입력 여러 건은 받는다", () => {
    expect(validateInputs([[0, 0, 0], [0, 1, 0], [0, 2, 0]])).toMatchObject({ ok: true });
  });

  it("입력이 너무 많으면 거절한다", () => {
    const inputs = Array.from({ length: MAX_INPUTS + 1 }, () => [0, 0, 0]);
    expect(validateInputs(inputs)).toMatchObject({ ok: false, reason: "too many inputs" });
  });
});
