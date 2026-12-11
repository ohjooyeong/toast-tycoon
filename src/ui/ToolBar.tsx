"use client";

// 재료 버튼 6개. 누르면 골라 둔 칸의 토스트에 바로 올라간다. 식빵과 뒤집개는 철판에서 칸을 눌러 쓴다.

import { nextHint } from "@/game/guide";
import { ingredientKey, useHasKeyboard } from "@/game/keys";
import { TOOL_LABEL } from "@/game/labels";
import { useShallow } from "zustand/react/shallow";
import { INGREDIENTS, targetCell, useGame } from "@/game/store";
import { FoodIcon } from "./FoodIcon";

export function ToolBar() {
  const add = useGame((s) => s.add);
  const playing = useGame((s) => s.phase === "playing");
  // 재료가 올라갈 토스트에 이미 있는 재료. 그 토스트가 없으면 null이다.
  const onTarget = useGame(
    useShallow((s) => {
      const cell = s.phase === "playing" ? targetCell(s.game, s.selected) : null;
      return cell === null ? null : (s.game.cells[cell]?.toppings ?? null);
    }),
  );
  // 안내가 "이 재료를 누르세요"라고 할 때 그 버튼을 깜박인다.
  const hinted = useGame((s) => (s.guide && s.phase === "playing" ? nextHint(s.game, s.selected).pick : undefined));
  const keys = useHasKeyboard();

  return (
    <div className="grid grid-cols-3 gap-2 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {INGREDIENTS.map((tool, index) => {
        // 올릴 토스트가 없거나 이미 올린 재료면 흐리게 보인다.
        const dim = playing && (onTarget === null || (onTarget as readonly string[]).includes(tool));
        return (
          <button
            key={tool}
            type="button"
            aria-disabled={dim}
            // 손가락을 대는 순간 올린다. 키보드(Enter, Space)로 누른 click만 따로 받는다.
            onPointerDown={() => add(tool)}
            onClick={(event) => {
              if (event.detail === 0) add(tool);
            }}
            className={`relative flex h-[68px] flex-col items-center justify-center rounded-xl border-2 border-stone-700 bg-stone-800 text-sm font-bold text-stone-200 select-none hover:border-stone-500 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none active:scale-95 active:border-amber-400 ${
              dim ? "opacity-40" : ""
            } ${tool === hinted ? "guide-pulse" : ""}`}
          >
            {keys && (
              <kbd className="absolute top-1 left-1.5 rounded border border-current/30 px-1 font-sans text-[11px] leading-4 opacity-70">
                {ingredientKey(index)}
              </kbd>
            )}
            <FoodIcon name={tool} size={36} />
            {TOOL_LABEL[tool]}
          </button>
        );
      })}
    </div>
  );
}
