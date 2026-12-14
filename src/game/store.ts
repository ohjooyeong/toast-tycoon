// 화면이 쓰는 게임 상태. 규칙은 src/core가 계산하고, 여기서는 시계와 입력 기록만 맡는다.

import { create } from "zustand";
import { act, advanceTo, cookState, createGame } from "@/core/reduce";
import { isDifficulty, replay } from "@/core/replay";
import { DEFAULT_DIFFICULTY, RUN_TICKS, TICKS_PER_SECOND } from "@/core/rules";
import { TOOLS } from "@/core/types";
import type { Difficulty, GameEvent, GameState, InputRecord, Order, Tool } from "@/core/types";
import { requestRun, submitRun } from "./api";
import { forgetPlayer, identity, retryRegistration } from "./profile";
import { useReviewBook } from "./reviewBook";
import { pickReview, starsOf } from "./reviews";

export type Phase = "ready" | "playing" | "over";

/**
 * 이번 판의 기록 상태.
 * none: 서버 없이 한 판, sending: 보내는 중, saved: 서버가 확인해 저장함,
 * offline: 서버에 닿지 못함, rejected: 서버가 받아들이지 않음
 */
export type RecordState = "none" | "sending" | "saved" | "offline" | "rejected";

/** 사람이 누르는 재료 버튼. 식빵과 뒤집개는 칸의 상태가 정한다. */
export const INGREDIENTS = ["egg", "cabbage", "ham", "cheese", "bacon", "sauce"] as const;
export type Ingredient = (typeof INGREDIENTS)[number];

/** 재료를 받을 수 있는 토스트인지. 뒤집은 뒤 소스를 바르기 전이고 타지 않은 것. */
function isOpen(game: GameState, cell: number): boolean {
  const toast = game.cells[cell];
  return !!toast && toast.side === 2 && !toast.sauced && cookState(toast, game.tick) !== "burnt";
}

/**
 * 재료 버튼을 누르면 재료가 올라갈 칸.
 * 골라 둔 칸이 재료를 받을 수 있으면 그 칸이고, 아니면 받을 수 있는 다른 칸으로 넘어간다.
 * 그래서 토스트가 하나뿐이면 칸을 고르지 않아도 된다.
 */
export function targetCell(game: GameState, selected: number | null): number | null {
  if (selected !== null && isOpen(game, selected)) return selected;
  const other = game.cells.findIndex((_, cell) => isOpen(game, cell));
  return other === -1 ? null : other;
}

/**
 * 이 칸을 누르면 쓰이는 도구. 빈 칸은 식빵, 뒤집기 전과 소스 뒤와 탄 것은 뒤집개다.
 * 재료를 받을 수 있는 토스트는 누르면 고르기만 하므로 null이다.
 */
export function toolFor(game: GameState, cell: number): "bread" | "spatula" | null {
  if (!game.cells[cell]) return "bread";
  return isOpen(game, cell) ? null : "spatula";
}

type Store = {
  phase: Phase;
  game: GameState;
  /** 골라 둔 칸. 재료 버튼을 누르면 이 칸의 토스트에 올라간다. */
  selected: number | null;
  /** 이번 판의 입력 기록. 판이 끝나면 서버에 보낸다. */
  inputs: InputRecord[];
  /** 서버가 발급한 판 번호. 서버 없이 시작한 판은 null이다. */
  runId: string | null;
  record: RecordState;
  /** 저장된 판이 랭킹에 올라가는지 (닉네임을 정한 사람의 판인지) */
  ranked: boolean;
  /** 지금 판이 연습 판인지. 연습은 시간 제한이 없고 기록도 남지 않는다. */
  practice: boolean;
  /** 연습을 해 봤는지 (건너뛴 것 포함). 안 해 본 사람은 영업 시작을 누르면 연습부터 한다. */
  practiced: boolean;
  /** 연습이 방금 끝나서 "실제 게임하기"를 보여 줄 차례인지 */
  practiceDone: boolean;
  startPractice: () => void;
  /** 연습을 끝낸다. 도중에 건너뛸 때도 쓴다. */
  endPractice: () => void;
  /** 서버에 시드를 요청하는 중 */
  starting: boolean;
  /** 서버에서 시드를 받아 판을 시작한다. 서버가 없으면 기록 없이 시작한다. */
  begin: () => Promise<void>;
  /** 결과 화면에서 로비로 돌아간다. */
  toLobby: () => void;
  /** 이번 판에서 완벽 판정으로 뒤집은 횟수. 결과 화면에만 쓴다. */
  perfects: number;
  /** 이번 판에서 태운 토스트 수와, 맞는 주문이 없어 버려진 토스트 수. 손님 평가에 쓴다. */
  burnts: number;
  wastes: number;
  /** 이번 판에 받은 손님 평가의 번호와, 처음 받은 평가인지 */
  review: string | null;
  reviewIsNew: boolean;
  /** 플레이 중 단계별 안내를 보여 줄지 */
  guide: boolean;
  setGuide: (on: boolean) => void;
  /** 효과음과 진동을 켤지 */
  sound: boolean;
  setSound: (on: boolean) => void;
  /** 다음 판의 난이도. 진행 중인 판의 난이도는 game.difficulty다. */
  difficulty: Difficulty;
  setDifficulty: (difficulty: Difficulty) => void;
  /** 판을 시작한 시각 (performance.now 기준 ms) */
  startedAt: number;
  start: (seed?: number, runId?: string | null) => void;
  /** 시계를 읽어 지나간 틱만큼 진행한다. */
  frame: (now?: number) => void;
  /** 철판 칸을 누른다. 그 칸을 고르고, 칸의 상태에 따라 식빵을 올리거나 뒤집개를 쓴다. */
  tap: (cell: number, now?: number) => void;
  /** 재료 버튼을 누른다. 골라 둔 칸의 토스트에 바로 올라간다. */
  add: (ingredient: Ingredient, now?: number) => void;
};

