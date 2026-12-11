import { describe, expect, it } from "vitest";
import { act, advanceTo, createGame } from "@/core/reduce";
import { COOK_TICKS, menuById } from "@/core/rules";
import { nextHint } from "./guide";

describe("안내", () => {
  it("안내만 따라 해도 첫 주문이 나간다", () => {
    let game = createGame(7);
    const first = menuById(game.orders[0].menuId);

    let hint = nextHint(game, null);
    expect(hint).toMatchObject({ text: "빈 칸을 눌러 식빵을 올리세요", cell: 0 });
    game = act(game, 0, "bread").state;

    game = advanceTo(game, COOK_TICKS[1].doneAt).state;
    hint = nextHint(game, null);
    expect(hint).toMatchObject({ text: "지금! 빵을 눌러 뒤집으세요", cell: 0 });
    game = act(game, 0, "spatula").state;

    for (const topping of first.toppings) {
      // 칸을 고르지 않았어도 재료를 받을 토스트가 하나면 그 토스트 기준으로 알려 준다.
      expect(nextHint(game, null).pick).toBe(topping);
      game = act(game, 0, topping).state;
    }

    expect(nextHint(game, 0)).toMatchObject({ text: "아래에서 소스를 눌러 마무리하세요", pick: "sauce" });
    game = act(game, 0, "sauce").state;

    expect(nextHint(game, 0)).toMatchObject({ text: "다 익으면 저절로 포장돼 나가요" });
    // 더 누르지 않아도 다 익는 순간 나간다.
    const packed = advanceTo(game, game.tick + COOK_TICKS[2].doneAt);
    expect(packed.events.some((event) => event.type === "served")).toBe(true);
    expect(packed.state.served).toBe(1);
  });

  it("탄 빵이 있으면 그것부터 치우라고 한다", () => {
    let game = act(createGame(7), 3, "bread").state;
    game = advanceTo(game, COOK_TICKS[1].burnAt).state;
    expect(nextHint(game, null)).toMatchObject({ text: "탄 빵을 눌러 치우세요", cell: 3 });
  });
});
