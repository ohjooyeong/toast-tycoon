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
          <div className="text-sm leading-none text-ink/70">점수</div>
          <div ref={scoreRef} className="mt-1 origin-left font-sign text-4xl leading-none tabular-nums">
            {score.toLocaleString("ko-KR")}
          </div>
        </div>
        <div className="text-right">
          <div className="text-sm leading-none text-ink/70">남은 시간</div>
          <div className={`mt-1 font-sign text-4xl leading-none tabular-nums ${hurry ? "text-ketchup" : ""}`}>
            {left}
            <span className="ml-0.5 text-xl">초</span>
          </div>
        </div>
      </div>
      <div className="mt-2 h-3.5 overflow-hidden rounded-full border-3 border-ink bg-slip">
        <div
          className={`h-full origin-left transition-transform duration-1000 ease-linear ${hurry ? "bg-ketchup" : "bg-mustard"}`}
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
  const color = combo >= 15 ? "#ff5a3c" : combo >= 10 ? "#ff7a45" : combo >= 5 ? "#ff9d3a" : "#f2b01e";

  return (
    <div className="pointer-events-none absolute inset-x-0 top-1 flex justify-center">
      <div
        className="transition-transform duration-200"
        style={{ transform: `scale(${1 + Math.min(combo, 30) * 0.04})`, transformOrigin: "50% 0%" }}
      >
        <div
          ref={ref}
          className="font-sign text-3xl leading-none tabular-nums [-webkit-text-stroke:6px_#1f2a44] [paint-order:stroke_fill]"
          style={{ color, textShadow: "0 3px 0 #1f2a44" }}
        >
          {combo}연속 <span className="text-xl text-slip">×{multiplier.toFixed(1)}</span>
        </div>
      </div>
    </div>
  );
}

/** 숫자를 잠깐 키웠다 되돌린다. 움직임 줄이기를 켠 사람에게는 하지 않는다. */
function bump(element: HTMLElement | null, scale: number) {
  if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  element.animate([{ transform: `scale(${scale})`, color: "#d9321f" }, { transform: "scale(1)" }], { duration: 260, easing: "cubic-bezier(0.2, 1.4, 0.4, 1)" });
}

const NO_ORDERS: readonly Order[] = [];
const TIMER_STEP = 6;

