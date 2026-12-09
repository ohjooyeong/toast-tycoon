// 게임 규칙 상수. README의 "게임 규칙" 표와 같은 값이다.
// 프로토타입 기준이며 영상 관찰과 플레이 테스트 뒤 조정한다.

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

export type Topping = "egg" | "cabbage" | "ham" | "cheese" | "bacon";

export type Menu = {
  id: string;
  name: string;
  toppings: readonly Topping[];
  unlockAt: number;
};

export const MENUS: readonly Menu[] = [
  { id: "egg", name: "계란 토스트", toppings: ["egg"], unlockAt: 0 },
  { id: "veggie", name: "야채 토스트", toppings: ["egg", "cabbage"], unlockAt: 0 },
  { id: "ham-cheese", name: "햄치즈", toppings: ["egg", "ham", "cheese"], unlockAt: 0 },
  { id: "bacon-veggie", name: "베이컨 야채", toppings: ["egg", "bacon", "cabbage"], unlockAt: 12 },
  { id: "special", name: "일당백 스페셜", toppings: ["egg", "ham", "bacon", "cheese"], unlockAt: 25 },
];
