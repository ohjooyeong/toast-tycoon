"use client";

// 점수판, 주문서, 연속 기록, 안내 문구.

import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { RUN_SECONDS, RUN_TICKS, SCORE, TICKS_PER_SECOND, menuById } from "@/core/rules";
import type { Order } from "@/core/types";
import { nextHint } from "@/game/guide";
import { REJECT_MESSAGE, TOOL_LABEL } from "@/game/labels";
import { onGameEvents, useGame } from "@/game/store";
import { FoodIcon } from "./FoodIcon";

export function ScoreBoard() {
  // 틱(초당 30번)이 아니라 초가 바뀔 때만 다시 그린다.
  const left = useGame((s) => Math.ceil((RUN_TICKS - s.game.tick) / TICKS_PER_SECOND));
  const score = useGame((s) => s.game.score);

  const scoreRef = useRef<HTMLDivElement>(null);
  // 점수가 오르면 숫자가 통 튄다.
  useEffect(() => {
    if (score > 0) bump(scoreRef.current, 1.28);
  }, [score]);

  const hurry = left <= 10;

  return (
    <div className="px-3 pt-[max(0.5rem,env(safe-area-inset-top))]">
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-medium text-stone-400">점수</div>
          <div ref={scoreRef} className="origin-left text-3xl leading-none font-extrabold tabular-nums">
            {score.toLocaleString("ko-KR")}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[11px] font-medium text-stone-400">남은 시간</div>
          <div className={`text-3xl leading-none font-extrabold tabular-nums ${hurry ? "text-red-400" : ""}`}>
            {left}
            <span className="text-base font-bold">초</span>
          </div>
        </div>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-700">
        <div
          className={`h-full origin-left rounded-full transition-transform duration-1000 ease-linear ${hurry ? "bg-red-400" : "bg-amber-400"}`}
          style={{ transform: `scaleX(${left / RUN_SECONDS})` }}
        />
      </div>
    </div>
  );
}

/**
 * 연속 기록. 눈이 가 있는 철판 바로 위에 크게 띄운다.
 * 연속 기록이 오를수록 글씨가 계속 커지고 주황에서 빨강으로 달아오른다.
 */
export function ComboBadge() {
  const combo = useGame((s) => (s.phase === "playing" ? s.game.combo : 0));
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (combo > 0) bump(ref.current, 1.4);
  }, [combo]);

  if (combo === 0) return null;
  const maxSteps = Math.round((SCORE.maxMultiplier - 1) / SCORE.comboStep);
  const multiplier = 1 + Math.min(combo, maxSteps) * SCORE.comboStep;
  const color = combo >= 15 ? "#f87171" : combo >= 10 ? "#fb7185" : combo >= 5 ? "#fb923c" : "#fbbf24";

  return (
    <div className="pointer-events-none absolute inset-x-0 top-1 flex justify-center">
      <div
        className="transition-transform duration-200"
        style={{ transform: `scale(${1 + Math.min(combo, 30) * 0.04})`, transformOrigin: "50% 0%" }}
      >
        <div
          ref={ref}
          className="text-2xl leading-none font-black tabular-nums [-webkit-text-stroke:5px_#1c1917] [paint-order:stroke_fill]"
          style={{ color, textShadow: combo >= 5 ? `0 0 ${Math.min(combo, 30)}px rgba(251, 146, 60, 0.9)` : undefined }}
        >
          {combo}연속 <span className="text-base text-amber-100">×{multiplier.toFixed(1)}</span>
        </div>
      </div>
    </div>
  );
}

/** 숫자를 잠깐 키웠다 되돌린다. 움직임 줄이기를 켠 사람에게는 하지 않는다. */
function bump(element: HTMLElement | null, scale: number) {
  if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  element.animate([{ transform: `scale(${scale})`, color: "#fde68a" }, { transform: "scale(1)" }], { duration: 260, easing: "cubic-bezier(0.2, 1.4, 0.4, 1)" });
}

const NO_ORDERS: readonly Order[] = [];
const TIMER_STEP = 6;

export function Orders() {
  // 주문 배열은 매 틱 새로 만들어지므로 내용이 같으면 다시 그리지 않는다.
  const orders = useGame(useShallow((s) => (s.phase === "ready" ? NO_ORDERS : s.game.orders)));
  // 대기 시간 막대는 0.2초마다 갱신하고 그 사이는 CSS가 이어 준다.
  const tick = useGame((s) => s.game.tick - (s.game.tick % TIMER_STEP));

  return (
    <div className="grid h-[104px] grid-cols-3 gap-2 px-3 pt-2">
      {orders.map((order) => (
        <OrderTicket key={order.id} order={order} tick={tick} />
      ))}
    </div>
  );
}

