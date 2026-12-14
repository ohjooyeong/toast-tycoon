// 키보드 조작. 마우스 하나로 철판과 재료 버튼을 오가기 어려워서, 컴퓨터에서는 키보드로도 다 할 수 있게 한다.
// 글자가 아니라 자판 위치(event.code)로 받는다. 한글 입력 상태에서도 그대로 통한다.

import { useEffect, useSyncExternalStore } from "react";
import { INGREDIENTS, useGame } from "./store";

/** 칸 번호 순서의 키. 철판 모양 그대로 윗줄이 뒷줄, 아랫줄이 앞줄이다. */
export const CELL_KEYS = ["Q", "W", "E", "R", "A", "S", "D", "F"] as const;

const CELL_BY_CODE = new Map<string, number>(CELL_KEYS.map((key, cell) => [`Key${key}`, cell]));

/** 재료 버튼에 적는 키. 재료는 숫자 1~5, 마무리 소스는 스페이스바다. (숫자 6도 소스로 받는다.) */
export function ingredientKey(index: number): string {
  return INGREDIENTS[index] === "sauce" ? "Space" : String(index + 1);
}

export function useKeyboard() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      // 닉네임을 적는 중에는 글자를 게임 조작으로 받지 않는다.
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
      const { phase, add, tap, begin } = useGame.getState();

      // 마무리 소스는 스페이스바. 가장 자주, 마지막에 누르는 키라 엄지에 둔다.
      if (event.code === "Space" && phase === "playing") {
        // 화면이 밀리거나, 초점이 있는 버튼이 눌리지 않게 한다.
        event.preventDefault();
        add("sauce");
        return;
      }

      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
      if (digit) {
        const tool = INGREDIENTS[Number(digit[1]) - 1];
        if (tool) add(tool);
        return;
      }

      const cell = CELL_BY_CODE.get(event.code);
      if (cell !== undefined) {
        if (phase === "playing") tap(cell);
        return;
      }

      // 시작 화면과 결과 화면에서 Enter로 시작한다. 버튼에 초점이 있으면 그 버튼이 받는다.
      if (event.code === "Enter" && phase !== "playing" && !(event.target instanceof HTMLButtonElement)) void begin();
    };
    // 버튼은 스페이스바를 뗄 때 눌린다. 판 중에는 그것도 막아야 초점이 남은 재료 버튼이 같이 눌리지 않는다.
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space" && useGame.getState().phase === "playing") event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);
}

const FINE_POINTER = "(hover: hover) and (pointer: fine)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(FINE_POINTER);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** 마우스를 쓰는 기기인지. 키 안내는 이런 기기에서만 보여 준다. */
export function useHasKeyboard(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(FINE_POINTER).matches,
    () => false,
  );
}
