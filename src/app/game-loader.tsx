"use client";

import dynamic from "next/dynamic";

// 게임 화면은 WebGL을 쓰므로 브라우저에서만 그리고, 코드도 따로 받는다.
const GameScreen = dynamic(() => import("@/ui/GameScreen"), {
  ssr: false,
  loading: () => (
    <main className="flex h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-3xl font-bold">일당백 토스트</h1>
      <p className="text-base opacity-70">철판 예열 중…</p>
    </main>
  ),
});

export default function GameLoader() {
  return <GameScreen />;
}
