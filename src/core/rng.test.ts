import { describe, expect, it } from "vitest";
import { nextRng, randInt, seedRng } from "./rng";

function take(seed: number, count: number): number[] {
  let state = seedRng(seed);
  const values: number[] = [];
  for (let i = 0; i < count; i++) {
    const r = nextRng(state);
    values.push(r.value);
    state = r.state;
  }
  return values;
}

describe("rng", () => {
  it("시드 1의 수열이 고정되어 있다", () => {
    // 이 값이 바뀌면 이미 저장된 입력 기록을 다시 돌릴 수 없다.
    expect(take(1, 5)).toEqual([2693262067, 11749833, 2265367787, 4213581821, 4159151403]);
  });

  it("같은 시드는 같은 수열을, 다른 시드는 다른 수열을 낸다", () => {
    expect(take(42, 20)).toEqual(take(42, 20));
    expect(take(42, 20)).not.toEqual(take(43, 20));
  });

  it("값은 32비트 부호 없는 정수다", () => {
    for (const value of take(7, 200)) {
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(0xffffffff);
    }
  });

  it("randInt는 범위 안의 정수를 고르게 낸다", () => {
    let state = seedRng(2026);
    const counts = [0, 0, 0, 0, 0];
    for (let i = 0; i < 5000; i++) {
      const r = randInt(state, 5);
      counts[r.value] += 1;
      state = r.state;
    }
    expect(counts.reduce((a, b) => a + b)).toBe(5000);
    for (const count of counts) {
      expect(count).toBeGreaterThan(850);
      expect(count).toBeLessThan(1150);
    }
  });
});
