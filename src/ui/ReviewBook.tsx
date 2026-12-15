"use client";

// 손님 평가 쪽지와 도감. 받은 평가는 내용이 보이고, 못 받은 평가는 급만 보이고, 어떻게 받는지는 알려 주지 않는다.

import { useReviewBook } from "@/game/reviewBook";
import { REVIEWS, TIER_LABEL } from "@/game/reviews";
import type { Review } from "@/game/reviews";
import { BOARD, FOCUS } from "./menu";

function Stars({ rating }: { rating: number }) {
  return (
    <span className="shrink-0 tracking-wider" role="img" aria-label={`별 ${rating}개`}>
      {"★".repeat(rating)}
      <span className="opacity-25">{"★".repeat(5 - rating)}</span>
    </span>
  );
}

/** 손님이 남긴 쪽지. 급에 따라 종이 색이 다르다. */
export function ReviewNote({ review, tilt = true }: { review: Review; tilt?: boolean }) {
  const paper = ["bg-mustard", "bg-[#bfe3b4]", "bg-ketchup text-slip"][review.tier];
  return (
    <figure className={`chunk rounded-xl px-4 py-3 text-left ${paper} ${tilt ? "rotate-1" : ""}`}>
      <figcaption className="flex items-baseline justify-between gap-2 text-base">
        <span className="truncate">{review.name} 님</span>
        <Stars rating={review.rating} />
      </figcaption>
      <blockquote className="mt-1 text-lg leading-snug text-pretty">{review.text}</blockquote>
    </figure>
  );
}

export function ReviewBook({ onClose }: { onClose: () => void }) {
  const collected = useReviewBook((s) => s.collected);
  return (
    <div className={`p-4 text-left ${BOARD}`}>
      <h2 className="text-center font-sign text-3xl">손님 평가 도감</h2>
      <p className="mt-0.5 text-center text-sm text-ink/70">
        {collected.length}/{REVIEWS.length}개 모음. 영업이 끝날 때마다 손님 한 명이 평가를 남겨요. 어떤 평가가 나올지는 장사하기 나름이에요.
      </p>

      <ol className="mt-3 h-[min(26rem,calc(100dvh-13rem))] space-y-2.5 overflow-y-auto overscroll-contain px-1 pt-1 pb-2">
        {/* 받은 평가를 위에, 못 받은 평가를 아래에 둔다. */}
        {[...REVIEWS.filter((review) => collected.includes(review.id)), ...REVIEWS.filter((review) => !collected.includes(review.id))].map((review) =>
          collected.includes(review.id) ? (
            <li key={review.id}>
              <ReviewNote review={review} tilt={false} />
            </li>
          ) : (
            <li key={review.id} className="rounded-xl border-3 border-dashed border-ink/35 px-4 py-2.5 text-ink/60">
              <p className="flex items-baseline justify-between gap-2 text-base">
                <span>??? 님</span>
                <span className="text-sm">{TIER_LABEL[review.tier]}</span>
              </p>
              <p className="mt-0.5 text-base">아직 못 받은 평가</p>
            </li>
          ),
        )}
      </ol>

      <button type="button" onClick={onClose} className={`chunk mt-3 h-12 w-full rounded-xl bg-ink text-xl text-slip ${FOCUS}`}>
        닫기
      </button>
    </div>
  );
}
