"use client";

// 점수판, 주문서, 연속 기록, 안내 문구.

import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { RUN_SECONDS, RUN_TICKS, SCORE, TICKS_PER_SECOND, menuById } from "@/core/rules";
import type { GameState, Order } from "@/core/types";
import { heatOf, onComboBreak } from "@/game/combo";
import { nextHint } from "@/game/guide";
import { REJECT_MESSAGE, TOOL_LABEL } from "@/game/labels";
import { onGameEvents, useGame } from "@/game/store";
import { FoodIcon } from "./FoodIcon";
import { type Ghost, useSeats } from "./seats";

export function ScoreBoard() {
  // 틱(초당 30번)이 아니라 초가 바뀔 때만 다시 그린다.
  const left = useGame((s) => Math.ceil((RUN_TICKS - s.game.tick) / TICKS_PER_SECOND));
  const score = useGame((s) => s.game.score);

  const scoreRef = useRef<HTMLDivElement>(null);
  // 점수가 오르면 숫자가 통 튄다.
  useEffect(() => {
    if (score > 0) bump(scoreRef.current, 1.28);
  }, [score]);

  const practice = useGame((s) => s.practice);
  const hurry = left <= 10 && !practice;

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
          <div className="text-sm leading-none text-ink/70">{practice ? "시간 제한 없음" : "남은 시간"}</div>
          {practice ? (
            <div className="mt-1 font-sign text-4xl leading-none text-leaf">연습 중</div>
          ) : (
            <div className={`mt-1 font-sign text-4xl leading-none tabular-nums ${hurry ? "text-ketchup" : ""}`}>
              {left}
              <span className="ml-0.5 text-xl">초</span>
            </div>
          )}
        </div>
      </div>
      <div className="mt-2 h-3.5 overflow-hidden rounded-full border-3 border-ink bg-slip">
        <div
          className={`h-full origin-left transition-transform duration-1000 ease-linear ${hurry ? "bg-ketchup" : "bg-mustard"}`}
          style={{ transform: `scaleX(${practice ? 1 : left / RUN_SECONDS})` }}
        />
      </div>
    </div>
  );
}

/**
 * 연속 기록. 조리대 뒤 모서리(top) 바로 위에 한 줄로 얹는다. 철판도 손님 얼굴도 가리지 않는다.
 * 오를수록 주황에서 빨강으로 달아오르고, 다섯 칸은 다음 연속 보너스까지 남은 주문이다.
 * 보너스와 끊김도 다른 자리를 덮지 않고 이 줄에서 잠깐 바뀌어 보인다.
 */
