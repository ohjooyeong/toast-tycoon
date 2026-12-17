// API가 하는 일. 요청 본문과 저장소를 받아 상태 코드와 응답 본문을 돌려준다.
// Next.js를 모른다. src/app/api의 Route Handler가 이 함수들을 부른다.

import { createHash, randomInt, randomUUID } from "node:crypto";
import { isDifficulty } from "@/core/replay";
import { isDistrictCode } from "@/meta/districts";
import { checkNickname } from "@/meta/profile";
import { seasonOf } from "@/meta/season";
import type { Store } from "./store";
import { verifyRun } from "./verify";

export type ApiResult = { status: number; body: Record<string, unknown> };

const fail = (status: number, error: string, detail?: string): ApiResult => ({ status, body: detail ? { error, detail } : { error } });

/** 저장소가 없을 때의 답. 화면은 이 답을 받으면 기록 없이 플레이하게 한다. */
export const NOT_READY: ApiResult = fail(503, "not-ready");

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isId = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f-]{36}$/.test(value);
/** 기기 토큰은 화면이 만든 무작위 문자열이다. 서버에는 해시만 둔다. */
const isToken = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{20,64}$/.test(value);

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * 한 곳(같은 IP)에서 보낼 수 있는 횟수. 휴대폰 데이터는 여러 사람이 IP 하나를 나눠 쓰므로,
 * 커뮤니티에서 한꺼번에 들어와도 걸리지 않게 넉넉하게 둔다. 한 사람이 쉬지 않고 해도 10분에 10판이다.
 */
export const RATE = {
  runs: { windowSeconds: 600, limit: 1000 },
  players: { windowSeconds: 3600, limit: 300 },
} as const;

/**
 * 이 요청을 받아도 되는지. client는 요청을 보낸 곳을 가리키는 값(IP의 해시)이고, 알 수 없으면 제한하지 않는다.
 * 횟수를 세는 데 실패하면 막지 않는다. 제한 기능이 고장 나서 게임이 멈추는 것보다 낫다.
 */
async function allowed(store: Store, kind: keyof typeof RATE, client: string | null, now: number): Promise<boolean> {
  if (!client) return true;
  try {
    return await store.hit(`${kind}:${client}`, RATE[kind].windowSeconds, RATE[kind].limit, now);
  } catch {
    return true;
  }
}

const TOO_MANY: ApiResult = fail(429, "too-many");

/** 요청을 보낸 곳을 가리키는 값. IP 자체는 저장하지 않는다. */
export function clientKey(ip: string | null): string | null {
  return ip ? createHash("sha256").update(`toast-client:${ip}`).digest("hex").slice(0, 32) : null;
}

/** POST /api/players — 닉네임과 동네로 플레이어를 만든다. claimRunId가 있으면 방금 끝낸 판을 이 플레이어의 것으로 한다. */
export async function createPlayer(store: Store, body: unknown, now: number, client: string | null = null): Promise<ApiResult> {
  if (!isRecord(body)) return fail(400, "bad-request");
  const nickname = checkNickname(body.nickname);
  if (!nickname.ok) return fail(400, "bad-nickname", nickname.problem);
  if (!isDistrictCode(body.districtCode)) return fail(400, "bad-district");
  if (!isToken(body.deviceToken)) return fail(400, "bad-device-token");
  if (body.claimRunId !== undefined && !isId(body.claimRunId)) return fail(400, "bad-run-id");
  if (!(await allowed(store, "players", client, now))) return TOO_MANY;

  const id = randomUUID();
  await store.createPlayer({ id, nickname: nickname.nickname, districtCode: body.districtCode, deviceTokenHash: hashToken(body.deviceToken), createdAt: now });
  const claimed = body.claimRunId ? await store.claimRun(body.claimRunId, id) : false;
  return { status: 201, body: { playerId: id, claimed } };
}

