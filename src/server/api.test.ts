import { describe, expect, it } from "vitest";
import { RUN_SECONDS } from "@/core/rules";
import { playWithBot } from "@/core/testing";
import { seasonOf } from "@/meta/season";
import { RATE, clientKey, createPlayer, getRank, startRun, submitRun } from "./api";
import { createMemoryStore } from "./store";
import { SUBMIT_WINDOW } from "./verify";

const T0 = Date.UTC(2026, 11, 14, 3, 0, 0);
const AFTER_RUN = T0 + (RUN_SECONDS + 2) * 1000;
const TOKEN = "abcdefghijklmnopqrstuvwxyz012345";
const PLAYER = { nickname: "토스트왕", districtCode: "서울특별시 강남구", deviceToken: TOKEN };

/** 서버가 정한 시드로 자동 플레이어가 한 판을 한다. */
async function startedRun(store = createMemoryStore(), body: Record<string, unknown> = { difficulty: "normal" }) {
  const started = await startRun(store, body, T0);
  const { runId, seed } = started.body as { runId: string; seed: number };
  const bot = playWithBot(seed, 0, "normal");
  return { store, started, runId, seed, bot };
}

describe("판 시작", () => {
  it("서버가 시드를 정해 돌려준다", async () => {
    const { started, store, runId, seed } = await startedRun();
    expect(started.status).toBe(201);
    expect(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff).toBe(true);
    expect(await store.getRun(runId)).toMatchObject({ status: "started", difficulty: "normal", seed, playerId: null, season: "2026-12-14" });
  });

  it("모르는 난이도는 거절한다", async () => {
    expect((await startRun(createMemoryStore(), { difficulty: "impossible" }, T0)).status).toBe(400);
    expect((await startRun(createMemoryStore(), null, T0)).status).toBe(400);
  });

  it("다른 기기의 토큰으로는 남의 이름으로 시작할 수 없다", async () => {
    const store = createMemoryStore();
    const { playerId } = (await createPlayer(store, PLAYER, T0)).body as { playerId: string };
    expect((await startRun(store, { difficulty: "easy", playerId, deviceToken: TOKEN }, T0)).status).toBe(201);
    expect((await startRun(store, { difficulty: "easy", playerId, deviceToken: TOKEN.toUpperCase() }, T0)).status).toBe(403);
  });
});

describe("점수 제출", () => {
  it("입력 기록을 다시 돌린 점수를 저장한다. 보낸 점수는 보지 않는다", async () => {
    const { store, runId, bot } = await startedRun();
    const result = await submitRun(store, runId, { inputs: bot.inputs, score: 999999 }, AFTER_RUN);
    expect(result).toMatchObject({ status: 200, body: { score: bot.final.score, served: bot.final.served, ranked: false } });
    expect(await store.getRun(runId)).toMatchObject({ status: "verified", score: bot.final.score });
  });

  it("같은 판을 두 번 제출하면 거절한다", async () => {
    const { store, runId, bot } = await startedRun();
    await submitRun(store, runId, { inputs: bot.inputs }, AFTER_RUN);
    expect(await submitRun(store, runId, { inputs: bot.inputs }, AFTER_RUN + 1000)).toMatchObject({ status: 409, body: { error: "already-submitted" } });
  });

  it("60초가 지나기 전의 제출은 받지 않지만 판을 닫지도 않는다", async () => {
    const { store, runId, bot } = await startedRun();
    expect(await submitRun(store, runId, { inputs: bot.inputs }, T0 + 30_000)).toMatchObject({ status: 425 });
    expect((await submitRun(store, runId, { inputs: bot.inputs }, AFTER_RUN)).status).toBe(200);
  });

  it("너무 늦은 제출과 잘못된 입력은 거절하고 판을 닫는다", async () => {
    const late = await startedRun();
    const tooLate = T0 + (SUBMIT_WINDOW.maxSeconds + 1) * 1000;
    expect(await submitRun(late.store, late.runId, { inputs: late.bot.inputs }, tooLate)).toMatchObject({ status: 422, body: { error: "too-late" } });
    expect(await late.store.getRun(late.runId)).toMatchObject({ status: "rejected", score: null });

    const bad = await startedRun();
    expect(await submitRun(bad.store, bad.runId, { inputs: [[5, 99, 0]] }, AFTER_RUN)).toMatchObject({ status: 422, body: { error: "bad-inputs" } });
    expect((await submitRun(bad.store, bad.runId, { inputs: bad.bot.inputs }, AFTER_RUN)).status).toBe(409);
  });

  it("없는 판은 404다", async () => {
    const store = createMemoryStore();
    expect((await submitRun(store, "00000000-0000-0000-0000-000000000000", { inputs: [] }, AFTER_RUN)).status).toBe(404);
    expect((await submitRun(store, "not-an-id", { inputs: [] }, AFTER_RUN)).status).toBe(404);
  });
});