export function Orders() {
  // 주문 배열은 매 틱 새로 만들어지므로 내용이 같으면 다시 그리지 않는다.
  const orders = useGame(useShallow((s) => (s.phase === "ready" ? NO_ORDERS : s.game.orders)));
  // 대기 시간 막대는 0.2초마다 갱신하고 그 사이는 CSS가 이어 준다.
  const tick = useGame((s) => s.game.tick - (s.game.tick % TIMER_STEP));

  // 주문서는 한 번 놓인 칸을 끝까지 지킨다. 옆 주문이 나가도 당겨 앉지 않는다.
  // 나가거나 놓친 주문서는 바로 사라지지 않고, 도장이 찍힌 채 잠깐 그 칸에 남았다가 빠진다.
  const [placed, setPlaced] = useState<Readonly<Record<number, number>>>({});
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  useEffect(() => {
    /** 칸마다 놓인 주문 */
    const seats: (Order | null)[] = [null, null, null];
    /** 칸마다 도장 찍힌 주문서가 남아 있는 시각 */
    const stampedUntil = [0, 0, 0];
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const off = onGameEvents((events) => {
      const added: Ghost[] = [];
      const cleared: number[] = [];
      let moved = false;
      for (const event of events) {
        if (event.type === "ordered") {
          if (seats.some((order) => order?.id === event.order.id)) continue;
          const now = performance.now();
          // 빈 칸 중 도장이 남아 있지 않은 칸에 먼저 놓는다. 그런 칸이 없으면 도장을 작게 줄이고 놓는다. 새 주문서가 가려지면 안 된다.
          const free = seats.flatMap((order, slot) => (order ? [] : [slot]));
          const slot = free.find((index) => stampedUntil[index] <= now) ?? free[0];
          if (slot === undefined) continue;
          if (stampedUntil[slot] > now) {
            stampedUntil[slot] = 0;
            cleared.push(slot);
          }
          seats[slot] = event.order;
          moved = true;
        } else if (event.type === "over") {
          seats.fill(null);
          moved = true;
        } else if (event.type === "served" || event.type === "expired") {
          const slot = seats.findIndex((order) => order?.id === event.orderId);
          if (slot < 0) continue;
          const order = seats[slot]!;
          seats[slot] = null;
          stampedUntil[slot] = performance.now() + GHOST_MS;
          moved = true;
          added.push({ key: (ghostKey += 1), order, slot, outcome: event.type, gained: event.type === "served" ? event.gained : 0, compact: false });
        }
      }
      if (moved) setPlaced(Object.fromEntries(seats.flatMap((order, slot) => (order ? [[order.id, slot]] : []))));
      const shrink = (ghost: Ghost) => (cleared.includes(ghost.slot) ? { ...ghost, compact: true } : ghost);
      if (cleared.length > 0) setGhosts((list) => list.map(shrink));
      if (added.length === 0) return;
      // 같은 순간에 나가고 들어온 칸이면 처음부터 작은 도장으로 찍는다.
      const fresh = added.map(shrink);
      setGhosts((list) => [...list, ...fresh]);
      const timer = setTimeout(() => {
        timers.delete(timer);
        setGhosts((list) => list.filter((ghost) => !fresh.some((one) => one.key === ghost.key)));
      }, GHOST_MS);
      timers.add(timer);
    });
    return () => {
      off();
      timers.forEach(clearTimeout);
    };
  }, []);

  return (
    <div className="relative">
      <div className="grid h-[112px] grid-cols-3 gap-2 px-3 pt-2 pb-1">
        {orders.map((order) => (
          <OrderTicket key={order.id} order={order} tick={tick} slot={placed[order.id]} />
        ))}
      </div>
      <div className="pointer-events-none absolute inset-0 grid grid-cols-3 gap-2 px-3 pt-2 pb-1" aria-hidden>
        {ghosts.map((ghost) => (
          <GhostTicket key={ghost.key} ghost={ghost} />
        ))}
      </div>
    </div>
  );
}

/** compact는 그 칸에 새 주문서가 들어온 경우다. 주문서를 가리지 않게 도장만 아래 모서리에 작게 걸친다. */
type Ghost = { key: number; order: Order; slot: number; outcome: "served" | "expired"; gained: number; compact: boolean };
let ghostKey = 0;
const GHOST_MS = 850;

