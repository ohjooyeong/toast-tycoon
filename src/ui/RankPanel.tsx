"use client";

// 이번 시즌 랭킹. 전국 개인, 우리 동네 개인, 동네 대항을 난이도별로 본다.

import { useEffect, useState } from "react";
import { DIFFICULTIES } from "@/core/types";
import type { Difficulty } from "@/core/types";
import { fetchRank } from "@/game/api";
import type { RankResult, RankRow, RankScope } from "@/game/api";
import { DIFFICULTY_LABEL } from "@/game/labels";
import { useProfile } from "@/game/profile";
import { districtLabel } from "@/meta/districts";
import { BOARD, FOCUS, Tag } from "./menu";

const SCOPES: readonly { scope: RankScope; label: string }[] = [
  { scope: "national", label: "전국" },
  { scope: "local", label: "우리 동네" },
  { scope: "district", label: "동네 대항" },
];

/** 시상대의 단 높이와 색: 1등, 2등, 3등 */
const PODIUM_HEIGHT = ["h-32", "h-28", "h-24"];
const PODIUM_COLOR = ["bg-mustard", "bg-[#d5dbe6]", "bg-[#e3ab7c]"];

/** 시상대 점수의 글자 크기. 동네 합계는 100만을 넘을 수 있어, 길면 단 안에 들어오게 줄인다. */
const scoreSize = (score: number, place: number) => (score >= 1_000_000 ? "text-[min(1.0625rem,4.2vw)]" : place === 0 ? "text-[min(1.375rem,5.4vw)]" : "text-[min(1.25rem,5.2vw)]");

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

  const rows = result?.ok ? result.rows : [];
  const podium = rows.filter((row) => row.rank <= 3).slice(0, 3);
  const rest = rows.filter((row) => !podium.includes(row));
  const name = (row: RankRow) => row.nickname ?? districtLabel(row.districtCode);
  const sub = (row: RankRow) => (scope === "district" ? `${won(row.detail)}명 합계` : scope === "national" ? districtLabel(row.districtCode) : `매출 ${won(row.detail)}`);

  return (
    <div className={`p-4 text-left ${BOARD}`}>
      <h2 className="text-center font-sign text-3xl">이번 주 랭킹</h2>
      <p className="mt-0.5 text-center text-sm text-ink/70">
        {scope === "district" ? "동네 사람들이 한 모든 판의 점수 합계" : scope === "local" && district ? `${districtLabel(district)} 안에서 최고 점수 순위` : "한 판 최고 점수 순위"}
      </p>

      <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="랭킹 종류">
        {SCOPES.map((item) => (
          <Tag key={item.scope} on={scope === item.scope} onClick={() => setScope(item.scope)}>
            {item.label}
          </Tag>
        ))}
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-2" role="group" aria-label="난이도">
        {DIFFICULTIES.map((level) => (
          <Tag key={level} on={difficulty === level} onClick={() => setDifficulty(level)}>
            {DIFFICULTY_LABEL[level]}
          </Tag>
        ))}
      </div>

      <div className="mt-4 h-[19.5rem] overflow-y-auto overscroll-contain" aria-live="polite">
        {needsDistrict ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-base">
            <p>동네를 정하면 우리 동네 순위를 볼 수 있어요.</p>
            <button type="button" onClick={onPickDistrict} className={`chunk h-11 rounded-xl bg-mustard px-4 text-lg ${FOCUS}`}>
              닉네임과 동네 정하기
            </button>
          </div>
        ) : !result ? (
          <Empty>불러오는 중…</Empty>
        ) : !result.ok ? (
          <Empty>{result.reason === "not-ready" ? "랭킹이 아직 열리지 않았어요." : "랭킹을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요."}</Empty>
        ) : rows.length === 0 ? (
          <Empty>아직 기록이 없어요. 첫 번째로 올려 보세요.</Empty>
        ) : (
          <>
            {/* 시상대: 2위, 1위, 3위 순서로 세운다. 읽는 순서는 1위부터다. */}
            <ol className="grid grid-cols-3 items-end gap-1.5 px-1 pt-1">
              {podium.map((row, index) => {
                const place = row.rank - 1;
                return (
                  <li key={index} className={`min-w-0 text-center ${["order-2", "order-1", "order-3"][index]}`}>
                    <p className={`truncate leading-tight ${place === 0 ? "text-lg" : "text-base"}`}>
                      {name(row)}
                      {row.me && <span className="sr-only"> ({scope === "district" ? "우리 동네" : "나"})</span>}
                    </p>
                    <p className="truncate text-xs text-ink/60">{sub(row)}</p>
                    {/* 단: 1등은 겨자색, 2등은 은색, 3등은 구리색. 내 줄은 빨갛다. */}
                    <div
                      className={`mt-1 flex flex-col items-center justify-start rounded-t-xl border-3 border-b-0 border-ink px-0.5 pt-1.5 ${PODIUM_HEIGHT[place] ?? PODIUM_HEIGHT[2]} ${
                        row.me ? "bg-ketchup text-slip" : (PODIUM_COLOR[place] ?? PODIUM_COLOR[2])
                      }`}
                    >
                      <span className={`font-sign leading-none ${place === 0 ? "text-6xl" : "text-5xl"}`}>
                        {row.rank}
                        <span className="ml-0.5 text-xl">등</span>
                      </span>
                      <span className={`mt-1.5 font-sign leading-none tabular-nums ${scoreSize(row.score, place)}`}>{won(row.score)}</span>
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="border-t-3 border-ink" />
            <ol className="mt-2 space-y-1.5">
              {rest.map((row, index) => (
                <li key={index} className={`flex items-center gap-2 rounded-lg border-2 border-ink px-2 py-1 ${row.me ? "bg-ketchup text-slip" : "bg-white"}`}>
                  <span className="w-9 shrink-0 text-center font-sign text-xl tabular-nums">{row.rank}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base leading-tight">
                      {name(row)}
                      {row.me && <span className="ml-1.5 text-xs">{scope === "district" ? "우리 동네" : "나"}</span>}
                    </span>
                    <span className={`block truncate text-xs ${row.me ? "text-slip/80" : "text-ink/60"}`}>{sub(row)}</span>
                  </span>
                  <span className="shrink-0 font-sign text-xl tabular-nums">{won(row.score)}</span>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>

      <button type="button" onClick={onClose} className={`chunk mt-4 h-12 w-full rounded-xl bg-ink text-xl text-slip ${FOCUS}`}>
        닫기
      </button>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="flex h-full items-center justify-center px-4 text-center text-base text-balance text-ink/60">{children}</p>;
}
