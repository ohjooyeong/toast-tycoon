"use client";

// 게임 화면 전체: 점수판, 주문서, 철판, 재료 버튼, 시작과 결과 화면.

import { useEffect, useRef, useState } from "react";
import { Scene } from "@/game/Scene";
import { DIFFICULTIES } from "@/core/types";
import { useHasKeyboard, useKeyboard } from "@/game/keys";
import { DIFFICULTY_HINT, DIFFICULTY_LABEL } from "@/game/labels";
import { attachSound } from "@/game/sound";
import { onGameEvents, useGame } from "@/game/store";
import { useProfile } from "@/game/profile";
import { districtLabel } from "@/meta/districts";
import { FoodIcon } from "./FoodIcon";
import { ComboBadge, GuideBar, Notice, Orders, ScoreBoard } from "./Hud";
import { ProfileForm } from "./ProfileForm";
import { RankPanel } from "./RankPanel";
import { ToolBar } from "./ToolBar";

export default function GameScreen() {
  const phase = useGame((s) => s.phase);
  useKeyboard();
  useEffect(() => attachSound(), []);

  // 주문이 나가면 화면이 살짝 튀고, 태우거나 놓치면 좌우로 흔들린다.
  const stage = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      onGameEvents((events) => {
        const element = stage.current;
        if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        if (events.some((e) => e.type === "burnt" || e.type === "expired")) {
          element.animate(
            [0, -7, 6, -4, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
            { duration: 320, easing: "ease-out" },
          );
        } else if (events.some((e) => e.type === "served" && e.bonus > 0)) {
          element.animate([{ transform: "scale(1.05) translateY(-5px)" }, { transform: "scale(0.99)" }, { transform: "none" }], { duration: 320, easing: "ease-out" });
        } else if (events.some((e) => e.type === "served")) {
          element.animate([{ transform: "scale(1.025) translateY(-3px)" }, { transform: "none" }], { duration: 220, easing: "ease-out" });
        } else if (events.some((e) => e.type === "flipped" && e.timing === "perfect")) {
          element.animate([{ transform: "scale(1.012)" }, { transform: "none" }], { duration: 160, easing: "ease-out" });
        }
      }),
    [],
  );

  // 판이 진행되는 동안 매 화면 갱신마다 시계를 읽어 규칙을 진행시킨다.
  useEffect(() => {
    if (phase !== "playing") return;
    let handle = requestAnimationFrame(function loop() {
      useGame.getState().frame();
      handle = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(handle);
  }, [phase]);

  return (
    <div className="mx-auto flex h-dvh w-full max-w-[480px] flex-col overflow-hidden select-none">
      <ScoreBoard />
      <Orders />
      <div ref={stage} className="relative mt-2 min-h-0 flex-1">
        <Scene />
        <ComboBadge />
        <Notice />
        <GuideBar />
        {phase === "ready" && <StartPanel />}
        {phase === "over" && <ResultPanel />}
      </div>
      <ToolBar />
    </div>
  );
}

function StartPanel() {
  const [editing, setEditing] = useState(false);
  const [ranking, setRanking] = useState(false);
  const difficulty = useGame((s) => s.difficulty);
  if (ranking && !editing) {
    return (
      <Panel>
        <RankPanel initialDifficulty={difficulty} onClose={() => setRanking(false)} onPickDistrict={() => setEditing(true)} />
      </Panel>
    );
  }
  if (editing) {
    return (
      <Panel>
        <ProfileForm claimRunId={null} onDone={() => setEditing(false)} onCancel={() => setEditing(false)} />
      </Panel>
    );
  }
  return (
    <Panel>
      <div className="flex justify-center">
        <FoodIcon name="bread" size={56} />
      </div>
      <h1 className="mt-1 text-2xl font-extrabold text-balance">일당백 토스트</h1>
      <p className="mt-2 text-sm text-stone-300">60초 동안 주문을 최대한 많이 내보내세요.</p>
      <p className="mt-1 text-sm text-stone-300">철판의 빵을 누르기만 하면 됩니다.</p>
      <KeyHelp />
      <ProfileLine onEdit={() => setEditing(true)} />
      <DifficultyPicker />
      <StartButton>시작</StartButton>
      <RankButton onClick={() => setRanking(true)} />
      <GuideToggle />
      <SoundToggle />
    </Panel>
  );
}

/** 컴퓨터에서만 보이는 키보드 안내 */
function KeyHelp() {
  if (!useHasKeyboard()) return null;
  return (
    <p className="mt-3 rounded-lg bg-stone-800 px-3 py-2 text-xs text-stone-300">
      키보드로도 됩니다. 철판은 <b className="text-amber-300">Q W E R</b> / <b className="text-amber-300">A S D F</b>, 재료는{" "}
      <b className="text-amber-300">1~6</b>, 시작은 <b className="text-amber-300">Enter</b>
    </p>
  );
}

/** 난이도 고르기. 랭킹은 난이도별로 따로 매긴다. */
function DifficultyPicker() {
  const difficulty = useGame((s) => s.difficulty);
  const setDifficulty = useGame((s) => s.setDifficulty);
  return (
    <fieldset className="mt-4">
      <legend className="mx-auto text-xs text-stone-400">난이도 (랭킹은 난이도별로 따로)</legend>
      <div className="mt-1.5 grid grid-cols-3 gap-1.5">
        {DIFFICULTIES.map((level) => (
          <button
            key={level}
            type="button"
            aria-pressed={difficulty === level}
            onClick={() => setDifficulty(level)}
            className={`h-10 rounded-lg border text-sm font-bold focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none ${
              difficulty === level ? "border-amber-400 bg-amber-400/15 text-amber-300" : "border-stone-700 text-stone-300 hover:border-stone-500"
            }`}
          >
            {DIFFICULTY_LABEL[level]}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-xs text-stone-400">{DIFFICULTY_HINT[difficulty]}</p>
    </fieldset>
  );
}

function GuideToggle() {
  const guide = useGame((s) => s.guide);
  const setGuide = useGame((s) => s.setGuide);
  return (
    <button
      type="button"
      aria-pressed={guide}
      onClick={() => setGuide(!guide)}
      className="mt-3 rounded-md px-2 py-1 text-xs text-stone-400 underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
    >
      플레이 중 안내: {guide ? "켜짐" : "꺼짐"}
    </button>
  );
}

/** 지금 닉네임과 동네. 없으면 정하라고 권한다. */
function ProfileLine({ onEdit }: { onEdit: () => void }) {
  const profile = useProfile((s) => s.profile);
  return (
    <button
      type="button"
      onClick={onEdit}
      className="mt-3 w-full rounded-lg border border-stone-700 px-3 py-2 text-sm hover:border-stone-500 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
    >
      {profile ? (
        <>
          <b className="text-amber-300">{profile.nickname}</b>
          <span className="text-stone-300"> · {districtLabel(profile.districtCode)}</span>
          <span className="text-stone-500"> · 바꾸기</span>
        </>
      ) : (
        <span className="text-stone-300">닉네임과 동네 정하기</span>
      )}
    </button>
  );
}

/** 이번 판이 서버에 기록됐는지 알려 준다. 서버 없이 한 판이면 아무것도 보이지 않는다. */
function RecordLine({ onClaim }: { onClaim: () => void }) {
  const record = useGame((s) => s.record);
  const ranked = useGame((s) => s.ranked);
  if (record === "none") return null;
  if (record === "saved" && !ranked) {
    return (
      <button
        type="button"
        onClick={onClaim}
        className="mt-3 w-full rounded-lg border border-amber-400/60 bg-amber-400/10 px-3 py-2 text-sm font-bold text-amber-200 hover:bg-amber-400/20 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
      >
        닉네임을 정해 이 점수 올리기
      </button>
    );
  }
  const text = { sending: "기록 보내는 중…", saved: "기록 저장됨", offline: "서버에 닿지 못해 기록되지 않았어요", rejected: "기록이 확인되지 않았어요" }[record];
  return (
    <p className={`mt-3 text-xs ${record === "saved" ? "text-emerald-300" : record === "sending" ? "text-stone-400" : "text-red-300"}`} aria-live="polite">
      {text}
    </p>
  );
}

function ResultPanel() {
  const [claiming, setClaiming] = useState(false);
  const [ranking, setRanking] = useState(false);
  const runId = useGame((s) => s.runId);
  const game = useGame((s) => s.game);
  const perfects = useGame((s) => s.perfects);
  const rows = [
    ["내보낸 주문", `${game.served}건`],
    ["놓친 주문", `${game.missed}건`],
    ["최대 연속", `${game.maxCombo}건`],
    ["완벽하게 뒤집기", `${perfects}번`],
  ];
  if (ranking && !claiming) {
    return (
      <Panel>
        <RankPanel initialDifficulty={game.difficulty} onClose={() => setRanking(false)} onPickDistrict={() => setClaiming(true)} />
      </Panel>
    );
  }
  if (claiming) {
    return (
      <Panel>
        <ProfileForm
          claimRunId={runId}
          onDone={(claimed) => {
            if (claimed) useGame.setState({ ranked: true });
            setClaiming(false);
          }}
          onCancel={() => setClaiming(false)}
        />
      </Panel>
    );
  }
  return (
    <Panel>
      <p className="text-sm text-stone-300">영업 종료 · {DIFFICULTY_LABEL[game.difficulty]}</p>
      <div className="mt-1 text-5xl font-extrabold text-amber-400 tabular-nums">
        <CountUp value={game.score} />
        <span className="text-xl">점</span>
      </div>
      <dl className="mt-4 space-y-1 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-6">
            <dt className="text-stone-300">{label}</dt>
            <dd className="font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <RecordLine onClaim={() => setClaiming(true)} />
      <DifficultyPicker />
      <StartButton>다시 하기</StartButton>
      <RankButton onClick={() => setRanking(true)} />
      <GuideToggle />
      <SoundToggle />
    </Panel>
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

function SoundToggle() {
  const sound = useGame((s) => s.sound);
  const setSound = useGame((s) => s.setSound);
  return (
    <button
      type="button"
      aria-pressed={sound}
      onClick={() => setSound(!sound)}
      className="mt-3 rounded-md px-2 py-1 text-xs text-stone-400 underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
    >
      소리와 진동: {sound ? "켜짐" : "꺼짐"}
    </button>
  );
}

function RankButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-2 h-10 w-full rounded-xl border border-stone-600 text-sm font-bold text-stone-200 hover:border-stone-400 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
    >
      이번 주 랭킹
    </button>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center overscroll-contain bg-stone-950/70 p-5">
      <div className="w-full max-w-xs rounded-2xl border border-stone-700 bg-stone-900 p-5 text-center shadow-xl">
        {children}
      </div>
    </div>
  );
}

function StartButton({ children }: { children: React.ReactNode }) {
  const begin = useGame((s) => s.begin);
  const starting = useGame((s) => s.starting);
  return (
    <button
      type="button"
      disabled={starting}
      onClick={() => void begin()}
      className="mt-4 h-12 w-full rounded-xl bg-amber-400 text-lg font-extrabold text-stone-900 hover:bg-amber-300 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none active:translate-y-px"
    >
      {children}
    </button>
  );
}
