// 제출된 판을 검증한다. 클라이언트가 보낸 점수는 받지 않고, 입력 기록을 다시 돌려 나온 점수만 쓴다.

import { replay } from "@/core/replay";
import { RUN_SECONDS } from "@/core/rules";
import type { Difficulty } from "@/core/types";

export const SUBMIT_WINDOW = {
  /** 판은 60초다. 시작을 발급받고 이보다 일찍 제출하면 끝까지 한 판이 아니다. 시계 오차로 1초를 봐준다. */
  minSeconds: RUN_SECONDS - 1,
  /**
   * 끝난 뒤 15초까지만 받는다. 느린 통신과 다시 보내기를 위한 여유다.
   * 넉넉하게 두면 게임 시계를 늦춰 천천히 한 판이 통과한다. 15초면 늦춰 봐야 1.25배다.
   */
  maxSeconds: RUN_SECONDS + 15,
} as const;

export type Verdict =
  | { ok: true; score: number; served: number; maxCombo: number; missed: number }
  | { ok: false; reason: "too-early" | "too-late" | "bad-inputs"; detail?: string };

export function verifyRun(run: { seed: number; difficulty: Difficulty; startedAt: number }, inputs: unknown, now: number): Verdict {
  const elapsed = (now - run.startedAt) / 1000;
  if (elapsed < SUBMIT_WINDOW.minSeconds) return { ok: false, reason: "too-early" };
  if (elapsed > SUBMIT_WINDOW.maxSeconds) return { ok: false, reason: "too-late" };

  const result = replay(run.seed, inputs, run.difficulty);
  if (!result.ok) return { ok: false, reason: "bad-inputs", detail: result.reason };
  return result;
}
