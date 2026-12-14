"use client";

// 이번 시즌 랭킹. 전국 개인, 우리 동네 개인, 동네 대항을 난이도별로 본다.

import { useEffect, useState } from "react";
import { DIFFICULTIES } from "@/core/types";
import type { Difficulty } from "@/core/types";
import { fetchRank } from "@/game/api";
import type { RankResult, RankScope } from "@/game/api";
import { DIFFICULTY_LABEL } from "@/game/labels";
import { useProfile } from "@/game/profile";
import { districtLabel } from "@/meta/districts";

const SCOPES: readonly { scope: RankScope; label: string }[] = [
  { scope: "national", label: "전국" },
  { scope: "local", label: "우리 동네" },
  { scope: "district", label: "동네 대항" },
];

const TAB = "h-9 rounded-lg border text-sm font-bold focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none";
const tab = (on: boolean) => `${TAB} ${on ? "border-amber-400 bg-amber-400/15 text-amber-300" : "border-stone-700 text-stone-300 hover:border-stone-500"}`;
const won = (value: number) => value.toLocaleString("ko-KR");

export function RankPanel({ initialDifficulty, onClose, onPickDistrict }: { initialDifficulty: Difficulty; onClose: () => void; onPickDistrict: () => void }) {
  const profile = useProfile((s) => s.profile);
  const [scope, setScope] = useState<RankScope>("national");
  const [difficulty, setDifficulty] = useState(initialDifficulty);
  // 어떤 조건의 답인지 함께 둔다. 조건을 바꾸면 이전 답은 보이지 않는다.
  const [loaded, setLoaded] = useState<{ key: string; result: RankResult } | null>(null);

  const district = profile?.districtCode ?? null;
  const playerId = profile?.playerId ?? null;
  const needsDistrict = scope === "local" && !district;
  const key = `${scope}|${difficulty}|${district}|${playerId}`;

  useEffect(() => {
    if (needsDistrict) return;
    let stale = false;
    void fetchRank(scope, difficulty, district, playerId).then((result) => {
      if (!stale) setLoaded({ key, result });
    });
    return () => {
      stale = true;
    };
  }, [scope, difficulty, district, playerId, needsDistrict, key]);

  const result = loaded?.key === key ? loaded.result : null;

  return (
    <div className="text-left">
      <h2 className="text-center text-xl font-extrabold">이번 주 랭킹</h2>
      <p className="mt-1 text-center text-xs text-stone-400">
        {scope === "district" ? "동네 사람들의 매출을 모두 더한 순위" : scope === "local" && district ? `${districtLabel(district)} 안에서 최고 점수 순위` : "한 판 최고 점수 순위"}
      </p>

      <div className="mt-3 grid grid-cols-3 gap-1.5" role="group" aria-label="랭킹 종류">
        {SCOPES.map((item) => (
          <button key={item.scope} type="button" aria-pressed={scope === item.scope} onClick={() => setScope(item.scope)} className={tab(scope === item.scope)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-3 gap-1.5" role="group" aria-label="난이도">
        {DIFFICULTIES.map((level) => (
          <button key={level} type="button" aria-pressed={difficulty === level} onClick={() => setDifficulty(level)} className={tab(difficulty === level)}>
            {DIFFICULTY_LABEL[level]}
          </button>
        ))}
      </div>

      <div className="mt-3 h-64 overflow-y-auto overscroll-contain rounded-lg bg-stone-950/50 p-1.5" aria-live="polite">
        {needsDistrict ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-sm text-stone-300">
            <p>동네를 정하면 우리 동네 순위를 볼 수 있어요.</p>
            <button type="button" onClick={onPickDistrict} className="h-10 rounded-lg border border-amber-400/60 bg-amber-400/10 px-4 font-bold text-amber-200 hover:bg-amber-400/20 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none">
              닉네임과 동네 정하기
            </button>
          </div>
        ) : !result ? (
          <Empty>불러오는 중…</Empty>
        ) : !result.ok ? (
          <Empty>{result.reason === "not-ready" ? "랭킹이 아직 열리지 않았어요." : "랭킹을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요."}</Empty>
        ) : result.rows.length === 0 ? (
          <Empty>아직 기록이 없어요. 첫 번째로 올려 보세요.</Empty>
        ) : (
          <ol className="space-y-1">
            {result.rows.map((row, index) => (
              <li
                key={`${row.rank}-${row.nickname}-${row.districtCode}-${index}`}
                className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm ${row.me ? "bg-amber-400/15 ring-1 ring-amber-400/60" : "bg-stone-800/60"}`}
              >
                <span className={`w-7 shrink-0 text-center font-extrabold tabular-nums ${row.rank <= 3 ? "text-amber-300" : "text-stone-400"}`}>{row.rank}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">
                    {row.nickname ?? districtLabel(row.districtCode)}
                    {row.me && <span className="ml-1 text-xs font-normal text-amber-300">{scope === "district" ? "우리 동네" : "나"}</span>}
                  </span>
                  <span className="block truncate text-xs text-stone-400">
                    {scope === "district" ? `${won(row.detail)}명 참여` : scope === "national" ? `${districtLabel(row.districtCode)} · 매출 ${won(row.detail)}` : `매출 ${won(row.detail)}`}
                  </span>
                </span>
                <span className="shrink-0 font-extrabold tabular-nums">{won(row.score)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>

      <button type="button" onClick={onClose} className="mt-3 h-11 w-full rounded-xl bg-stone-700 font-bold text-stone-50 hover:bg-stone-600 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none">
        닫기
      </button>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="flex h-full items-center justify-center px-4 text-center text-sm text-balance text-stone-400">{children}</p>;
}
