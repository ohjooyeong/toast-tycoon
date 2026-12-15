"use client";

// 결과 화면. 점수, 기록 상태, 내 순위, 공유, 다시 하기.

import { useEffect, useState } from "react";
import { fetchRank } from "@/game/api";
import { DIFFICULTY_LABEL } from "@/game/labels";
import { useProfile } from "@/game/profile";
import { useReviewBook } from "@/game/reviewBook";
import { REVIEWS, reviewById, starsOf } from "@/game/reviews";
import { track } from "@/game/analytics";
import { shareResult } from "@/game/share";
import { useGame } from "@/game/store";
import { districtLabel } from "@/meta/districts";
import { ProfileForm } from "./ProfileForm";
import { RankPanel } from "./RankPanel";
import { ReviewNote } from "./ReviewBook";
import { BOARD, Screen, StartButton, SubButton, TextButton } from "./menu";

type Standing = { national: number | null; local: number | null };

export function ResultScreen() {
  const [view, setView] = useState<"home" | "rank">("home");
  const game = useGame((s) => s.game);
  const perfects = useGame((s) => s.perfects);
  const toLobby = useGame((s) => s.toLobby);
  const profile = useProfile((s) => s.profile);
  const standing = useStanding();
  const [shared, setShared] = useState("");
  const review = reviewById(useGame((s) => s.review));
  const reviewIsNew = useGame((s) => s.reviewIsNew);
  const collected = useReviewBook((s) => s.collected.length);

  if (view === "rank") {
    return (
      <Screen>
        <div className="my-auto">
          <RankPanel initialDifficulty={game.difficulty} onClose={() => setView("home")} onPickDistrict={() => setView("home")} />
        </div>
      </Screen>
    );
  }

  const items = [
    ["내보낸 주문", `${game.served}건`],
    ["놓친 주문", `${game.missed}건`],
    ["최대 연속", `${game.maxCombo}건`],
    ["완벽 뒤집기", `${perfects}번`],
  ];
  const rankText = standingText(standing, profile?.districtCode ?? null);
  const stars = starsOf(game.served, game.missed);

  const share = async () => {
    const outcome = await shareResult({
      score: game.score,
      served: game.served,
      missed: game.missed,
      maxCombo: game.maxCombo,
      perfects,
      stars,
      difficulty: DIFFICULTY_LABEL[game.difficulty],
      nickname: profile?.nickname ?? null,
      district: profile ? districtLabel(profile.districtCode) : null,
      rank: rankText,
    });
    // 공유 버튼을 누른 것과, 실제로 보냈는지(취소했는지)를 함께 남긴다.
    track("share_click", { outcome, difficulty: game.difficulty });
    setShared({ shared: "", copied: "글과 주소를 복사했어요. 붙여 넣어 보내세요.", cancelled: "", failed: "공유하지 못했어요." }[outcome]);
  };

  return (
    <Screen>
      {/* 영수증: 통계가 품목, 점수가 합계 */}
      <section className="mt-1 drop-shadow-[0_5px_0_var(--color-ink)]">
        <div className="receipt relative bg-slip px-5 pt-5 text-left">
          <h1 className="text-center font-sign text-3xl">영업 종료</h1>
          <p className="mt-0.5 text-center text-sm text-ink/70">
            일당백 토스트 {profile ? `${districtLabel(profile.districtCode)} 지점` : ""} ({DIFFICULTY_LABEL[game.difficulty]})
          </p>
          <p className="mt-2 text-center text-3xl leading-none tracking-widest" role="img" aria-label={`별 ${stars}개`}>
            {[1, 2, 3].map((n) => (
              <span key={n} className={n <= stars ? "text-mustard [-webkit-text-stroke:1.5px_var(--color-ink)]" : "text-ink/15"}>
                ★
              </span>
            ))}
          </p>

          <dl className="receipt-rule mt-3 space-y-1.5 pt-3 text-lg">
            {items.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt>{label}</dt>
                <dd className="tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="receipt-rule mt-3 flex items-end justify-between gap-3 pt-3">
            <span className="pb-1.5 text-xl">합계</span>
            <span className="font-sign text-6xl leading-none text-ketchup tabular-nums">
              <CountUp value={game.score} />
              <span className="ml-1 text-2xl text-ink">점</span>
            </span>
          </div>

          <div className="mt-3 flex min-h-9 items-center justify-center" aria-live="polite">
            {rankText && <span className="stamp stamp-in text-xl">{rankText}</span>}
          </div>
        </div>
      </section>

      {/* 손님 한 명이 남긴 평가. 쪽지처럼 살짝 기울여 붙인다. */}
      {review && (
        <div className="relative mt-6">
          <ReviewNote review={review} />
          {reviewIsNew && <span className="stamp stamp-in absolute -top-3 -right-1 bg-slip text-base">새 평가!</span>}
          <p className="mt-2 text-sm text-ink/70">
            손님 평가 도감 {collected}/{REVIEWS.length}
          </p>
        </div>
      )}

      <RecordLine />

      <div className="mt-6 space-y-4">
        <StartButton>다시 하기</StartButton>
        <SubButton tone="mustard" onClick={() => void share()}>
          공유하기
        </SubButton>
        <SubButton onClick={() => setView("rank")}>이번 주 랭킹</SubButton>
      </div>
      <p className="mt-3 min-h-5 text-sm" aria-live="polite">
        {shared}
      </p>

      <div className="mt-auto pt-2">
        <TextButton onClick={toLobby}>로비로 돌아가기</TextButton>
      </div>
    </Screen>
  );
}

function standingText(standing: Standing | null, districtCode: string | null): string {
  if (!standing) return "";
  const parts = [];
  if (standing.national) parts.push(`전국 ${standing.national}위`);
  if (standing.local && districtCode) parts.push(`${districtLabel(districtCode).split(" ").pop()} ${standing.local}위`);
  return parts.join(", ");
}

/** 이번 판이 랭킹에 올라간 뒤의 내 순위. 이번 판 점수가 아니라 이번 주 최고 점수 기준이다. */
function useStanding(): Standing | null {
  const ready = useGame((s) => s.record === "saved" && s.ranked);
  const difficulty = useGame((s) => s.game.difficulty);
  const runId = useGame((s) => s.runId);
  const playerId = useProfile((s) => s.profile?.playerId ?? null);
  const districtCode = useProfile((s) => s.profile?.districtCode ?? null);
  const [loaded, setLoaded] = useState<{ runId: string; standing: Standing } | null>(null);

  useEffect(() => {
    if (!ready || !playerId || !runId) return;
    let stale = false;
    const mine = async (scope: "national" | "local") => {
      const result = await fetchRank(scope, difficulty, districtCode, playerId);
      return result.ok ? (result.rows.find((row) => row.me)?.rank ?? null) : null;
    };
    void Promise.all([mine("national"), districtCode ? mine("local") : null]).then(([national, local]) => {
      if (!stale) setLoaded({ runId, standing: { national, local } });
    });
    return () => {
      stale = true;
    };
  }, [ready, playerId, runId, difficulty, districtCode]);

  return ready && loaded?.runId === runId ? loaded.standing : null;
}

/**
 * 이번 판이 서버에 기록됐는지 알려 준다. 서버 없이 한 판이면 아무것도 보이지 않는다.
 * 기록은 됐지만 주인이 없는 판이면, 닉네임과 동네를 적어 랭킹에 등록하는 칸을 바로 보여 준다.
 */
function RecordLine() {
  const record = useGame((s) => s.record);
  const ranked = useGame((s) => s.ranked);
  const runId = useGame((s) => s.runId);
  const nickname = useProfile((s) => s.profile?.nickname ?? null);
  if (record === "none") return null;
  if (record === "saved" && !ranked) {
    return (
      <div className={`mt-6 p-4 ${BOARD}`}>
        <ProfileForm
          claimRunId={runId}
          title="랭킹에 등록하기"
          note="닉네임과 동네를 적으면 이 점수가 랭킹에 올라가요."
          submitLabel="랭킹에 등록"
          onDone={(claimed) => {
            if (claimed) useGame.setState({ ranked: true });
          }}
        />
      </div>
    );
  }
  const text = {
    sending: "기록 보내는 중…",
    saved: nickname ? `${nickname} 이름으로 랭킹에 기록됨` : "랭킹에 기록됨",
    offline: "서버에 닿지 못해 기록되지 않았어요",
    rejected: "기록이 확인되지 않았어요",
    paused: "멈춘 시간이 10초를 넘어 랭킹에 올리지 않았어요",
  }[record];
  return (
    <p className={`mt-4 text-base ${record === "saved" ? "text-leaf" : record === "sending" ? "text-ink/60" : "text-ketchup"}`} aria-live="polite">
      {text}
    </p>
  );
}

/** 0에서 점수까지 빠르게 올라가는 숫자 */
function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const handle = requestAnimationFrame(() => setShown(value));
      return () => cancelAnimationFrame(handle);
    }
    const startedAt = performance.now();
    let handle = requestAnimationFrame(function loop(now) {
      const t = Math.min((now - startedAt) / 900, 1);
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) handle = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(handle);
  }, [value]);
  return <>{shown.toLocaleString("ko-KR")}</>;
}
