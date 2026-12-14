// 서버와 주고받는 것. 서버가 없거나 느리면 null을 돌려주고, 게임은 기록 없이 그대로 된다.

import type { Difficulty, InputRecord } from "@/core/types";

async function post(path: string, body: unknown, timeoutMs: number): Promise<{ status: number; body: Record<string, unknown> } | null> {
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return { status: response.status, body: (await response.json()) as Record<string, unknown> };
  } catch {
    return null;
  }
}

export type Identity = { playerId: string; deviceToken: string };

/**
 * 판을 시작한다고 알리고 시드를 받는다. 오래 기다리게 하지 않는다.
 * 서버가 이 플레이어를 모르면 "unknown-player"를 돌려준다 (서버에서 지워진 경우).
 */
export async function requestRun(difficulty: Difficulty, identity: Identity | null): Promise<{ runId: string; seed: number } | "unknown-player" | null> {
  const result = await post("/api/runs", { difficulty, ...identity }, 2500);
  if (result?.status === 403) return "unknown-player";
  if (result?.status !== 201) return null;
  const { runId, seed } = result.body;
  return typeof runId === "string" && typeof seed === "number" ? { runId, seed } : null;
}

export type SubmitResult = { saved: true; score: number; ranked: boolean } | { saved: false; reason: "offline" | "rejected" };

/** 끝난 판의 입력 기록을 보낸다. 서버가 다시 돌려 점수를 정한다. */
export async function submitRun(runId: string, inputs: readonly InputRecord[]): Promise<SubmitResult> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const result = await post(`/api/runs/${runId}`, { inputs }, 8000);
    // 서버 시계로 아직 60초가 안 됐다는 답이면 조금 뒤에 다시 보낸다.
    if (result?.status === 425) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      continue;
    }
    if (!result || result.status >= 500) return { saved: false, reason: "offline" };
    if (result.status !== 200) return { saved: false, reason: "rejected" };
    return { saved: true, score: Number(result.body.score), ranked: result.body.ranked === true };
  }
  return { saved: false, reason: "offline" };
}

export type RegisterResult = { ok: true; playerId: string; claimed: boolean } | { ok: false; reason: "offline" | "not-ready" | "busy" | "rejected"; detail?: string };

/** 닉네임과 동네를 등록한다. claimRunId를 주면 방금 끝낸 판이 이 이름으로 올라간다. */
export async function registerPlayer(nickname: string, districtCode: string, deviceToken: string, claimRunId: string | null): Promise<RegisterResult> {
  const result = await post("/api/players", { nickname, districtCode, deviceToken, ...(claimRunId ? { claimRunId } : {}) }, 8000);
  if (!result) return { ok: false, reason: "offline" };
  if (result.status === 503) return { ok: false, reason: "not-ready" };
  if (result.status === 429) return { ok: false, reason: "busy" };
  if (result.status !== 201 || typeof result.body.playerId !== "string") return { ok: false, reason: "rejected", detail: String(result.body.detail ?? result.body.error ?? "") };
  return { ok: true, playerId: result.body.playerId, claimed: result.body.claimed === true };
}

export type RankScope = "national" | "local" | "district";
export type RankRow = {
  rank: number;
  /** 개인 순위에서는 닉네임, 동네 대항에서는 비어 있다 */
  nickname: string | null;
  districtCode: string;
  /** 개인 순위는 최고 점수, 동네 대항은 매출 합 */
  score: number;
  /** 개인 순위는 그 사람의 매출 합, 동네 대항은 참여한 사람 수 */
  detail: number;
  me: boolean;
};
export type RankResult = { ok: true; season: string; rows: RankRow[] } | { ok: false; reason: "offline" | "not-ready" };

/** 이번 시즌 랭킹을 읽는다. */
export async function fetchRank(scope: RankScope, difficulty: Difficulty, districtCode: string | null, playerId: string | null): Promise<RankResult> {
  const query = new URLSearchParams({ scope, difficulty });
  if (districtCode) query.set("district", districtCode);
  if (playerId) query.set("playerId", playerId);
  try {
    const response = await fetch(`/api/rank?${query}`, { signal: AbortSignal.timeout(8000) });
    if (response.status === 503) return { ok: false, reason: "not-ready" };
    if (!response.ok) return { ok: false, reason: "offline" };
    const body = (await response.json()) as { season: string; rows: Record<string, unknown>[] };
    return {
      ok: true,
      season: body.season,
      rows: body.rows.map((row) => ({
        rank: Number(row.rank),
        nickname: typeof row.nickname === "string" ? row.nickname : null,
        districtCode: String(row.districtCode),
        score: Number(scope === "district" ? row.sales : row.bestScore),
        detail: Number(scope === "district" ? row.players : row.sales),
        me: row.me === true,
      })),
    };
  } catch {
    return { ok: false, reason: "offline" };
  }
}
