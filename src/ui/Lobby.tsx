"use client";

// 로비. 가게 앞처럼 보인다: 차양, 간판, 사장님 명찰, 난이도, 영업 시작, 랭킹, 설정.

import { useState } from "react";
import { DIFFICULTIES } from "@/core/types";
import { useHasKeyboard } from "@/game/keys";
import { DIFFICULTY_HINT, DIFFICULTY_LABEL } from "@/game/labels";
import { useProfile } from "@/game/profile";
import { useGame } from "@/game/store";
import { districtLabel } from "@/meta/districts";
import { FoodIcon } from "./FoodIcon";
import { InfoPanel } from "./InfoPanel";
import { ProfileForm } from "./ProfileForm";
import { RankPanel } from "./RankPanel";
import { ReviewBook } from "./ReviewBook";
import { useReviewBook } from "@/game/reviewBook";
import { REVIEWS } from "@/game/reviews";
import { SoundPanel } from "./SoundPanel";
import { BOARD, FOCUS, Screen, StartButton, SubButton, Tag, TextButton } from "./menu";

export function Lobby() {
  const [view, setView] = useState<"home" | "profile" | "rank" | "book" | "info" | "sound">("home");
  const collected = useReviewBook((s) => s.collected.length);
  const difficulty = useGame((s) => s.difficulty);
  const setDifficulty = useGame((s) => s.setDifficulty);
  const guide = useGame((s) => s.guide);
  const setGuide = useGame((s) => s.setGuide);
  const practiceDone = useGame((s) => s.practiceDone);
  const startPractice = useGame((s) => s.startPractice);

  // 연습이 막 끝났다. 배운 것을 한 번 짚고 실제 판으로 보낸다.
  if (practiceDone && view === "home") {
    return (
      <Screen>
        <div className={`my-auto p-5 ${BOARD}`}>
          <h2 className="font-sign text-4xl">연습 끝!</h2>
          <ol className="mt-4 space-y-2 text-left text-lg">
            <li>1. 빈 칸을 눌러 식빵을 올리고, 익으면 눌러 뒤집어요.</li>
            <li>2. 주문서의 재료를 올려요.</li>
            <li>
              3. <b className="rounded bg-mustard px-1">마무리 소스</b>를 바르면 완성. 소스 뒤에는 더 못 올려요.
            </li>
          </ol>
          <p className="mt-4 text-base text-ink/70">실제 영업은 60초예요. 주문은 기다려 주지 않고, 늦게 뒤집으면 보너스 점수가 없어요.</p>
          <div className="mt-5 space-y-3">
            <StartButton>실제 게임하기</StartButton>
            <SubButton onClick={startPractice}>한 번 더 연습</SubButton>
          </div>
        </div>
      </Screen>
    );
  }

  if (view === "profile") {
    return (
      <Screen>
        <div className={`my-auto p-5 ${BOARD}`}>
          <ProfileForm claimRunId={null} onDone={() => setView("home")} onCancel={() => setView("home")} />
        </div>
      </Screen>
    );
  }
  if (view === "sound") {
    return (
      <Screen>
        <div className="my-auto">
          <SoundPanel onClose={() => setView("home")} />
        </div>
      </Screen>
    );
  }
  if (view === "info") {
    return (
      <Screen>
        <div className="my-auto">
          <InfoPanel onClose={() => setView("home")} />
        </div>
      </Screen>
    );
  }
  if (view === "book") {
    return (
      <Screen>
        <div className="my-auto">
          <ReviewBook onClose={() => setView("home")} />
        </div>
      </Screen>
    );
  }
  if (view === "rank") {
    return (
      <Screen>
        <div className="my-auto">
          <RankPanel initialDifficulty={difficulty} onClose={() => setView("home")} onPickDistrict={() => setView("profile")} />
        </div>
      </Screen>
    );
  }

  return (
    <Screen awning>
      <header className="chunk mt-3 rounded-2xl bg-ketchup px-3 pt-4 pb-3">
        <h1 className="sign-text text-[2.9rem] leading-none text-balance text-slip">일당백 토스트</h1>
        <p className="mt-2.5 flex items-center justify-center gap-2 text-lg text-slip">
          <FoodIcon name="bread" size={26} />
          60초 한 판, 혼자서 일당백
          <FoodIcon name="egg" size={26} />
        </p>
      </header>

      <div className="mt-6">
        <NameTag onEdit={() => setView("profile")} />
      </div>

      <fieldset className="mt-6">
        <legend className="mx-auto text-base">난이도를 고르세요</legend>
        <div className="mt-2 grid grid-cols-3 gap-2.5">
          {DIFFICULTIES.map((level) => (
            <Tag key={level} on={difficulty === level} onClick={() => setDifficulty(level)}>
              {DIFFICULTY_LABEL[level]}
            </Tag>
          ))}
        </div>
        <p className="mt-2.5 text-sm text-ink/70">{DIFFICULTY_HINT[difficulty]}. 랭킹은 난이도마다 따로예요.</p>
      </fieldset>

      <div className="mt-6 space-y-4">
        <StartButton>영업 시작</StartButton>
        <div className="grid grid-cols-2 gap-2.5">
          <SubButton onClick={() => setView("rank")}>이번 주 랭킹</SubButton>
          <SubButton onClick={() => setView("book")}>
            평가 도감 {collected}/{REVIEWS.length}
          </SubButton>
        </div>
      </div>

      <KeyHelp />

      <div className="mt-auto flex flex-wrap justify-center gap-x-2 pt-5">
        <TextButton onClick={startPractice}>연습하기</TextButton>
        <TextButton pressed={guide} onClick={() => setGuide(!guide)}>
          플레이 중 안내 {guide ? "켜짐" : "꺼짐"}
        </TextButton>
        <TextButton onClick={() => setView("sound")}>소리 설정</TextButton>
        <TextButton onClick={() => setView("info")}>출처와 개인정보</TextButton>
      </div>
    </Screen>
  );
}