/** POST /api/runs — 판을 시작한다. 시드는 서버가 정한다. */
export async function startRun(store: Store, body: unknown, now: number, client: string | null = null): Promise<ApiResult> {
  if (!isRecord(body)) return fail(400, "bad-request");
  if (!isDifficulty(body.difficulty)) return fail(400, "bad-difficulty");
  if (!(await allowed(store, "runs", client, now))) return TOO_MANY;

  let playerId: string | null = null;
  if (body.playerId !== undefined) {
    // 닉네임을 정한 사람의 판이다. 그 기기에서 온 요청인지 확인한다.
    if (!isId(body.playerId) || !isToken(body.deviceToken)) return fail(400, "bad-player");
    const player = await store.getPlayer(body.playerId);
    if (!player || player.deviceTokenHash !== hashToken(body.deviceToken)) return fail(403, "unknown-player");
    playerId = player.id;
  }

  const id = randomUUID();
  const seed = randomInt(0, 2 ** 32);
  await store.createRun({ id, playerId, season: seasonOf(now), seed, difficulty: body.difficulty, startedAt: now, submittedAt: null, status: "started", score: null, served: null, maxCombo: null });
  return { status: 201, body: { runId: id, seed } };
}

/** POST /api/runs/:id — 입력 기록을 받아 다시 돌리고, 나온 점수를 저장한다. */
export async function submitRun(store: Store, id: string, body: unknown, now: number): Promise<ApiResult> {
  if (!isId(id)) return fail(404, "unknown-run");
  if (!isRecord(body)) return fail(400, "bad-request");
  const run = await store.getRun(id);
  if (!run) return fail(404, "unknown-run");
  if (run.status !== "started") return fail(409, "already-submitted");

  const verdict = verifyRun(run, body.inputs, now);
  // 너무 일찍 온 제출은 판을 닫지 않는다. 시계가 어긋난 정상 제출이 조금 뒤에 다시 올 수 있다.
  if (!verdict.ok && verdict.reason === "too-early") return fail(425, "too-early");

  const saved = await store.finishRun(
    id,
    verdict.ok
      ? { submittedAt: now, status: "verified", score: verdict.score, served: verdict.served, maxCombo: verdict.maxCombo }
      : { submittedAt: now, status: "rejected", score: null, served: null, maxCombo: null },
  );
  if (!saved) return fail(409, "already-submitted");
  if (!verdict.ok) return fail(422, verdict.reason, verdict.detail);
  return { status: 200, body: { score: verdict.score, served: verdict.served, maxCombo: verdict.maxCombo, ranked: run.playerId !== null } };
}

export const RANK_LIMIT = 20;
export const RANK_SCOPES = ["national", "local", "district"] as const;
export type RankScope = (typeof RANK_SCOPES)[number];

/**
 * GET /api/rank — 이번 시즌 랭킹. 난이도별로 따로다.
 * - national: 전국 개인 (최고 점수 순)
 * - local: 한 동네 안의 개인 (최고 점수 순). district가 있어야 한다.
 * - district: 동네 대항 (매출 합 순). district를 주면 그 동네의 줄이 상위 밖이어도 함께 온다.
 * playerId를 주면 그 사람의 줄에 me 표시가 붙고, 상위 밖이어도 함께 온다. 플레이어 번호는 응답에 넣지 않는다.
 */
export async function getRank(store: Store, query: URLSearchParams, now: number): Promise<ApiResult> {
  const scope = query.get("scope");
  const difficulty = query.get("difficulty");
  const district = query.get("district");
  const playerId = query.get("playerId");
  if (!RANK_SCOPES.includes(scope as RankScope)) return fail(400, "bad-scope");
  if (!isDifficulty(difficulty)) return fail(400, "bad-difficulty");
  if (district !== null && !isDistrictCode(district)) return fail(400, "bad-district");
  if (playerId !== null && !isId(playerId)) return fail(400, "bad-player");
  if (scope === "local" && district === null) return fail(400, "bad-district");

  const season = seasonOf(now);
  if (scope === "district") {
    const rows = await store.rankDistricts({ season, difficulty, districtCode: district, limit: RANK_LIMIT });
    return { status: 200, body: { season, scope, difficulty, rows: rows.map((row) => ({ rank: row.rank, districtCode: row.districtCode, sales: row.sales, players: row.players, me: row.districtCode === district })) } };
  }
  const rows = await store.rankPlayers({ season, difficulty, districtCode: scope === "local" ? district : null, playerId, limit: RANK_LIMIT });
  return {
    status: 200,
    body: {
      season,
      scope,
      difficulty,
      rows: rows.map((row) => ({ rank: row.rank, nickname: row.nickname, districtCode: row.districtCode, bestScore: row.bestScore, sales: row.sales, plays: row.plays, me: row.playerId === playerId })),
    },
  };
}
