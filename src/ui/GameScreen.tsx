"use client";

// 게임 화면 전체: 점수판, 주문서, 철판, 재료 버튼. 판이 없을 때는 로비나 결과 화면이 그 위를 덮는다.

import { useEffect, useRef, useState } from "react";
import { Scene } from "@/game/Scene";
import { attachAnalytics } from "@/game/analytics";
import { useKeyboard } from "@/game/keys";
import { attachMusic } from "@/game/music";
import { attachSound } from "@/game/sound";
import { onGameEvents, useGame } from "@/game/store";
import { Customers } from "./Customers";
import { ComboBadge, ComboHeat, GuideBar, Notice, Orders, ScoreBoard } from "./Hud";
import { Lobby } from "./Lobby";
import { Countdown, PlayMenu } from "./PlayMenu";
import { ResultScreen } from "./ResultScreen";
import { ToolBar } from "./ToolBar";
import { attachSeats } from "./seats";

export default function GameScreen() {
  const phase = useGame((s) => s.phase);
  const practice = useGame((s) => s.practice);
  const endPractice = useGame((s) => s.endPractice);
  useKeyboard();
  useEffect(() => attachSound(), []);
  useEffect(() => attachMusic(), []);
  useEffect(() => attachAnalytics(), []);
  useEffect(() => attachSeats(), []);
  // 조리대 뒤 모서리의 화면 높이. 그 위에 손님이 선다.
  const [counterY, setCounterY] = useState(0);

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
    <div className="paper-dots relative mx-auto flex h-dvh w-full max-w-[480px] flex-col overflow-hidden bg-paper font-menu text-ink select-none">
      <ScoreBoard />
      <Orders />
      {/* 조리대 너머는 가게 밖이다. 손님이 거기 서서 기다린다. 위아래를 굵은 선으로 끊어 창처럼 보이게 한다. */}
      <div ref={stage} className="street relative mt-2 min-h-0 flex-1 overflow-hidden border-y-3 border-ink">
        <Customers height={counterY} />
        <Scene onCounter={setCounterY} />
        <ComboHeat />
        <ComboBadge top={counterY} />
        <Notice top={counterY} />
        <GuideBar />
        <Countdown />
        {practice && phase === "playing" && (
          <button
            type="button"
            onClick={endPractice}
            className="absolute top-2 right-2 rounded-full border-3 border-ink bg-slip px-3 py-1 text-base shadow-[0_3px_0_var(--color-ink)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ketchup"
          >
            연습 건너뛰기
          </button>
        )}
      </div>
      <ToolBar />
      <PlayMenu />
      {phase === "ready" && <Lobby />}
      {phase === "over" && <ResultScreen />}
    </div>
  );
}
