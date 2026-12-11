// 시드와 입력 기록으로 한 판을 처음부터 다시 돌린다.
// 서버는 클라이언트가 보낸 점수를 믿지 않고 이 결과만 저장한다.

import { act, advanceTo, createGame } from "./reduce";
import { CELL_COUNT, DEFAULT_DIFFICULTY, RUN_TICKS } from "./rules";
import { DIFFICULTIES, TOOLS } from "./types";
import type { Difficulty, GameState, InputRecord } from "./types";

/** 한 판에 받아 주는 입력 수의 상한. 사람 손으로는 넘기 어려운 값이다. */
export const MAX_INPUTS = 4000;

export type ReplayResult =
  | { ok: true; score: number; served: number; maxCombo: number; missed: number }
  | { ok: false; reason: string };

function isUint32(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
}

/** 바깥에서 들어온 값이 올바른 입력 기록인지 확인한다. 문제가 있으면 이유를 돌려준다. */
export function validateInputs(inputs: unknown): { ok: true; inputs: InputRecord[] } | { ok: false; reason: string } {
  if (!Array.isArray(inputs)) return { ok: false, reason: "inputs must be an array" };
  if (inputs.length > MAX_INPUTS) return { ok: false, reason: "too many inputs" };

  let lastTick = 0;
  for (let i = 0; i < inputs.length; i++) {
    const record: unknown = inputs[i];
    if (!Array.isArray(record) || record.length !== 3 || !record.every((n) => Number.isInteger(n))) {
      return { ok: false, reason: `input ${i}: must be [tick, cell, tool] integers` };
    }
    const [tick, cell, tool] = record as number[];
    if (tick < 0 || tick >= RUN_TICKS) return { ok: false, reason: `input ${i}: tick out of range` };
    if (tick < lastTick) return { ok: false, reason: `input ${i}: ticks must not go backwards` };
    if (cell < 0 || cell >= CELL_COUNT) return { ok: false, reason: `input ${i}: cell out of range` };
    if (tool < 0 || tool >= TOOLS.length) return { ok: false, reason: `input ${i}: tool out of range` };
    lastTick = tick;
  }
  return { ok: true, inputs: inputs as InputRecord[] };
}

/** 검증된 입력으로 끝까지 돌린 마지막 상태를 돌려준다. */
export function runInputs(seed: number, inputs: readonly InputRecord[], difficulty: Difficulty = DEFAULT_DIFFICULTY): GameState {
  let state = createGame(seed, difficulty);
  for (const [tick, cell, tool] of inputs) {
    state = advanceTo(state, tick).state;
    state = act(state, cell, TOOLS[tool]).state;
  }
  return advanceTo(state, RUN_TICKS).state;
}

export function isDifficulty(value: unknown): value is Difficulty {
  return typeof value === "string" && (DIFFICULTIES as readonly string[]).includes(value);
}

/** 난이도는 시드와 함께 판을 정하는 값이다. 다른 난이도로 다시 돌리면 주문이 달라져 점수가 맞지 않는다. */
export function replay(seed: unknown, inputs: unknown, difficulty: unknown = DEFAULT_DIFFICULTY): ReplayResult {
  if (!isUint32(seed)) return { ok: false, reason: "seed must be a 32-bit unsigned integer" };
  if (!isDifficulty(difficulty)) return { ok: false, reason: "unknown difficulty" };
  const checked = validateInputs(inputs);
  if (!checked.ok) return checked;

  const final = runInputs(seed, checked.inputs, difficulty);
  return { ok: true, score: final.score, served: final.served, maxCombo: final.maxCombo, missed: final.missed };
}