/** 사장님 명찰. 닉네임이 없으면 빈 명찰에 이름을 적으라고 권한다. 정하지 않아도 판은 할 수 있다. */
function NameTag({ onEdit }: { onEdit: () => void }) {
  const profile = useProfile((s) => s.profile);
  return (
    <button type="button" onClick={onEdit} className={`chunk relative block w-full -rotate-1 rounded-xl bg-slip text-left ${FOCUS}`}>
      {/* 명찰 윗부분의 색 띠와 집게 구멍 */}
      <span className="flex h-7 items-center justify-between rounded-t-[9px] border-b-3 border-ink bg-mustard px-3 text-sm">
        <span>사장님 명찰</span>
        <span aria-hidden className="h-2 w-7 rounded-full bg-ink/80" />
      </span>
      <span className="flex items-center gap-3 px-3 py-2.5">
        <span className="min-w-0 flex-1">
          {profile ? (
            <>
              <span className="block truncate font-sign text-2xl leading-tight">{profile.nickname}</span>
              <span className="block truncate text-sm text-ink/70">{districtLabel(profile.districtCode)} 지점</span>
            </>
          ) : (
            <>
              <span className="block text-xl leading-tight">이름을 적어 주세요</span>
              <span className="block text-sm text-ink/70">닉네임과 동네를 정하면 랭킹에 올라가요</span>
            </>
          )}
        </span>
        <span className="shrink-0 rounded-lg border-2 border-ink px-2.5 py-1 text-sm">{profile ? "바꾸기" : "적기"}</span>
      </span>
    </button>
  );
}

/** 컴퓨터에서만 보이는 키보드 안내 */
function KeyHelp() {
  if (!useHasKeyboard()) return null;
  return (
    <p className="mt-5 rounded-lg border-2 border-dashed border-ink/40 px-3 py-2 text-sm text-ink/80">
      키보드로도 됩니다. 철판은 <b className="text-ketchup">Q W E R</b>, <b className="text-ketchup">A S D F</b>. 재료는 <b className="text-ketchup">1~5</b>, 마무리 소스는 <b className="text-ketchup">Space</b>, 시작은{" "}
      <b className="text-ketchup">Enter</b>
    </p>
  );
}
