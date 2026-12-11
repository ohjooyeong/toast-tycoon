// 게임 규칙 상수. README의 "게임 규칙" 표와 같은 값이다.
// 프로토타입 기준이며 영상 관찰과 플레이 테스트 뒤 조정한다.

import type { Difficulty, Menu, Timing } from "./types";

export const RUN_SECONDS = 60;

export const GRID = { cols: 4, rows: 2 } as const;

export const COOK = {
  firstSide: { doneAt: 2.0, burnAt: 10.0 },
  secondSide: { doneAt: 1.5, burnAt: 15.0 },
} as const;

/**
 * 난이도별 주문 규칙. 한 번에 열려 있는 주문 수, 기다려 주는 시간(초), 다음 주문까지의 간격(초).
 * 시간과 간격은 판이 진행될수록 start에서 end로 줄어든다.
 */
export const ORDER_RULES: Record<Difficulty, { maxOpen: number; patience: { start: number; end: number }; interval: { start: number; end: number } }> = {
  easy: { maxOpen: 2, patience: { start: 30, end: 24 }, interval: { start: 6.0, end: 4.5 } },
  normal: { maxOpen: 3, patience: { start: 20, end: 14 }, interval: { start: 3.8, end: 2.6 } },
  hard: { maxOpen: 3, patience: { start: 13, end: 9 }, interval: { start: 2.6, end: 1.6 } },
};

export const DEFAULT_DIFFICULTY: Difficulty = "normal";

/** 뒤집는 타이밍 판정(초). 익은 뒤 이 시간 안에 뒤집으면 그 판정을 받는다. */
export const TIMING = {
  perfect: 0.3,
  good: 1.0,
  /** 익기 직전 이 시간 안의 누름은 성급함으로 치지 않고 그냥 무시한다 */
  earlyGrace: 0.1,
} as const;

export const SCORE = {
  base: 100,
  maxTimeBonus: 100,
  /** 뒤집기 판정 보너스 */
  timingBonus: { perfect: 40, good: 15, late: 0 },
  comboStep: 0.1,
  maxMultiplier: 3,
  /** 연속으로 이만큼 내보낼 때마다 연속 보너스를 준다 */
  streakEvery: 5,
  /** 연속 보너스. 5연속에 한 번, 10연속에 두 번치, 15연속에 세 번치로 커진다 */
  streakBonus: 150,
} as const;

export const MENUS: readonly Menu[] = [
  { id: "egg", name: "계란 토스트", toppings: ["egg"], unlockAt: 0 },
  { id: "veggie", name: "야채 토스트", toppings: ["egg", "cabbage"], unlockAt: 0 },
  { id: "ham-cheese", name: "햄치즈", toppings: ["egg", "ham", "cheese"], unlockAt: 0 },
  { id: "bacon-veggie", name: "베이컨 야채", toppings: ["egg", "bacon", "cabbage"], unlockAt: 12 },
  { id: "special", name: "일당백 스페셜", toppings: ["egg", "ham", "bacon", "cheese"], unlockAt: 25 },
];

// ---- 틱 단위 값 ----
// 규칙은 정수 틱으로만 계산한다. 그래야 브라우저와 서버가 같은 결과를 낸다.
// 30으로 잡으면 위의 초 단위 값이 모두 정수 틱으로 떨어진다.

export const TICKS_PER_SECOND = 30;
export const RUN_TICKS = RUN_SECONDS * TICKS_PER_SECOND;
export const CELL_COUNT = GRID.cols * GRID.rows;

export function toTicks(seconds: number): number {
  return Math.round(seconds * TICKS_PER_SECOND);
}

export const COOK_TICKS = {
  1: { doneAt: toTicks(COOK.firstSide.doneAt), burnAt: toTicks(COOK.firstSide.burnAt) },
  2: { doneAt: toTicks(COOK.secondSide.doneAt), burnAt: toTicks(COOK.secondSide.burnAt) },
} as const;

export const TIMING_TICKS = {
  perfect: toTicks(TIMING.perfect),
  good: toTicks(TIMING.good),
  earlyGrace: toTicks(TIMING.earlyGrace),
} as const;

/** 익은 뒤 late틱 지나 뒤집었을 때의 판정 */
export function timingFor(late: number): Timing {
  if (late <= TIMING_TICKS.perfect) return "perfect";
  if (late <= TIMING_TICKS.good) return "good";
  return "late";
}

/** 판이 진행될수록 start에서 end로 줄어드는 값을 틱으로 돌려준다. */
function ramp(range: { start: number; end: number }, tick: number): number {
  const from = toTicks(range.start);
  const to = toTicks(range.end);
  const t = Math.min(Math.max(tick, 0), RUN_TICKS);
  return from + Math.trunc(((to - from) * t) / RUN_TICKS);
}

/** 이 틱에 들어온 주문이 기다려 주는 시간 */
export function patienceAt(tick: number, difficulty: Difficulty): number {
  return ramp(ORDER_RULES[difficulty].patience, tick);
}

/** 이 틱에 주문이 들어온 뒤 다음 주문까지의 간격 */
export function intervalAt(tick: number, difficulty: Difficulty): number {
  return ramp(ORDER_RULES[difficulty].interval, tick);
}

/** 이 틱에 주문으로 나올 수 있는 메뉴 */
export function unlockedMenus(tick: number): Menu[] {
  return MENUS.filter((menu) => toTicks(menu.unlockAt) <= tick);
}

export function menuById(id: string): Menu {
  const menu = MENUS.find((m) => m.id === id);
  if (!menu) throw new Error(`unknown menu: ${id}`);
  return menu;
}

/**
 * 한 건의 점수. 기본 점수에 남은 시간 비율만큼의 보너스와 뒤집기 판정 보너스를 더하고 콤보 배수를 곱한다.
 * combo는 이 주문 직전까지 연속으로 내보낸 수.
 */
/** 이 주문으로 연속 기록이 combo가 되었을 때 받는 연속 보너스. 5의 배수가 아니면 0이다. */
export function streakBonusFor(combo: number): number {
  if (combo <= 0 || combo % SCORE.streakEvery !== 0) return 0;
  return SCORE.streakBonus * (combo / SCORE.streakEvery);
}

export function scoreFor(remaining: number, patience: number, combo: number, timing: Timing = "late"): number {
  const bonus = Math.floor((SCORE.maxTimeBonus * Math.max(remaining, 0)) / patience);
  const maxSteps = Math.round((SCORE.maxMultiplier - 1) / SCORE.comboStep);
  const steps = Math.min(combo, maxSteps);
  const stepsPerOne = Math.round(1 / SCORE.comboStep);
  return Math.round(((SCORE.base + bonus + SCORE.timingBonus[timing]) * (stepsPerOne + steps)) / stepsPerOne);
}