describe("플레이어", () => {
  it("닉네임과 동네를 확인하고 만든다. 기기 토큰은 해시로만 둔다", async () => {
    const store = createMemoryStore();
    const made = await createPlayer(store, PLAYER, T0);
    expect(made.status).toBe(201);
    const player = await store.getPlayer((made.body as { playerId: string }).playerId);
    expect(player).toMatchObject({ nickname: "토스트왕", districtCode: "서울특별시 강남구" });
    expect(player?.deviceTokenHash).not.toContain(TOKEN);

    expect(await createPlayer(store, { ...PLAYER, nickname: "a" }, T0)).toMatchObject({ status: 400, body: { error: "bad-nickname", detail: "too-short" } });
    expect(await createPlayer(store, { ...PLAYER, nickname: "토스트 왕!" }, T0)).toMatchObject({ status: 400, body: { detail: "bad-characters" } });
    expect(await createPlayer(store, { ...PLAYER, districtCode: "서울특별시 없는구" }, T0)).toMatchObject({ status: 400, body: { error: "bad-district" } });
  });

  it("방금 끝낸 주인 없는 판을 새 플레이어의 것으로 할 수 있다. 한 번만 된다", async () => {
    const { store, runId, bot } = await startedRun();
    await submitRun(store, runId, { inputs: bot.inputs }, AFTER_RUN);
    const first = await createPlayer(store, { ...PLAYER, claimRunId: runId }, AFTER_RUN);
    expect(first.body).toMatchObject({ claimed: true });
    expect((await store.getRun(runId))?.playerId).toBe((first.body as { playerId: string }).playerId);
    const second = await createPlayer(store, { ...PLAYER, nickname: "다른사람", claimRunId: runId }, AFTER_RUN);
    expect(second.body).toMatchObject({ claimed: false });
  });
});

describe("시즌", () => {
  it("한국 시간 월요일 0시에 바뀐다", () => {
    // 2026-12-14는 월요일이다.
    expect(seasonOf(Date.UTC(2026, 11, 13, 14, 59, 59))).toBe("2026-12-07");
    expect(seasonOf(Date.UTC(2026, 11, 13, 15, 0, 0))).toBe("2026-12-14");
    expect(seasonOf(Date.UTC(2026, 11, 20, 14, 59, 59))).toBe("2026-12-14");
  });
});

