// 게임 코어의 타입. 화면 라이브러리와 무관하다.

export type Topping = "egg" | "cabbage" | "ham" | "cheese" | "bacon";

/** 재료 버튼 8개. 입력 기록에는 이 배열의 순번이 들어간다. 순서를 바꾸면 기존 기록이 깨진다. */
export const TOOLS = ["bread", "egg", "cabbage", "ham", "cheese", "bacon", "sauce", "spatula"] as const;
export type Tool = (typeof TOOLS)[number];

export type Menu = {
  id: string;
  name: string;
  toppings: readonly Topping[];
  /** 등장 시점(초) */
  unlockAt: number;
};

export type CookState = "raw" | "done" | "burnt";

/** 뒤집은 타이밍의 판정. 익는 순간에 가까울수록 좋다. */
export type Timing = "perfect" | "good" | "late";

export type Toast = {
  /** 1: 첫 면을 굽는 중, 2: 뒤집은 뒤 */
  side: 1 | 2;
  /** 지금 면을 굽기 시작한 틱 */
  sideStartedAt: number;
  toppings: readonly Topping[];
  sauced: boolean;
  /** 뒤집을 때 받은 판정. 뒤집기 전에는 null */
  timing: Timing | null;
  /** 익기 전에 성급하게 누른 적이 있는지. 있으면 판정은 late가 된다 */
  rushed: boolean;
};

export type Order = {
  id: number;
  menuId: string;
  spawnedAt: number;
  expiresAt: number;
};

/** 난이도. 주문이 들어오는 속도와 기다려 주는 시간이 달라진다. 랭킹은 난이도별로 따로 매긴다. */
export const DIFFICULTIES = ["easy", "normal", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export type GameState = {
  seed: number;
  difficulty: Difficulty;
  tick: number;
  rng: number;
  over: boolean;
  cells: readonly (Toast | null)[];
  orders: readonly Order[];
  nextOrderAt: number;
  nextOrderId: number;
  score: number;
  served: number;
  combo: number;
  maxCombo: number;
  /** 시간 안에 못 내보낸 주문 수 */
  missed: number;
};

export type RejectReason =
  | "over"
  | "occupied"
  | "empty"
  | "burnt"
  | "not-flipped"
  | "not-ready"
  | "not-sauced"
  | "sauced"
  | "duplicate";

export type GameEvent =
  | { type: "ordered"; order: Order }
  | { type: "expired"; orderId: number }
  | { type: "burnt"; cell: number }
  | { type: "placed"; cell: number }
  | { type: "flipped"; cell: number; timing: Timing }
  | { type: "rushed"; cell: number }
  | { type: "topped"; cell: number; topping: Topping }
  | { type: "sauced"; cell: number }
  /** gained는 연속 보너스(bonus)를 포함한 점수, combo는 이 주문까지의 연속 기록 */
  | { type: "served"; cell: number; orderId: number; gained: number; combo: number; bonus: number }
  | { type: "wasted"; cell: number }
  | { type: "discarded"; cell: number }
  | { type: "rejected"; cell: number; tool: Tool; reason: RejectReason }
  | { type: "over" };

export type StepResult = { state: GameState; events: GameEvent[] };

/** 입력 한 건: [틱, 칸, 재료 순번] */
export type InputRecord = readonly [tick: number, cell: number, tool: number];