function OrderTicket({ order, tick }: { order: Order; tick: number }) {
  const menu = menuById(order.menuId);
  const ratio = Math.max((order.expiresAt - tick) / (order.expiresAt - order.spawnedAt), 0);
  const urgent = ratio < 0.3;

  return (
    <div
      className={`ticket-in relative flex flex-col overflow-hidden rounded-md bg-[#fbf3dc] text-stone-900 shadow-md ${
        urgent ? "ring-2 ring-red-500" : ""
      }`}
    >
      {/* 주문서 머리: 빨간 줄무늬 띠와 주문 번호 */}
      <div className="ticket-band flex items-center justify-between px-2 py-0.5 text-[10px] font-bold text-white">
        <span>주문</span>
        <span className="tabular-nums">#{order.id}</span>
      </div>
      <div className="truncate px-2 pt-1 text-[14px] leading-tight font-extrabold">{menu.name}</div>
      {/* 올릴 것을 순서대로 그림으로 보여 준다. 소스는 모든 메뉴의 마무리다. */}
      <div className="flex flex-1 flex-wrap content-center items-center gap-x-0.5 px-1.5">
        {menu.toppings.map((topping) => (
          <FoodIcon key={topping} name={topping} size={menu.toppings.length > 2 ? 21 : 26} />
        ))}
        <span className="px-0.5 text-[11px] font-bold text-stone-400">+</span>
        <FoodIcon name="sauce" size={menu.toppings.length > 2 ? 21 : 26} />
      </div>
      <div className="mx-2 mb-1.5 h-1.5 overflow-hidden rounded-full bg-stone-900/15">
        <div
          className={`h-full origin-left rounded-full transition-transform duration-200 ease-linear ${urgent ? "bg-red-600" : "bg-stone-800"}`}
          style={{ transform: `scaleX(${ratio})` }}
        />
      </div>
      <span className="sr-only">
        {menu.toppings.map((t) => TOOL_LABEL[t]).join(", ")}, 소스
      </span>
    </div>
  );
}

/** 지금 할 일을 한 줄로 알려 준다. 설명을 읽지 않아도 따라 하면 된다. */
export function GuideBar() {
  const text = useGame((s) => (s.guide && s.phase === "playing" ? nextHint(s.game, s.selected).text : ""));
  if (!text) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center px-3">
      <div className="rounded-full border border-amber-300/60 bg-stone-950/85 px-4 py-2 text-center text-[15px] font-bold text-amber-100 shadow-lg">
        {text}
      </div>
    </div>
  );
}

type Note = { id: number; text: string; tone: "good" | "bad" };

/** 방금 일어난 일을 철판 위에 잠깐 띄운다. */
export function Notice() {
  const [note, setNote] = useState<Note | null>(null);

  useEffect(() => {
    let id = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = (text: string, tone: Note["tone"]) => {
      id += 1;
      setNote({ id, text, tone });
      clearTimeout(timer);
      timer = setTimeout(() => setNote(null), 900);
    };

    const off = onGameEvents((events) => {
      for (const event of events) {
        // 점수와 뒤집기 판정은 그 칸 위에 뜬다 (game/Effects). 여기서는 판 전체의 소식만 알린다.
        if (event.type === "served" && event.bonus > 0) show(`${event.combo}연속! 보너스 +${event.bonus}`, "good");
        else if (event.type === "rejected" && REJECT_MESSAGE[event.reason]) show(REJECT_MESSAGE[event.reason], "bad");
        else if (event.type === "wasted") show("맞는 주문이 없어요", "bad");
        else if (event.type === "expired") show("주문을 놓쳤어요", "bad");
      }
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);

  // 알림 영역은 늘 두어야 화면 낭독기가 새 문구를 읽는다.
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[4.5rem] flex justify-center" aria-live="polite">
      {note ? (
        <div
          key={note.id}
          className={`notice-pop rounded-full px-4 py-1.5 font-bold shadow-lg ${
            note.tone === "good" ? "bg-amber-400 text-xl text-stone-900" : "bg-stone-900/90 text-sm text-red-200"
          }`}
        >
          {note.text}
        </div>
      ) : null}
    </div>
  );
}
