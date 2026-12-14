import { describe, expect, it } from "vitest";
import { DIFFICULTIES } from "@/core/types";
import { RUN_TICKS } from "@/core/rules";
import { advanceTo, createGame } from "@/core/reduce";
import { playWithBot } from "@/core/testing";
import { REACH, REVIEWS, pickReview, starsOf } from "./reviews";
import type { RunStats } from "./reviews";

const stats = (over: Partial<RunStats> = {}): RunStats => {
  const base = { served: 10, missed: 0, maxCombo: 3, perfects: 2, burnts: 0, wastes: 0, score: 2000, difficulty: "normal" as const, ...over };
  return { ...base, stars: over.stars ?? starsOf(base.served, base.missed) };
};

describe("손님 평가", () => {
  it("서른 가지가 넘고 번호와 손님 이름이 겹치지 않는다", () => {
    expect(REVIEWS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(REVIEWS.map((review) => review.id)).size).toBe(REVIEWS.length);
    expect(new Set(REVIEWS.map((review) => review.name)).size).toBe(REVIEWS.length);
  });

  it("어떤 판이든 나올 평가가 하나는 있다", () => {
    for (const difficulty of DIFFICULTIES)
      for (const served of [0, 1, 5, 12, 22])
        for (const missed of [0, 1, 3, 9])
          for (const burnts of [0, 3, 7]) expect(pickReview(stats({ difficulty, served, missed, burnts }), 7, new Set())).toBeDefined();
  });

  it("아직 못 받은 평가를 먼저 주고, 그중 희귀한 것을 먼저 준다", () => {
    const run = stats({ maxCombo: 15, served: 16 });
    expect(pickReview(run, 0, new Set()).tier).toBe(2);
    // 희귀한 것을 다 받고 나면 그다음 급에서 준다.
    const rare = REVIEWS.filter((review) => review.tier === 2 && review.when(run)).map((review) => review.id);
    expect(rare).toContain("legend");
    const next = pickReview(run, 0, new Set(rare));
    expect(next.tier).toBe(1);
  });

  it("조건이 맞는 것을 다 받았으면 받은 것 중에서 다시 준다", () => {
    const run = stats({ served: 0, missed: 5 });
    const all = new Set(REVIEWS.map((review) => review.id));
    expect(pickReview(run, 3, all).when(run)).toBe(true);
  });

  it("같은 판과 같은 도감이면 늘 같은 평가다", () => {
    expect(pickReview(stats(), 12345, new Set())).toBe(pickReview(stats(), 12345, new Set()));
  });

  // 평가마다 그 평가가 나오는 판을 하나씩 적어 둔다. 조건을 바꾸면 여기도 같이 고친다.
  const WITNESS: Record<string, Partial<RunStats>> = {
    commuter: {},
    event: {},
    regular: {},
    rival: {},
    mom: {},
    lunch10: { missed: 1 },
    student: { missed: 1 },
    honest: { missed: 2 },
    walker: { missed: 2 },
    overtime: { missed: 1 },
    tired: { missed: 3 },
    left: { missed: 4 },
    patience: { missed: 3 },
    retry: { missed: 5 },
    empty: { served: 0, missed: 3, maxCombo: 0, perfects: 0, score: 0 },
    museum: { served: 0, missed: 3, maxCombo: 0, perfects: 0, score: 0 },
    hour: { served: 0, missed: 3, maxCombo: 0, perfects: 0, score: 0 },
    line: { maxCombo: 10 },
    gourmet: { perfects: 10 },
    pale: { served: 5, perfects: 0 },
    smoke: { burnts: 3 },
    pigeon: { wastes: 3 },
    only: { served: 1, maxCombo: 1, perfects: 1, score: 200 },
    group: { served: 2, missed: 6, maxCombo: 2 },
    grandma: { difficulty: "easy" },
    blogger: { served: 16, maxCombo: 16, score: 6000 },
    busy20: { served: 15, maxCombo: 8 },
    allwrong: { served: 0, missed: 3, maxCombo: 0, perfects: 0, score: 0, wastes: 1 },
    legend: { served: 15, maxCombo: 15 },
    professor: { served: 8, perfects: 8 },
    firefighter: { burnts: 6 },
    market: { difficulty: "hard" },
    pd: { difficulty: "hard", served: 22, maxCombo: 22, score: 10000 },
    survivor: { difficulty: "hard", served: 10, missed: 4 },
    inspector: { served: 15, maxCombo: 15 },
    ghost: { served: 0, missed: 3, maxCombo: 0, perfects: 0, score: 0, burnts: 4 },
  };

  it("모든 평가에 그 평가가 나오는 판이 있고, 그 판은 실제로 할 수 있는 범위 안이다", () => {
    for (const review of REVIEWS) {
      const run = stats(WITNESS[review.id]);
      const reach = REACH[run.difficulty];
      expect(review.when(run), review.id).toBe(true);
      expect(run.served, review.id).toBeLessThanOrEqual(reach.served);
      expect(run.score, review.id).toBeLessThanOrEqual(reach.score);
      expect(run.missed, review.id).toBeLessThanOrEqual(reach.missed);
      expect(run.maxCombo, review.id).toBeLessThanOrEqual(run.served);
      // 식빵은 한 번에 여덟 개까지 올라가고 10초면 탄다.
      expect(run.burnts, review.id).toBeLessThanOrEqual(40);
    }
    expect(Object.keys(WITNESS).sort()).toEqual(REVIEWS.map((review) => review.id).sort());
  });

  it("적어 둔 한계는 자동 플레이어와 아무것도 안 한 판에서 실제로 나오는 값이다", () => {
    for (const difficulty of DIFFICULTIES) {
      const best = playWithBot(1, 0, difficulty).final;
      expect([best.served, best.score, best.missed]).toEqual([REACH[difficulty].served, REACH[difficulty].score, 0]);
      expect(advanceTo(createGame(1, difficulty), RUN_TICKS).state.missed).toBe(REACH[difficulty].missed);
    }
  });
});
