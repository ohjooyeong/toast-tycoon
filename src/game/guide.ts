// 지금 무엇을 하면 되는지 한 줄로 알려 주는 안내. 설명을 읽지 않아도 따라 하면 한 판이 돌아가게 한다.

import { cookState } from "@/core/reduce";
import { menuById } from "@/core/rules";
import type { GameState } from "@/core/types";
import { targetCell } from "./store";
import type { Ingredient } from "./store";

export type Hint = {
  text: string;
  /** 눌러야 할 칸 */
  cell?: number;
  /** 눌러야 할 재료 버튼 */
  pick?: Ingredient;
};

const OBJECT: Record<Ingredient, string> = {
  egg: "계란을",
  cabbage: "양배추를",
  ham: "햄을",
  cheese: "치즈를",
  bacon: "베이컨을",
  sauce: "소스를",
};

/** selected는 골라 둔 칸이다. 재료 안내는 재료가 실제로 올라갈 칸을 기준으로 한다. */
export function nextHint(game: GameState, selected: number | null): Hint {
  const cells = game.cells.map((toast, cell) => ({ toast, cell, cooked: toast ? cookState(toast, game.tick) : null }));

  const burnt = cells.find((c) => c.cooked === "burnt");
  if (burnt) return { text: "탄 빵을 눌러 치우세요", cell: burnt.cell };

  // 소스까지 바르고 다 익었는데 남아 있다면 맞는 주문이 없는 것이다.
  const stuck = cells.find((c) => c.toast?.sauced && c.cooked === "done");
  if (stuck) return { text: "맞는 주문이 없어요. 빵을 눌러 치우세요", cell: stuck.cell };

  const flippable = cells.find((c) => c.toast?.side === 1 && c.cooked === "done");
  if (flippable) return { text: "지금! 빵을 눌러 뒤집으세요", cell: flippable.cell };

  const target = targetCell(game, selected);
  const open = target === null ? undefined : cells[target];
  if (open?.toast) {
    const have = open.toast.toppings;
    // 지금 올린 재료로 만들 수 있는 주문 중 가장 급한 것을 따라간다.
    const order = game.orders
      .filter((o) => have.every((t) => menuById(o.menuId).toppings.includes(t)))
      .sort((a, b) => a.expiresAt - b.expiresAt)[0];
    const missing = order ? menuById(order.menuId).toppings.find((t) => !have.includes(t)) : undefined;
    const want: Ingredient = missing ?? "sauce";
    return {
      text: want === "sauce" ? "아래에서 소스를 눌러 마무리하세요" : `아래에서 ${OBJECT[want]} 누르세요`,
      pick: want,
    };
  }

  const toasts = cells.filter((c) => c.toast).length;
  const empty = cells.find((c) => !c.toast);
  if (empty && toasts < game.orders.length) return { text: "빈 칸을 눌러 식빵을 올리세요", cell: empty.cell };

  if (cells.some((c) => c.toast?.side === 1)) return { text: "테두리가 빵에 닿는 순간을 기다리세요" };
  if (cells.some((c) => c.toast?.sauced)) return { text: "다 익으면 저절로 포장돼 나가요" };
  return { text: "다음 주문을 기다리는 중" };
}
