// 서버가 쓰는 저장소. 실제 서비스는 Supabase 구현(supabase-store.ts)을 쓴다.
// 메모리 구현은 키 없이 내 컴퓨터에서 흐름을 확인하는 용도다. 서버리스 환경에서는 메모리가 요청 사이에 남지 않는다.

import type { Difficulty } from "@/core/types";
import { createSupabaseStore } from "./supabase-store";

export type Player = { id: string; nickname: string; districtCode: string; deviceTokenHash: string; createdAt: number };

export type RunStatus = "started" | "verified" | "rejected";

export type Run = {
  id: string;
  playerId: string | null;
  season: string;
  seed: number;
  difficulty: Difficulty;
  startedAt: number;
  submittedAt: number | null;
  status: RunStatus;
  score: number | null;
  served: number | null;
  maxCombo: number | null;
};

/** 개인 순위의 한 줄. 순위는 그 시즌 최고 점수로 정하고, 매출은 그 시즌 점수의 합이다. */
export type PlayerRank = { rank: number; playerId: string; nickname: string; districtCode: string; bestScore: number; sales: number; plays: number };
/** 동네 순위의 한 줄. 순위는 그 동네 사람들의 매출 합으로 정한다. */
export type DistrictRank = { rank: number; districtCode: string; sales: number; players: number };

export type PlayerRankQuery = {
  season: string;
  difficulty: Difficulty;
  /** null이면 전국, 아니면 그 동네 안의 순위 */
  districtCode: string | null;
  /** 상위에 들지 못해도 이 사람의 줄은 함께 돌려준다 */
  playerId: string | null;
  limit: number;
};
export type DistrictRankQuery = { season: string; difficulty: Difficulty; /** 상위에 들지 못해도 이 동네의 줄은 함께 돌려준다 */ districtCode: string | null; limit: number };

/** 점수 높은 순으로 순위를 붙인다. 같은 점수는 같은 순위다. */
function withRank<T>(rows: T[], score: (row: T) => number): (T & { rank: number })[] {
  const sorted = [...rows].sort((a, b) => score(b) - score(a));
  let rank = 0;
  return sorted.map((row, index) => {
    if (index === 0 || score(row) !== score(sorted[index - 1])) rank = index + 1;
    return { ...row, rank };
  });
}

export type Store = {
  createPlayer(player: Player): Promise<void>;
  getPlayer(id: string): Promise<Player | null>;
  createRun(run: Run): Promise<void>;
  getRun(id: string): Promise<Run | null>;
  /**
   * 아직 제출되지 않은 판에만 결과를 적는다. 이미 제출된 판이면 false를 돌려준다.
   * 같은 판을 동시에 두 번 제출해도 한 번만 통과해야 한다.
   */
  finishRun(id: string, result: Pick<Run, "submittedAt" | "status" | "score" | "served" | "maxCombo">): Promise<boolean>;
  /** 주인이 없는 판에만 주인을 적는다. */
  claimRun(id: string, playerId: string): Promise<boolean>;
  /**
   * 횟수 제한. key의 횟수를 하나 올리고, 이번 구간(windowSeconds)에 limit번을 넘지 않았으면 true다.
   * 구간은 시계에 맞춰 끊는다 (10분 구간이면 매시 0분, 10분, 20분…).
   */
  hit(key: string, windowSeconds: number, limit: number, now: number): Promise<boolean>;
  rankPlayers(query: PlayerRankQuery): Promise<PlayerRank[]>;
  rankDistricts(query: DistrictRankQuery): Promise<DistrictRank[]>;
};

export function createMemoryStore(): Store {
  const players = new Map<string, Player>();
  const runs = new Map<string, Run>();
  const hits = new Map<string, number>();
  return {
    async hit(key, windowSeconds, limit, now) {
      const bucket = `${key}:${Math.floor(now / 1000 / windowSeconds)}`;
      const count = (hits.get(bucket) ?? 0) + 1;
      hits.set(bucket, count);
      return count <= limit;
    },
    async createPlayer(player) {
      players.set(player.id, player);
    },
    async getPlayer(id) {
      return players.get(id) ?? null;
    },
    async createRun(run) {
      runs.set(run.id, run);
    },
    async getRun(id) {
      return runs.get(id) ?? null;
    },
    async finishRun(id, result) {
      const run = runs.get(id);
      if (!run || run.status !== "started") return false;
      runs.set(id, { ...run, ...result });
      return true;
    },
    async claimRun(id, playerId) {
      const run = runs.get(id);
      if (!run || run.playerId !== null) return false;
      runs.set(id, { ...run, playerId });
      return true;
    },
    async rankPlayers({ season, difficulty, districtCode, playerId, limit }) {
      const totals = new Map<string, Omit<PlayerRank, "rank">>();
      for (const [run, player] of counted(season, difficulty)) {
        if (districtCode !== null && player.districtCode !== districtCode) continue;
        const total = totals.get(player.id) ?? { playerId: player.id, nickname: player.nickname, districtCode: player.districtCode, bestScore: 0, sales: 0, plays: 0 };
        totals.set(player.id, { ...total, bestScore: Math.max(total.bestScore, run.score ?? 0), sales: total.sales + (run.score ?? 0), plays: total.plays + 1 });
      }
      return withRank([...totals.values()], (row) => row.bestScore)
        .filter((row) => row.rank <= limit || row.playerId === playerId)
        .sort((a, b) => a.rank - b.rank || b.sales - a.sales || a.nickname.localeCompare(b.nickname));
    },
    async rankDistricts({ season, difficulty, districtCode, limit }) {
      const totals = new Map<string, { districtCode: string; sales: number; ids: Set<string> }>();
      for (const [run, player] of counted(season, difficulty)) {
        const total = totals.get(player.districtCode) ?? { districtCode: player.districtCode, sales: 0, ids: new Set<string>() };
        total.sales += run.score ?? 0;
        total.ids.add(player.id);
        totals.set(player.districtCode, total);
      }
      return withRank(
        [...totals.values()].map(({ ids, ...rest }) => ({ ...rest, players: ids.size })),
        (row) => row.sales,
      )
        .filter((row) => row.rank <= limit || row.districtCode === districtCode)
        .sort((a, b) => a.rank - b.rank || a.districtCode.localeCompare(b.districtCode));
    },
  };

  /** 랭킹에 세는 판: 확인됐고 주인이 있는 판 */
  function* counted(season: string, difficulty: Difficulty): Generator<[Run, Player]> {
    for (const run of runs.values()) {
      if (run.status !== "verified" || run.season !== season || run.difficulty !== difficulty || run.playerId === null) continue;
      const player = players.get(run.playerId);
      if (player) yield [run, player];
    }
  }
}

const holder = globalThis as { toastMemoryStore?: Store };
let supabaseStore: Store | undefined;

/**
 * 지금 쓸 저장소. 없으면 null이고, API는 "아직 준비되지 않음"으로 답한다.
 * - SUPABASE_URL과 SUPABASE_SECRET_KEY가 있으면 Supabase.
 * - 없고 개발 서버면 메모리. 코드를 고쳐 다시 불러와도 내용이 남도록 globalThis에 둔다.
 *   그래서 저장소에 함수를 추가한 뒤에는 개발 서버를 다시 켜야 새 함수가 보인다.
 * - 없고 배포된 서버면 저장소가 없다.
 */
export function getStore(): Store | null {
  const url = process.env.SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (url && secretKey) return (supabaseStore ??= createSupabaseStore(url, secretKey));
  if (process.env.NODE_ENV !== "production") return (holder.toastMemoryStore ??= createMemoryStore());
  return null;
}
