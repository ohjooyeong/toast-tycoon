"use client";

// 로비와 결과 화면이 같이 쓰는 조각들. 분식집 간판과 영수증처럼 보이게 한다 (색과 모양은 globals.css).

import { useGame } from "@/game/store";

/** 게임 화면 전체를 덮는 종이 바탕 화면. 내용이 길면 안에서 스크롤된다. */
export function Screen({ children, awning = false }: { children: React.ReactNode; awning?: boolean }) {
  return (
    <div className="paper-dots absolute inset-0 z-20 overflow-y-auto overscroll-contain bg-paper font-menu text-ink">
      {awning && (
        <div aria-hidden>
          <div className="awning" />
          <div className="awning-fringe" />
        </div>
      )}
      <div
        className={`mx-auto flex w-full max-w-sm flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center ${
          awning ? "min-h-[calc(100%-41px)] pt-3" : "min-h-full pt-[max(1.25rem,env(safe-area-inset-top))]"
        }`}
      >
        {children}
      </div>
    </div>
  );
}

export const FOCUS = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ketchup";
/** 흰 종이 판 */
export const BOARD = "chunk rounded-2xl bg-slip";

/** 판을 시작하는 큰 버튼 */
export function StartButton({ children }: { children: React.ReactNode }) {
  const begin = useGame((s) => s.begin);
  const starting = useGame((s) => s.starting);
  return (
    <button type="button" disabled={starting} onClick={() => void begin()} className={`chunk h-16 w-full rounded-2xl bg-ketchup font-sign text-3xl text-slip disabled:opacity-70 ${FOCUS}`}>
      {starting ? "준비 중…" : children}
    </button>
  );
}

/** 두 번째로 중요한 버튼 */
export function SubButton({ children, onClick, tone = "plain", disabled = false }: { children: React.ReactNode; onClick: () => void; tone?: "plain" | "mustard"; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`chunk h-12 w-full rounded-xl text-xl disabled:opacity-60 ${FOCUS} ${tone === "mustard" ? "bg-mustard" : "bg-slip"}`}>
      {children}
    </button>
  );
}

/** 글자만 있는 작은 버튼 */
export function TextButton({ children, onClick, pressed }: { children: React.ReactNode; onClick: () => void; pressed?: boolean }) {
  return (
    <button type="button" aria-pressed={pressed} onClick={onClick} className={`rounded-md px-2 py-2 text-sm text-ink/70 underline decoration-ink/30 underline-offset-4 hover:text-ink ${FOCUS}`}>
      {children}
    </button>
  );
}

/** 여러 개 중 하나를 고르는 메뉴판 꼬리표 */
export function Tag({ children, on, onClick }: { children: React.ReactNode; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`h-11 rounded-xl border-3 border-ink text-lg ${FOCUS} ${on ? "translate-y-[3px] bg-ink text-slip" : "bg-slip shadow-[0_3px_0_var(--color-ink)]"}`}
    >
      {children}
    </button>
  );
}