type Listener = (events: GameEvent[], state: GameState) => void;
const listeners = new Set<Listener>();

/** 규칙에서 일어난 일을 받는다. 손 움직임과 알림에 쓴다. */
export function onGameEvents(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit(events: GameEvent[], state: GameState) {
  if (events.length === 0) return;
  for (const listener of listeners) listener(events, state);
}

function randomSeed(): number {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return buffer[0];
}

const MS_PER_TICK = 1000 / TICKS_PER_SECOND;

const GUIDE_KEY = "toast.guide";
/** 한 판에 이만큼 내보내면 익숙해진 것으로 보고 안내를 끈다. */
const GUIDE_GRADUATE = 5;

function loadGuide(): boolean {
  try {
    return globalThis.localStorage?.getItem(GUIDE_KEY) !== "off";
  } catch {
    return true;
  }
}

function saveGuide(on: boolean) {
  try {
    globalThis.localStorage?.setItem(GUIDE_KEY, on ? "on" : "off");
  } catch {
    // 저장이 막힌 브라우저에서는 이번 방문 동안만 기억한다.
  }
}

const SOUND_KEY = "toast.sound";

function loadFlag(key: string): boolean {
  try {
    return globalThis.localStorage?.getItem(key) !== "off";
  } catch {
    return true;
  }
}

function saveFlag(key: string, on: boolean) {
  try {
    globalThis.localStorage?.setItem(key, on ? "on" : "off");
  } catch {
    // 저장이 막힌 브라우저에서는 이번 방문 동안만 기억한다.
  }
}

const PRACTICED_KEY = "toast.practiced";

/** 연습을 해 봤는지. 이 기능이 생기기 전에 판을 해 본 사람(받은 평가가 있는 사람)도 해 본 것으로 친다. */
function loadPracticed(): boolean {
  try {
    return globalThis.localStorage?.getItem(PRACTICED_KEY) === "done" || useReviewBook.getState().collected.length > 0;
  } catch {
    return false;
  }
}

/** 연습 판의 주문. 계란 토스트를 내보내면 재료가 둘인 야채 토스트가 온다. */
const PRACTICE_MENUS = ["egg", "veggie"] as const;
/** 연습 판에서는 주문이 떠나지 않고 새 주문도 저절로 오지 않는다. */
const NEVER = RUN_TICKS * 1000;
/** 연습 판의 시계가 이만큼 가면 되감는다. 판이 60초에 끝나지 않게 한다. */
const PRACTICE_REWIND = { at: 20 * TICKS_PER_SECOND, by: 10 * TICKS_PER_SECOND };

function practiceOrder(index: number, tick: number): Order {
  return { id: index + 1, menuId: PRACTICE_MENUS[index], spawnedAt: tick, expiresAt: NEVER };
}

const DIFFICULTY_KEY = "toast.difficulty";

function loadDifficulty(): Difficulty {
  try {
    const saved = globalThis.localStorage?.getItem(DIFFICULTY_KEY);
    return isDifficulty(saved) ? saved : DEFAULT_DIFFICULTY;
  } catch {
    return DEFAULT_DIFFICULTY;
  }
}

export const useGame = create<Store>((set, get) => ({
  phase: "ready",
  game: createGame(0, DEFAULT_DIFFICULTY),
  selected: null,
  inputs: [],
  runId: null,
  record: "none",
  ranked: false,
  starting: false,
  practice: false,
  practiced: loadPracticed(),
  practiceDone: false,
  startPractice: () => {
    if (get().phase === "playing") return;
    const base = createGame(1, "easy");
    const game: GameState = { ...base, orders: [practiceOrder(0, 0)], nextOrderAt: NEVER, nextOrderId: PRACTICE_MENUS.length + 1 };
    set({ phase: "playing", practice: true, practiceDone: false, game, selected: null, inputs: [], perfects: 0, burnts: 0, wastes: 0, review: null, reviewIsNew: false, startedAt: performance.now(), runId: null, record: "none", ranked: false });
    emit(
      game.orders.map((order) => ({ type: "ordered", order })),
      game,
    );
  },
  endPractice: () => {
    if (!get().practice) return;
    try {
      globalThis.localStorage?.setItem(PRACTICED_KEY, "done");
    } catch {
      // 저장이 막힌 브라우저에서는 이번 방문 동안만 기억한다.
    }
    set({ phase: "ready", practice: false, practiced: true, practiceDone: true, selected: null });
  },
  begin: async () => {
    if (get().starting || get().phase === "playing") return;
    // 처음 온 사람은 연습부터 한다.
    if (!get().practiced) return get().startPractice();
    set({ starting: true });
    // 서버에 닿지 못해 이 기기에만 저장된 닉네임이 있으면 먼저 등록해 본다.
    await retryRegistration();
    let run = await requestRun(get().difficulty, identity());
    if (run === "unknown-player") {
      // 서버에서 지워진 플레이어다. 같은 닉네임과 동네로 다시 등록하고 한 번 더 요청한다.
      forgetPlayer();
      await retryRegistration();
      run = await requestRun(get().difficulty, identity());
    }
    const issued = run && run !== "unknown-player" ? run : null;
    set({ starting: false });
    get().start(issued?.seed, issued?.runId ?? null);
  },
  toLobby: () => {
    if (get().phase === "over") set({ phase: "ready", selected: null });
  },
  perfects: 0,
  burnts: 0,
  wastes: 0,
  review: null,
  reviewIsNew: false,
  guide: loadGuide(),
  setGuide: (on) => {
    saveGuide(on);
    set({ guide: on });
  },
  sound: loadFlag(SOUND_KEY),
  setSound: (on) => {
    saveFlag(SOUND_KEY, on);
    set({ sound: on });
  },
  difficulty: loadDifficulty(),
  setDifficulty: (difficulty) => {
    try {
      globalThis.localStorage?.setItem(DIFFICULTY_KEY, difficulty);
    } catch {
      // 저장이 막힌 브라우저에서는 이번 방문 동안만 기억한다.
    }
    set({ difficulty });
  },
  startedAt: 0,

  start: (seed = randomSeed(), runId = null) => {
    const game = createGame(seed, get().difficulty);
    set({ phase: "playing", practice: false, practiceDone: false, game, selected: null, inputs: [], perfects: 0, burnts: 0, wastes: 0, review: null, reviewIsNew: false, startedAt: performance.now(), runId, record: "none", ranked: false });
    emit(
      game.orders.map((order) => ({ type: "ordered", order })),
      game,
    );
  },

  frame: (now = performance.now()) => {
    const { phase, game, startedAt, inputs } = get();
    if (phase !== "playing") return;
    if (get().practice) return practiceFrame(now);
    const target = Math.min(Math.floor((now - startedAt) / MS_PER_TICK), RUN_TICKS);
    if (target <= game.tick) return;

    const result = advanceTo(game, target);
    const burnt = result.events.filter((event) => event.type === "burnt").length;
    set({ game: result.state, phase: result.state.over ? "over" : "playing", burnts: get().burnts + burnt });
    emit(result.events, result.state);

    if (result.state.over) {
      // 손님 한 명이 평가를 남긴다. 처음 받은 평가면 도감에 새로 쌓인다.
      const { served, missed, maxCombo, score, difficulty, seed } = result.state;
      const book = useReviewBook.getState();
      const review = pickReview(
        { served, missed, maxCombo, score, difficulty, perfects: get().perfects, burnts: get().burnts, wastes: get().wastes, stars: starsOf(served, missed) },
        seed,
        new Set(book.collected),
      );
      set({ review: review.id, reviewIsNew: book.collect(review.id) });
    }

    if (result.state.over && get().guide && result.state.served >= GUIDE_GRADUATE) get().setGuide(false);

    const { runId } = get();
    if (result.state.over && runId) {
      // 서버가 입력 기록을 다시 돌려 점수를 정한다. 화면의 점수는 보내지 않는다.
      set({ record: "sending" });
      void submitRun(runId, inputs).then((sent) => {
        // 그 사이 다음 판을 시작했으면 지난 판의 결과로 덮지 않는다.
        if (get().runId !== runId) return;
        set(sent.saved ? { record: "saved", ranked: sent.ranked } : { record: sent.reason });
      });
    }

    if (result.state.over && process.env.NODE_ENV !== "production") {
      // 화면에서 진행한 판과 입력 기록을 다시 돌린 결과가 같은지 확인한다.
      const check = replay(result.state.seed, inputs, result.state.difficulty);
      if (!check.ok || check.score !== result.state.score) {
        console.error("replay mismatch", check, result.state.score);
      }
    }
  },

  tap: (cell, now) => {
    get().frame(now);
    const { phase, game } = get();
    if (phase !== "playing") return;
    set({ selected: cell });
    const tool = toolFor(game, cell);
    if (tool) apply(cell, tool);
  },

  add: (ingredient, now) => {
    get().frame(now);
    const { phase, game, selected } = get();
    if (phase !== "playing") return;
    const cell = targetCell(game, selected);
    if (cell === null) return;
    set({ selected: cell });
    apply(cell, ingredient);
  },
}));

const served = (events: GameEvent[]) => events.some((event) => event.type === "served");

/**
 * 연습 판의 시계. 규칙은 그대로 돌리되 한 틱씩 보면서 두 가지를 바꾼다.
 * 주문이 나가면 규칙이 새 주문을 넣기 전에 연습용 다음 주문을 넣고, 시간이 차면 되감아서 판이 끝나지 않게 한다.
 */
function practiceFrame(now: number) {
  const { game, startedAt } = useGame.getState();
  // 마지막 주문까지 내보냈으면 멈춘 채로 끝나기를 기다린다.
  if (game.served >= PRACTICE_MENUS.length) return;
  let state = game;
  let started = startedAt;
  let target = Math.floor((now - started) / MS_PER_TICK);
  if (target <= state.tick) return;
  const events: GameEvent[] = [];
  while (target > state.tick) {
    const result = advanceTo(state, state.tick + 1);
    state = result.state;
    events.push(...result.events);
    if (served(result.events)) {
      if (state.served >= PRACTICE_MENUS.length) break;
      const order = practiceOrder(state.served, state.tick);
      state = { ...state, orders: [order] };
      events.push({ type: "ordered", order });
    }
    if (state.tick >= PRACTICE_REWIND.at) {
      const by = PRACTICE_REWIND.by;
      state = { ...state, tick: state.tick - by, cells: state.cells.map((toast) => (toast ? { ...toast, sideStartedAt: toast.sideStartedAt - by } : toast)) };
      started += by * MS_PER_TICK;
      target -= by;
    }
  }
  useGame.setState({ game: state, startedAt: started });
  emit(events, state);
  if (served(events) && state.served >= PRACTICE_MENUS.length) finishPracticeSoon();
}

/** 연습 판에서 손으로 누른 입력 때문에 주문이 나갔을 때. 다음 주문을 주거나, 다 했으면 연습을 끝낸다. */
function practiceProgress(events: GameEvent[]) {
  if (!useGame.getState().practice || !served(events)) return;
  const { game } = useGame.getState();
  if (game.served >= PRACTICE_MENUS.length) return finishPracticeSoon();
  const order = practiceOrder(game.served, game.tick);
  const next = { ...game, orders: [order] };
  useGame.setState({ game: next });
  emit([{ type: "ordered", order }], next);
}

/** 마지막 주문이 나가는 모습을 보고 넘어간다. */
function finishPracticeSoon() {
  setTimeout(() => useGame.getState().endPractice(), 1100);
}

/** 규칙에 입력 한 건을 넣고, 상태를 바꾼 입력만 기록한다. 거절된 입력은 다시 돌려도 결과에 영향이 없다. */
function apply(cell: number, tool: Tool) {
  const { game, inputs, perfects, wastes } = useGame.getState();
  const result = act(game, cell, tool);
  if (result.state !== game) {
    const perfect = result.events.some((event) => event.type === "flipped" && event.timing === "perfect");
    useGame.setState({
      game: result.state,
      inputs: [...inputs, [game.tick, cell, TOOLS.indexOf(tool)]],
      perfects: perfects + (perfect ? 1 : 0),
      wastes: wastes + result.events.filter((event) => event.type === "wasted").length,
    });
  }
  emit(result.events, result.state);
  practiceProgress(result.events);
}

/** 틱 사이를 보간한 현재 시각(틱). 그리기에만 쓴다. */
export function smoothTick(now = performance.now()): number {
  const { phase, game, startedAt } = useGame.getState();
  if (phase !== "playing") return game.tick;
  return Math.min((now - startedAt) / MS_PER_TICK, RUN_TICKS);
}
