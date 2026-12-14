// Supabase(Postgres)에 두는 저장소. 서버에서만 secret key로 접속한다. 테이블은 supabase/schema.sql.

import { createClient } from "@supabase/supabase-js";
import type { Difficulty } from "@/core/types";
import type { DistrictRank, Player, PlayerRank, Run, RunStatus, Store } from "./store";

type PlayerRow = { id: string; nickname: string; district_code: string; device_token_hash: string; created_at: string };
type RunRow = {
  id: string;
  player_id: string | null;
  season: string;
  seed: number;
  difficulty: Difficulty;
  started_at: string;
  submitted_at: string | null;
  status: RunStatus;
  score: number | null;
  served: number | null;
  max_combo: number | null;
};

type PlayerRankRow = { rank: number; player_id: string; nickname: string; district_code: string; best_score: number; sales: number; plays: number };
type DistrictRankRow = { rank: number; district_code: string; sales: number; players: number };

const iso = (ms: number) => new Date(ms).toISOString();

function toRun(row: RunRow): Run {
  return {
    id: row.id,
    playerId: row.player_id,
    season: row.season,
    seed: Number(row.seed),
    difficulty: row.difficulty,
    startedAt: Date.parse(row.started_at),
    submittedAt: row.submitted_at ? Date.parse(row.submitted_at) : null,
    status: row.status,
    score: row.score,
    served: row.served,
    maxCombo: row.max_combo,
  };
}

/** 실패한 요청은 예외로 올린다. Route Handler가 500으로 답하고, 화면은 기록 없이 진행한다. */
function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(`supabase: ${result.error.message}`);
  return result.data;
}

export function createSupabaseStore(url: string, secretKey: string): Store {
  // 서버에서 요청마다 쓰는 접속이다. 로그인 세션을 저장하거나 갱신하지 않는다.
  const db = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });

  return {
    async createPlayer(player) {
      check(
        await db.from("players").insert({
          id: player.id,
          nickname: player.nickname,
          district_code: player.districtCode,
          device_token_hash: player.deviceTokenHash,
          created_at: iso(player.createdAt),
        }),
      );
    },
    async getPlayer(id) {
      const row = check(await db.from("players").select("id, nickname, district_code, device_token_hash, created_at").eq("id", id).maybeSingle<PlayerRow>());
      if (!row) return null;
      return { id: row.id, nickname: row.nickname, districtCode: row.district_code, deviceTokenHash: row.device_token_hash, createdAt: Date.parse(row.created_at) } satisfies Player;
    },
    async createRun(run) {
      check(
        await db.from("runs").insert({
          id: run.id,
          player_id: run.playerId,
          season: run.season,
          seed: run.seed,
          difficulty: run.difficulty,
          started_at: iso(run.startedAt),
          status: run.status,
        }),
      );
    },
    async getRun(id) {
      const row = check(
        await db.from("runs").select("id, player_id, season, seed, difficulty, started_at, submitted_at, status, score, served, max_combo").eq("id", id).maybeSingle<RunRow>(),
      );
      return row ? toRun(row) : null;
    },
    async finishRun(id, result) {
      // 조건을 UPDATE 문에 넣어 한 번에 처리한다. 동시에 두 번 제출해도 한 쪽만 행을 바꾼다.
      const rows = check(
        await db
          .from("runs")
          .update({
            submitted_at: result.submittedAt === null ? null : iso(result.submittedAt),
            status: result.status,
            score: result.score,
            served: result.served,
            max_combo: result.maxCombo,
          })
          .eq("id", id)
          .eq("status", "started")
          .select("id"),
      );
      return (rows?.length ?? 0) > 0;
    },
    async claimRun(id, playerId) {
      const rows = check(await db.from("runs").update({ player_id: playerId }).eq("id", id).is("player_id", null).select("id"));
      return (rows?.length ?? 0) > 0;
    },
    async hit(key, windowSeconds, limit, now) {
      // 횟수를 올리고 세는 일을 DB 함수 하나가 한 번에 한다. 서버가 여러 대여도 같은 숫자를 본다.
      const bucket = Math.floor(now / 1000 / windowSeconds);
      const expiresAt = iso((bucket + 1) * windowSeconds * 1000);
      const count = check(await db.rpc("hit_rate_limit", { p_key: `${key}:${bucket}`, p_expires_at: expiresAt })) as number | null;
      return Number(count ?? 0) <= limit;
    },
    // 순위 계산은 DB 함수(supabase/schema.sql의 rank_players, rank_districts)가 한다.
    async rankPlayers({ season, difficulty, districtCode, playerId, limit }) {
      const rows = check(await db.rpc("rank_players", { p_season: season, p_difficulty: difficulty, p_district: districtCode, p_player: playerId, p_limit: limit })) as PlayerRankRow[] | null;
      return (rows ?? []).map(
        (row): PlayerRank => ({
          rank: Number(row.rank),
          playerId: row.player_id,
          nickname: row.nickname,
          districtCode: row.district_code,
          bestScore: Number(row.best_score),
          sales: Number(row.sales),
          plays: Number(row.plays),
        }),
      );
    },
    async rankDistricts({ season, difficulty, districtCode, limit }) {
      const rows = check(await db.rpc("rank_districts", { p_season: season, p_difficulty: difficulty, p_district: districtCode, p_limit: limit })) as DistrictRankRow[] | null;
      return (rows ?? []).map((row): DistrictRank => ({ rank: Number(row.rank), districtCode: row.district_code, sales: Number(row.sales), players: Number(row.players) }));
    },
  };
}