describe("랭킹", () => {
  /** 플레이어를 만들고 점수를 직접 적은 판을 넣는다. */
  async function seeded() {
    const store = createMemoryStore();
    const ids: Record<string, string> = {};
    const people = [
      ["가", "서울특별시 강남구"],
      ["나", "서울특별시 강남구"],
      ["다", "부산광역시 해운대구"],
    ] as const;
    for (const [name, districtCode] of people) {
      const made = await createPlayer(store, { nickname: `${name}${name}`, districtCode, deviceToken: TOKEN }, T0);
      ids[name] = (made.body as { playerId: string }).playerId;
    }
    let n = 0;
    const add = async (name: string | null, score: number, extra: Partial<{ difficulty: "easy" | "normal"; season: string; status: "verified" | "rejected" }> = {}) => {
      const id = `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
      await store.createRun({ id, playerId: name ? ids[name] : null, season: extra.season ?? "2026-12-14", seed: 1, difficulty: extra.difficulty ?? "normal", startedAt: T0, submittedAt: null, status: "started", score: null, served: null, maxCombo: null });
      await store.finishRun(id, { submittedAt: AFTER_RUN, status: extra.status ?? "verified", score, served: 1, maxCombo: 1 });
    };
    await add("가", 1000);
    await add("가", 3000);
    await add("나", 2500);
    await add("나", 2500);
    await add("나", 2500);
    await add("다", 4000);
    // 아래는 세지 않는 판이다.
    await add(null, 9000);
    await add("가", 9000, { difficulty: "easy" });
    await add("가", 9000, { season: "2026-12-07" });
    await add("가", 9000, { status: "rejected" });
    return { store, ids };
  }
  const rank = async (store: ReturnType<typeof createMemoryStore>, query: Record<string, string>) => {
    const result = await getRank(store, new URLSearchParams({ difficulty: "normal", ...query }), T0);
    return { status: result.status, rows: (result.body.rows ?? []) as Record<string, unknown>[] };
  };

  it("전국 개인은 최고 점수 순이고, 매출은 점수의 합이다", async () => {
    const { store, ids } = await seeded();
    const { rows } = await rank(store, { scope: "national", playerId: ids["나"] });
    expect(rows.map((r) => [r.rank, r.nickname, r.bestScore, r.sales, r.plays, r.me])).toEqual([
      [1, "다다", 4000, 4000, 1, false],
      [2, "가가", 3000, 4000, 2, false],
      [3, "나나", 2500, 7500, 3, true],
    ]);
    expect(JSON.stringify(rows)).not.toContain(ids["나"]);
  });

  it("동네 안 개인은 그 동네 사람만 센다", async () => {
    const { store } = await seeded();
    const { rows } = await rank(store, { scope: "local", district: "서울특별시 강남구" });
    expect(rows.map((r) => [r.rank, r.nickname])).toEqual([
      [1, "가가"],
      [2, "나나"],
    ]);
    expect((await rank(store, { scope: "local" })).status).toBe(400);
  });

  it("동네 대항은 매출 합 순이다", async () => {
    const { store } = await seeded();
    const { rows } = await rank(store, { scope: "district", district: "부산광역시 해운대구" });
    expect(rows).toEqual([
      { rank: 1, districtCode: "서울특별시 강남구", sales: 11500, players: 2, me: false },
      { rank: 2, districtCode: "부산광역시 해운대구", sales: 4000, players: 1, me: true },
    ]);
  });

  it("같은 점수는 같은 순위다", async () => {
    const store = createMemoryStore();
    for (const [index, score] of [500, 500, 300].entries()) {
      const made = await createPlayer(store, { nickname: `사람${index}`, districtCode: "서울특별시 강남구", deviceToken: TOKEN }, T0);
      const id = `00000000-0000-4000-8000-00000000000${index}`;
      await store.createRun({ id, playerId: (made.body as { playerId: string }).playerId, season: "2026-12-14", seed: 1, difficulty: "normal", startedAt: T0, submittedAt: null, status: "started", score: null, served: null, maxCombo: null });
      await store.finishRun(id, { submittedAt: AFTER_RUN, status: "verified", score, served: 1, maxCombo: 1 });
    }
    const { rows } = await rank(store, { scope: "national" });
    expect(rows.map((r) => r.rank)).toEqual([1, 1, 3]);
  });

  it("잘못된 요청은 거절한다", async () => {
    const store = createMemoryStore();
    expect((await rank(store, { scope: "world" })).status).toBe(400);
    expect((await rank(store, { scope: "national", difficulty: "insane" })).status).toBe(400);
    expect((await rank(store, { scope: "district", district: "없는 동네" })).status).toBe(400);
    expect((await rank(store, { scope: "national", playerId: "x" })).status).toBe(400);
  });
});

describe("치팅과 도배 막기", () => {
  it("끝난 뒤 15초가 지난 제출은 받지 않는다", async () => {
    const { store, runId, bot } = await startedRun();
    expect(SUBMIT_WINDOW.maxSeconds).toBe(RUN_SECONDS + 15);
    const late = await submitRun(store, runId, { inputs: bot.inputs }, T0 + (RUN_SECONDS + 16) * 1000);
    expect(late.status).toBe(422);
    expect(late.body.error).toBe("too-late");
  });

  it("같은 곳에서 판을 너무 자주 시작하면 거절하고, 다음 구간에는 다시 받는다", async () => {
    const store = createMemoryStore();
    const client = clientKey("203.0.113.7");
    for (let i = 0; i < RATE.runs.limit; i++) expect((await startRun(store, { difficulty: "easy" }, T0, client)).status).toBe(201);
    expect((await startRun(store, { difficulty: "easy" }, T0, client)).status).toBe(429);
    // 다른 곳은 영향이 없다.
    expect((await startRun(store, { difficulty: "easy" }, T0, clientKey("203.0.113.8"))).status).toBe(201);
    expect((await startRun(store, { difficulty: "easy" }, T0 + RATE.runs.windowSeconds * 1000, client)).status).toBe(201);
  });

  it("같은 곳에서 닉네임을 너무 많이 만들면 거절한다", async () => {
    const store = createMemoryStore();
    const client = clientKey("203.0.113.7");
    for (let i = 0; i < RATE.players.limit; i++) expect((await createPlayer(store, PLAYER, T0, client)).status).toBe(201);
    expect((await createPlayer(store, PLAYER, T0, client)).status).toBe(429);
  });

  it("횟수를 세지 못하면 막지 않는다", async () => {
    const store = { ...createMemoryStore(), hit: () => Promise.reject(new Error("down")) };
    expect((await startRun(store, { difficulty: "easy" }, T0, "x")).status).toBe(201);
  });

  it("보낸 곳의 IP는 그대로 남기지 않는다", () => {
    expect(clientKey("203.0.113.7")).not.toContain("203");
    expect(clientKey(null)).toBeNull();
  });

  it("욕설이나 운영자인 척하는 닉네임은 거절한다", async () => {
    const store = createMemoryStore();
    for (const nickname of ["씨발놈", "FuckYou", "운영자", "Admin1"]) {
      const result = await createPlayer(store, { ...PLAYER, nickname }, T0);
      expect([result.status, result.body.detail]).toEqual([400, "banned"]);
    }
    expect((await createPlayer(store, { ...PLAYER, nickname: "토스트장인" }, T0)).status).toBe(201);
  });
});
