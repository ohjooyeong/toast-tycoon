import { describe, expect, it } from "vitest";
import { COOK, GRID, MENUS, RUN_SECONDS } from "./rules";

describe("rules", () => {
  it("철판은 8칸이다", () => {
    expect(GRID.cols * GRID.rows).toBe(8);
  });

  it("익는 시점이 타는 시점보다 빠르다", () => {
    expect(COOK.firstSide.doneAt).toBeLessThan(COOK.firstSide.burnAt);
    expect(COOK.secondSide.doneAt).toBeLessThan(COOK.secondSide.burnAt);
  });

  it("모든 메뉴는 계란이 들어가고 한 판 안에 등장한다", () => {
    for (const menu of MENUS) {
      expect(menu.toppings).toContain("egg");
      expect(menu.unlockAt).toBeLessThan(RUN_SECONDS);
    }
  });

  it("시작할 때 주문할 수 있는 메뉴가 있다", () => {
    expect(MENUS.some((m) => m.unlockAt === 0)).toBe(true);
  });
});
