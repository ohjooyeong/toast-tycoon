"use client";

// 판이 도는 동안 화면에 얹히는 것: 시작 전 3, 2, 1과, 다시 시작하거나 그만두는 메뉴.

import { useEffect, useState } from "react";
import { countSound } from "@/game/sound";
import { COUNTDOWN_MS, PAUSE_LIMIT_MS, useGame } from "@/game/store";
import { BOARD, FOCUS } from "./menu";

/** 시작 전 3, 2, 1. 다 세면 "시작!"이 잠깐 떴다 사라진다. 세는 동안 첫 주문을 미리 읽을 수 있다. */
export function Countdown() {
  const startedAt = useGame((s) => s.startedAt);
  const active = useGame((s) => s.phase === "playing" && !s.practice && s.pausedAt === null);
  // 남은 초(3, 2, 1), 0은 "시작!", null은 아무것도 없음
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!active) return;
    const read = () => {
      const left = startedAt - performance.now();
      setCount(left > 0 ? Math.min(Math.ceil(left / 1000), COUNTDOWN_MS / 1000) : left > -600 ? 0 : null);
      return left > -600;
    };
    read();
    const timer = setInterval(() => {
      if (!read()) clearInterval(timer);
    }, 50);
    return () => {
      clearInterval(timer);
      setCount(null);
    };
  }, [active, startedAt]);

  useEffect(() => {
    if (count !== null) countSound(count === 0);
  }, [count]);

  if (!active || count === null) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-ink/25" role="status" aria-live="assertive">
      <div key={count} className={`count-pop font-sign leading-none text-slip [-webkit-text-stroke:6px_var(--color-ink)] [paint-order:stroke_fill] ${count === 0 ? "text-7xl text-mustard" : "text-9xl"}`}>
        {count === 0 ? "시작!" : count}
      </div>
    </div>
  );
}

/** 점수판 가운데의 메뉴 버튼과, 누르면 뜨는 메뉴. 열려 있는 동안 판이 멈춘다. 오래 멈춘 판은 랭킹에 올라가지 않는다. */
export function PlayMenu() {
  const playing = useGame((s) => s.phase === "playing" && !s.practice);
  const starting = useGame((s) => s.starting);
  const open = useGame((s) => s.pausedAt !== null);
  const pause = useGame((s) => s.pause);
  const resume = useGame((s) => s.resume);
  const restart = useGame((s) => s.restart);
  const quit = useGame((s) => s.quit);

  useEffect(() => {
    if (!playing) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Escape") return;
      if (useGame.getState().pausedAt === null) pause();
      else if (!useGame.getState().starting) resume();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing, pause, resume]);

  if (!playing) return null;
  return (
    <>
      <button
        type="button"
        onClick={pause}
        className={`absolute top-[max(0.5rem,env(safe-area-inset-top))] left-1/2 z-10 h-9 -translate-x-1/2 rounded-full border-3 border-ink bg-slip px-3 text-base shadow-[0_3px_0_var(--color-ink)] ${FOCUS}`}
      >
        메뉴
      </button>
      {open && (
        <div className="absolute inset-0 z-30 grid place-items-center bg-ink/55 px-6 select-none" role="dialog" aria-modal="true" aria-label="잠깐 멈춤">
          <div className={`w-full max-w-xs p-5 text-center ${BOARD}`}>
            <h2 className="font-sign text-3xl">잠깐 멈춤</h2>
            <p className="mt-1 text-base text-ink/75">멈춘 시간을 모두 합쳐 {PAUSE_LIMIT_MS / 1000}초를 넘으면 이 판은 랭킹에 올라가지 않아요</p>
            <button type="button" disabled={starting} onClick={() => void restart()} className={`chunk mt-4 h-14 w-full rounded-xl bg-ketchup font-sign text-2xl text-slip disabled:opacity-70 ${FOCUS}`}>
              {starting ? "준비 중…" : "다시 시작"}
            </button>
            <button type="button" disabled={starting} onClick={quit} className={`chunk mt-3 h-12 w-full rounded-xl bg-slip text-xl disabled:opacity-60 ${FOCUS}`}>
              그만하고 나가기
            </button>
            <button type="button" disabled={starting} onClick={resume} className={`chunk mt-3 h-12 w-full rounded-xl bg-ink text-xl text-slip disabled:opacity-60 ${FOCUS}`}>
              계속하기
            </button>
            <p className="mt-3 text-sm text-ink/70">다시 시작하거나 나가면 이 판은 기록되지 않아요.</p>
          </div>
        </div>
      )}
    </>
  );
}