export function ComboBadge({ top }: { top: number }) {
  const combo = useGame((s) => (s.phase === "playing" ? s.game.combo : 0));
  const [flash, setFlash] = useState<{ id: number; text: string; tone: "bonus" | "lost" } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (combo > 0) bump(ref.current, 1.35);
  }, [combo]);
  useEffect(() => {
    let id = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = (text: string, tone: "bonus" | "lost") => {
      setFlash({ id: (id += 1), text, tone });
      clearTimeout(timer);
      timer = setTimeout(() => setFlash(null), 1000);
    };
    const offBreak = onComboBreak((length) => show(`${length}연속 끊김`, "lost"));
    const offEvents = onGameEvents((events) => {
      for (const event of events) if (event.type === "served" && event.bonus > 0) show(`${event.combo}연속 보너스 +${event.bonus}`, "bonus");
    });
    return () => {
      offBreak();
      offEvents();
      clearTimeout(timer);
    };
  }, []);

  const letters = "font-sign leading-none whitespace-nowrap tabular-nums [-webkit-text-stroke:5px_#1f2a44] [paint-order:stroke_fill]";
  const maxSteps = Math.round((SCORE.maxMultiplier - 1) / SCORE.comboStep);
  const multiplier = 1 + Math.min(combo, maxSteps) * SCORE.comboStep;
  const color = ["#f2b01e", "#ff9d3a", "#ff7a45", "#ff5a3c"][heatOf(combo)];
  const filled = ((combo - 1) % SCORE.streakEvery) + 1;
  // 끊긴 뒤 바로 새 기록이 시작되면 새 기록을 보여 준다.
  const shown = flash && (flash.tone === "bonus" ? combo > 0 : combo === 0) ? flash : null;

  return (
    <div className="pointer-events-none absolute inset-x-0 flex h-8 -translate-y-full items-center justify-center" style={{ top }}>
      <span className="sr-only" aria-live="polite">
        {shown?.text}
      </span>
      {shown ? (
        <div key={shown.id} aria-hidden className={`text-3xl ${letters} ${shown.tone === "bonus" ? "streak-slam text-mustard" : "combo-lost text-[#c9ced8]"}`}>
          {shown.text}
        </div>
      ) : combo > 0 ? (
        <div ref={ref} className="flex items-center gap-2">
          <div className={`flex items-baseline gap-1 ${letters}`} style={{ color }}>
            <span className="text-4xl">{combo}</span>
            <span className="text-xl">연속</span>
            <span className="ml-0.5 text-xl text-slip">×{multiplier.toFixed(1)}</span>
          </div>
          <div className="flex gap-0.5 rounded-full bg-ink p-1" aria-hidden>
            {Array.from({ length: SCORE.streakEvery }, (_, index) => (
              <span key={index} className="h-2 w-3.5 rounded-full" style={{ background: index < filled ? color : "#5b6580" }} />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** 연속 기록이 길어지면 철판 둘레가 달아오른다. 5연속부터 세 단계 */
export function ComboHeat() {
  const heat = useGame((s) => (s.phase === "playing" ? heatOf(s.game.combo) : 0));
  return <div aria-hidden data-heat={heat} className="combo-heat pointer-events-none absolute inset-0" />;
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

  // 자리는 손님과 함께 쓴다 (ui/seats).
  const placed = useSeats((s) => s.placed);
  const ghosts = useSeats((s) => s.ghosts);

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

/** 방금 나갔거나 놓친 주문서. 나간 것은 초록 도장이 찍혀 위로 빠지고, 놓친 것은 빨간 도장이 찍혀 떨어진다. */
function GhostTicket({ ghost }: { ghost: Ghost }) {
  const menu = menuById(ghost.order.menuId);
  const served = ghost.outcome === "served";
  if (ghost.compact) {
    return (
      <div className="stamp-fade relative z-20 flex items-end justify-end pr-1" style={{ gridColumnStart: ghost.slot + 1, gridRowStart: 1 }}>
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
      <div className="flex max-w-full items-center gap-1 px-1 text-sm text-ink/70">
        <span className="truncate">{menu.name}</span>
      </div>
      <div className={`stamp stamp-in mt-0.5 text-2xl ${served ? "stamp-ok" : ""}`}>{served ? "완료!" : "놓침"}</div>
      {served && <div className="mt-1 font-sign text-xl leading-none text-leaf">+{ghost.gained}</div>}
    </div>
  );
}

function OrderTicket({ order, tick, slot }: { order: Order; tick: number; slot: number | undefined }) {
  const menu = menuById(order.menuId);
  const ratio = Math.max((order.expiresAt - tick) / (order.expiresAt - order.spawnedAt), 0);
  const urgent = ratio < 0.3;
  const count = menu.toppings.length;

  return (
    <div
      className={`ticket-in relative flex flex-col rounded-lg border-3 bg-slip ${
        urgent ? "border-ketchup shadow-[0_4px_0_var(--color-ketchup)]" : "border-ink shadow-[0_4px_0_var(--color-ink)]"
      }`}
    
      style={slot === undefined ? undefined : { gridColumnStart: slot + 1, gridRowStart: 1 }}
    >
      {/* 주문서 머리: 빨간 줄무늬 띠에 메뉴 이름을 적는다. 이름 줄을 따로 두지 않아 그림 자리가 넓다. */}
      <div className={`ticket-band truncate rounded-t-[5px] px-2 py-1 leading-tight text-slip ${menu.name.length > 6 ? "text-sm tracking-tight" : "text-base"}`}>{menu.name}</div>
      {/* 재료는 넷까지 두 개씩, 다섯부터는 세 개씩 놓아 두 줄을 넘지 않는다. */}
      {/* 왼쪽은 올릴 재료, 오른쪽 겨자색 칸은 마무리 소스다. 아래 소스 버튼과 같은 색이라 짝이 보인다. */}
      <div className="flex min-h-0 flex-1 items-center gap-1 px-1.5">
        <div className={`grid min-w-0 flex-1 place-items-center gap-x-0.5 gap-y-px ${count === 1 ? "grid-cols-1" : count <= 4 ? "grid-cols-2" : "grid-cols-3"}`}>
          {menu.toppings.map((item, index) => (
            // 재료가 셋이면 셋째는 둘째 줄 가운데에 놓는다.
            <div key={item} className={`flex w-full justify-center ${count === 3 && index === 2 ? "col-span-2" : ""}`}>
              <FoodIcon name={item} fluid max={count === 1 ? 32 : count === 2 ? 28 : count <= 4 ? 24 : 18} />
            </div>
          ))}
        </div>
        <div className="flex shrink-0 items-center self-stretch py-1">
          <div className="flex h-full max-h-[46px] items-center rounded-md border-2 border-ink bg-mustard px-0.5">
            <FoodIcon name="sauce" size={22} />
          </div>
        </div>
      </div>
      {/* 남은 대기 시간. 손님은 철판 너머에 서 있다 (ui/Customers). */}
      <div className="relative mx-2 mb-1.5 h-2 rounded-full bg-ink/15">
        <div className="h-full overflow-hidden rounded-full">
          <div
            className={`h-full origin-left rounded-full transition-transform duration-200 ease-linear ${urgent ? "bg-ketchup" : "bg-ink"}`}
            style={{ transform: `scaleX(${ratio})` }}
          />
        </div>
      </div>
      <span className="sr-only">
        {menu.toppings.map((t) => TOOL_LABEL[t]).join(", ")}, 소스
      </span>
    </div>
  );
}

/** 지금 할 일을 한 줄로 알려 준다. 설명을 읽지 않아도 따라 하면 된다. */
export function GuideBar() {
  const text = useGame((s) => ((s.guide || s.practice) && s.phase === "playing" ? nextHint(s.game, s.selected).text : ""));
  if (!text) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center px-3">
      <div className="rounded-full border-3 border-ink bg-slip px-4 py-1.5 text-center text-lg text-ink shadow-[0_3px_0_var(--color-ink)]">
        {text}
      </div>
    </div>
  );
}

type Note = { id: number; text: string; tone: "good" | "bad" | "info" };

/** 소스를 너무 일찍 발랐을 때의 설명을 한 번 방문에 몇 번까지 띄울지 */
const SAUCE_NOTES = 3;
let sauceNotes = 0;

/** 그 칸의 토스트와 재료가 꼭 같은 주문이 없는지. 소스를 바른 직후에 본다. */
function isMismatch(state: GameState, cell: number): boolean {
  const toast = state.cells[cell];
  if (!toast) return false;
  return !state.orders.some((order) => {
    const wanted = menuById(order.menuId).toppings;
    return wanted.length === toast.toppings.length && wanted.every((topping) => toast.toppings.includes(topping));
  });
}

/** 늦게 뒤집었을 때의 설명을 한 번 방문에 몇 번까지 띄울지 */
const LATE_NOTES = 2;
let lateNotes = 0;

/** 방금 일어난 일을 철판 위에 잠깐 띄운다. top은 조리대 뒤 모서리다. 손님 얼굴을 가리지 않게 그 아래에 띄운다. */
export function Notice({ top }: { top: number }) {
  const [note, setNote] = useState<Note | null>(null);

  useEffect(() => {
    let id = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = (text: string, tone: Note["tone"], ms = 900) => {
      id += 1;
      setNote({ id, text, tone });
      clearTimeout(timer);
      timer = setTimeout(() => setNote(null), ms);
    };

    // 주문 번호로 메뉴 이름을 찾는다. 나간 주문은 규칙의 주문 목록에서 이미 빠져 있다.
    const menuOf = new Map<number, string>();
    const off = onGameEvents((events, state) => {
      for (const event of events) {
        if (event.type === "ordered") menuOf.set(event.order.id, menuById(event.order.menuId).name);
        // 점수와 뒤집기 판정은 그 칸 위에 뜬다 (game/Effects). 여기서는 판 전체의 소식을 알린다.
        // 이어지는 중에는 연속 기록(ComboBadge)과 도장이 알려 주므로, 첫 주문에서만 말로 알린다.
        else if (event.type === "served" && event.combo === 1) show(`${menuOf.get(event.orderId) ?? "주문"} 나갔어요!`, "good");
        // 소스는 마무리다. 맞는 주문이 없는데 발랐으면 처음 몇 번은 왜 안 나가는지 알려 준다.
        else if (event.type === "sauced" && sauceNotes < SAUCE_NOTES && isMismatch(state, event.cell)) {
          sauceNotes += 1;
          show("소스는 마무리예요. 재료를 다 올린 뒤에 바르세요", "info", 2600);
        }
        // 늦게 뒤집어도 그 빵으로 계속 만들 수 있다. 처음 몇 번은 그렇다고 알려 준다.
        else if (event.type === "flipped" && event.timing === "late" && lateNotes < LATE_NOTES) {
          lateNotes += 1;
          show("늦어도 괜찮아요. 보너스 점수만 없어요", "info", 2200);
        } else if (event.type === "rejected" && REJECT_MESSAGE[event.reason]) show(REJECT_MESSAGE[event.reason], "bad");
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
    <div className="pointer-events-none absolute inset-x-0 flex justify-center" style={{ top: top + 22 }} aria-live="polite">
      {note ? (
        <div
          key={note.id}
          className={`notice-pop rounded-full border-3 border-ink px-4 py-1 shadow-[0_3px_0_var(--color-ink)] ${
            note.tone === "good" ? "bg-mustard font-sign text-2xl text-ink" : note.tone === "info" ? "bg-slip text-lg text-ink" : "bg-slip text-lg text-ketchup"
          }`}
        >
          {note.text}
        </div>
      ) : null}
    </div>
  );
}
