// 시드 난수 (mulberry32). 상태는 32비트 정수 하나이고, 같은 시드는 어디서나 같은 수열을 낸다.

export type Rng = { value: number; state: number };

export function seedRng(seed: number): number {
  return seed >>> 0;
}

/** 0 이상 2^32 미만의 정수와 다음 상태를 돌려준다. */
export function nextRng(state: number): Rng {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: (t ^ (t >>> 14)) >>> 0, state: next };
}

/** 0 이상 n 미만의 정수 */
export function randInt(state: number, n: number): Rng {
  const r = nextRng(state);
  return { value: Math.floor((r.value / 0x100000000) * n), state: r.state };
}
