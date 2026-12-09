// 게임 규칙 상수. README의 "게임 규칙" 표와 같은 값이다.
// 프로토타입 기준이며 영상 관찰과 플레이 테스트 뒤 조정한다.

import type { Menu } from "./types";

export const RUN_SECONDS = 60;

export const GRID = { cols: 4, rows: 2 } as const;

export const COOK = {
  firstSide: { doneAt: 2.0, burnAt: 6.0 },
  secondSide: { doneAt: 1.5, burnAt: 9.0 },
} as const;

export const ORDERS = {
  maxOpen: 3,
  patience: { start: 20, end: 13 },
  interval: { start: 3.2, end: 2.0 },
} as const;

export const SCORE = {
  base: 100,
  maxTimeBonus: 50,
  comboStep: 0.1,
  maxMultiplier: 2,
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

/** 판이 진행될수록 start에서 end로 줄어드는 값을 틱으로 돌려준다. */
function ramp(range: { start: number; end: number }, tick: number): number {
  const from = toTicks(range.start);
  const to = toTicks(range.end);
  const t = Math.min(Math.max(tick, 0), RUN_TICKS);
  return from + Math.trunc(((to - from) * t) / RUN_TICKS);
}

/** 이 틱에 들어온 주문이 기다려 주는 시간 */
export function patienceAt(tick: number): number {
  return ramp(ORDERS.patience, tick);
}

/** 이 틱에 주문이 들어온 뒤 다음 주문까지의 간격 */
export function intervalAt(tick: number): number {
  return ramp(ORDERS.interval, tick);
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
 * 한 건의 점수. 기본 점수에 남은 시간 비율만큼 보너스를 더하고 콤보 배수를 곱한다.
 * combo는 이 주문 직전까지 연속으로 내보낸 수.
 */
export function scoreFor(remaining: number, patience: number, combo: number): number {
  const bonus = Math.floor((SCORE.maxTimeBonus * Math.max(remaining, 0)) / patience);
  const maxSteps = Math.round((SCORE.maxMultiplier - 1) / SCORE.comboStep);
  const steps = Math.min(combo, maxSteps);
  const stepsPerOne = Math.round(1 / SCORE.comboStep);
  return Math.round(((SCORE.base + bonus) * (stepsPerOne + steps)) / stepsPerOne);
}
