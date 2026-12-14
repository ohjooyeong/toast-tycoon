// 손님 평가 도감. 받아 본 평가의 번호를 이 기기에 모아 둔다.

import { create } from "zustand";
import { REVIEWS } from "./reviews";

const KEY = "toast.reviews";

function load(): string[] {
  try {
    const saved: unknown = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? "[]");
    const known = new Set(REVIEWS.map((review) => review.id));
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string" && known.has(id)) : [];
  } catch {
    return [];
  }
}

type ReviewBook = {
  collected: readonly string[];
  /** 평가를 도감에 넣는다. 처음 받은 평가면 true를 돌려준다. */
  collect: (id: string) => boolean;
};

export const useReviewBook = create<ReviewBook>((set, get) => ({
  collected: load(),
  collect: (id) => {
    if (get().collected.includes(id)) return false;
    const collected = [...get().collected, id];
    try {
      globalThis.localStorage?.setItem(KEY, JSON.stringify(collected));
    } catch {
      // 저장이 막힌 브라우저에서는 이번 방문 동안만 기억한다.
    }
    set({ collected });
    return true;
  },
}));
