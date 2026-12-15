// 지표 (GA4). 측정 ID(NEXT_PUBLIC_GA_ID)가 있을 때만 app/layout.tsx가 스크립트를 넣고, 없으면 아무것도 보내지 않는다.
// 퍼널: landing(자동 page_view) → scene_ready → run_start → run_end → retry → share_click → share_visit
// 닉네임, 동네, 기기 번호 같은 개인을 가리키는 값은 보내지 않는다.

import { useGame } from "./store";

type Params = Record<string, string | number | boolean>;

/** 이벤트 하나를 보낸다. 스크립트가 없거나 막혀 있으면 조용히 넘어간다. */
export function track(name: string, params: Params = {}) {
  try {
    (globalThis as { gtag?: (command: "event", name: string, params: Params) => void }).gtag?.("event", name, params);
  } catch {
    // 지표 때문에 게임이 멈추면 안 된다.
  }
}

/** 공유 링크에 붙이는 표시. 이 표시를 달고 들어온 방문을 share_visit으로 센다. */
export const SHARE_REF = "share";

let visitCounted = false;

/** 판의 시작과 끝, 연습, 공유로 들어온 방문을 센다. 화면이 뜰 때 한 번 붙인다. */
export function attachAnalytics(): () => void {
  // 한 번 방문에 한 번만 센다. 개발 모드에서는 화면이 두 번 붙는다.
  if (!visitCounted && new URLSearchParams(location.search).get("ref") === SHARE_REF) track("share_visit");
  visitCounted = true;

  return useGame.subscribe((state, before) => {
    const started = state.phase === "playing" && before.phase !== "playing";
    if (started && state.practice) track("practice_start");
    if (started && !state.practice) {
      const params = { difficulty: state.game.difficulty, recorded: state.runId !== null };
      track("run_start", params);
      // 결과 화면에서 바로 다시 시작한 판
      if (before.phase === "over") track("retry", params);
    }

    // 판 도중에 메뉴에서 다시 시작했거나 그만둔 경우
    const midRun = before.phase === "playing" && !before.practice;
    if (midRun && state.phase === "playing" && !state.practice && state.startedAt !== before.startedAt) {
      track("run_quit", { difficulty: before.game.difficulty, tick: before.game.tick, restart: true });
      track("run_start", { difficulty: state.game.difficulty, recorded: state.runId !== null });
    }
    if (midRun && state.phase === "ready") track("run_quit", { difficulty: before.game.difficulty, tick: before.game.tick, restart: false });

    if (before.practice && !state.practice && state.practiceDone) {
      track("practice_end", { completed: before.game.served >= 2 });
    }

    if (state.phase === "over" && before.phase === "playing") {
      const { difficulty, score, served, missed, maxCombo } = state.game;
      track("run_end", { difficulty, score, served, missed, max_combo: maxCombo, perfects: state.perfects });
    }
  });
}
