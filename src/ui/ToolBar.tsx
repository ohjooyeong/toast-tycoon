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
  const hinted = useGame((s) => ((s.guide || s.practice) && s.phase === "playing" ? nextHint(s.game, s.selected).pick : undefined));
  const keys = useHasKeyboard();

  return (
    <div className="grid grid-cols-3 gap-x-2 gap-y-3 px-3 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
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
            className={`chunk relative flex h-[66px] flex-col items-center justify-center rounded-xl text-lg leading-tight ${tool === "sauce" ? "bg-mustard" : "bg-slip"} select-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ketchup ${
              dim ? "opacity-45" : ""
            } ${tool === hinted ? "guide-pulse" : ""}`}
          >
            {keys && (
              <kbd className="absolute top-1 left-1.5 rounded border-2 border-ink/40 px-1 font-menu text-xs leading-4 text-ink/70">
                {ingredientKey(index)}
              </kbd>
            )}
            <FoodIcon name={tool} size={34} />
            {/* 소스는 재료가 아니라 마무리다. 주문서의 겨자색 칸과 같은 색이다. */}
            {tool === "sauce" ? "마무리 소스" : TOOL_LABEL[tool]}
          </button>
        );
      })}
    </div>
  );
}