/** 방금 나갔거나 놓친 주문서. 나간 것은 초록 도장이 찍혀 위로 빠지고, 놓친 것은 빨간 도장이 찍혀 떨어진다. */
function GhostTicket({ ghost }: { ghost: Ghost }) {
  const menu = menuById(ghost.order.menuId);
  const served = ghost.outcome === "served";
  if (ghost.compact) {
    return (
      <div className="stamp-fade relative z-10 flex items-end justify-center" style={{ gridColumnStart: ghost.slot + 1, gridRowStart: 1 }}>
        <div className={`stamp stamp-in translate-y-1/2 bg-slip text-base whitespace-nowrap ${served ? "stamp-ok" : ""}`}>{served ? `완료! +${ghost.gained}` : "놓침"}</div>
      </div>
    );
  }
  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden rounded-lg border-3 ${
        served ? "ticket-served border-leaf bg-[#eaf6e4] shadow-[0_4px_0_var(--color-leaf)]" : "ticket-missed border-ketchup bg-[#fbe3de] shadow-[0_4px_0_var(--color-ketchup)]"
      }`}
      style={{ gridColumnStart: ghost.slot + 1, gridRowStart: 1 }}
    >
      <div className="max-w-full truncate px-1 text-sm text-ink/70">{menu.name}</div>
      <div className={`stamp stamp-in mt-0.5 text-2xl ${served ? "stamp-ok" : ""}`}>{served ? "완료!" : "놓침"}</div>
      {served && <div className="mt-1 font-sign text-xl leading-none text-leaf">+{ghost.gained}</div>}
    </div>
  );
}

function OrderTicket({ order, tick, slot }: { order: Order; tick: number; slot: number | undefined }) {
  const menu = menuById(order.menuId);
  const ratio = Math.max((order.expiresAt - tick) / (order.expiresAt - order.spawnedAt), 0);
  const urgent = ratio < 0.3;

  return (
    <div
      className={`ticket-in relative flex flex-col overflow-hidden rounded-lg border-3 bg-slip ${
        urgent ? "border-ketchup shadow-[0_4px_0_var(--color-ketchup)]" : "border-ink shadow-[0_4px_0_var(--color-ink)]"
      }`}
    
      style={slot === undefined ? undefined : { gridColumnStart: slot + 1, gridRowStart: 1 }}
    >
      {/* 주문서 머리: 빨간 줄무늬 띠에 메뉴 이름을 적는다. 이름 줄을 따로 두지 않아 그림 자리가 넓다. */}
      <div className={`ticket-band truncate px-2 py-1 leading-tight text-slip ${menu.name.length > 6 ? "text-sm tracking-tight" : "text-base"}`}>{menu.name}</div>
      {/* 그림이 넷까지는 한 줄에 놓고 너비에 맞춰 줄인다. 다섯부터는 작아져서 알아보기 어려우니 세 개씩 두 줄로 놓는다. */}
      {menu.toppings.length >= 4 ? (
        <div className="grid min-h-0 flex-1 grid-cols-[repeat(3,auto)] place-content-center gap-x-1 gap-y-0.5">
          {[...menu.toppings, "sauce" as const].map((item) => (
            <FoodIcon key={item} name={item} size={24} />
          ))}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 items-center justify-center gap-px px-1.5">
          {[...menu.toppings, "sauce" as const].map((item) => (
            <FoodIcon key={item} name={item} fluid max={menu.toppings.length > 2 ? 26 : 30} />
          ))}
        </div>
      )}
      <div className="mx-2 mb-1.5 h-2 overflow-hidden rounded-full bg-ink/15">
        <div
          className={`h-full origin-left rounded-full transition-transform duration-200 ease-linear ${urgent ? "bg-ketchup" : "bg-ink"}`}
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
      <div className="rounded-full border-3 border-ink bg-slip px-4 py-1.5 text-center text-lg text-ink shadow-[0_3px_0_var(--color-ink)]">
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

    // 주문 번호로 메뉴 이름을 찾는다. 나간 주문은 규칙의 주문 목록에서 이미 빠져 있다.
    const menuOf = new Map<number, string>();
    const off = onGameEvents((events) => {
      for (const event of events) {
        if (event.type === "ordered") menuOf.set(event.order.id, menuById(event.order.menuId).name);
        // 점수와 뒤집기 판정은 그 칸 위에 뜬다 (game/Effects). 여기서는 판 전체의 소식을 알린다.
        else if (event.type === "served" && event.bonus > 0) show(`${event.combo}연속! 보너스 +${event.bonus}`, "good");
        else if (event.type === "served") show(`${menuOf.get(event.orderId) ?? "주문"} 나갔어요!`, "good");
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
          className={`notice-pop rounded-full border-3 border-ink px-4 py-1 shadow-[0_3px_0_var(--color-ink)] ${
            note.tone === "good" ? "bg-mustard font-sign text-2xl text-ink" : "bg-slip text-lg text-ketchup"
          }`}
        >
          {note.text}
        </div>
      ) : null}
    </div>
  );
}
