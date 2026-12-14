// 재료 이름, 색, 안내 문구. 3D 장면과 화면 UI가 같이 쓴다.

import type { RejectReason, Timing, Tool, Topping, Difficulty } from "@/core/types";

export const TOOL_LABEL: Record<Tool, string> = {
  bread: "식빵",
  egg: "계란",
  cabbage: "양배추",
  ham: "햄",
  cheese: "치즈",
  bacon: "베이컨",
  sauce: "소스",
  spatula: "뒤집개",
};

export const TOOL_COLOR: Record<Tool, string> = {
  bread: "#e9c98d",
  egg: "#fde27a",
  cabbage: "#8fcf6b",
  ham: "#f4a3ad",
  cheese: "#f8b62d",
  bacon: "#b94a3a",
  sauce: "#dc2f2f",
  spatula: "#cfd6de",
};

export const TOPPING_LABEL: Record<Topping, string> = {
  egg: TOOL_LABEL.egg,
  cabbage: TOOL_LABEL.cabbage,
  ham: TOOL_LABEL.ham,
  cheese: TOOL_LABEL.cheese,
  bacon: TOOL_LABEL.bacon,
};

export const REJECT_MESSAGE: Record<RejectReason, string> = {
  over: "",
  occupied: "",
  empty: "",
  burnt: "",
  "not-flipped": "",
  "not-ready": "아직 안 익었어요",
  "not-sauced": "",
  sauced: "소스는 마무리예요. 더 못 올려요",
  duplicate: "이미 올린 재료예요",
};

export const TIMING_LABEL: Record<Timing, string> = {
  perfect: "완벽!",
  good: "좋아요",
  late: "늦었어요",
};

export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: "쉬움", normal: "보통", hard: "어려움" };
export const DIFFICULTY_HINT: Record<Difficulty, string> = {
  easy: "주문이 천천히, 2건까지",
  normal: "주문이 적당히, 3건까지",
  hard: "주문이 쉴 새 없이, 금방 떠나요",
};
