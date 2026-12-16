// 연속 기록이 끊긴 순간을 알려 준다. 규칙은 끊는 원인(놓침, 태움, 성급함, 잘못 포장)만 알리므로 화면과 소리가 함께 쓰도록 여기서 한 번 본다.

import { SCORE } from "@/core/rules";
import { useGame } from "./store";

/** 이보다 짧은 기록은 끊겨도 조용히 넘어간다. */
const WORTH_MOURNING = 3;

/** 연속 기록이 끊기면 끊긴 기록의 길이를 알린다. 돌려주는 함수를 부르면 그만 듣는다. */
export function onComboBreak(listener: (lost: number) => void): () => void {
  return useGame.subscribe((now, before) => {
    if (now.phase !== "playing" || before.phase !== "playing") return;
    // 다시 시작해서 0이 된 것은 끊긴 것이 아니다.
    if (now.startedAt !== before.startedAt) return;
    if (now.game.combo === 0 && before.game.combo >= WORTH_MOURNING) listener(before.game.combo);
  });
}

/** 달아오른 정도. 5연속마다 한 단계씩, 3단계까지 */
export const heatOf = (combo: number) => Math.min(3, Math.floor(combo / SCORE.streakEvery));
