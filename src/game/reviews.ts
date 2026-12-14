// 영업이 끝나면 손님 한 명이 남기는 평가. 지어낸 손님과 지어낸 말이다.
// 평가마다 나오는 조건이 있다. 한 번 받은 평가는 도감에 쌓인다 (game/reviewBook).

import type { Difficulty } from "@/core/types";

/** 한 판의 결과. 어떤 평가가 나올지 정하는 데 쓴다. */
export type RunStats = {
  served: number;
  missed: number;
  maxCombo: number;
  perfects: number;
  /** 태운 토스트 수 */
  burnts: number;
  /** 맞는 주문이 없어 버려진 토스트 수 */
  wastes: number;
  score: number;
  difficulty: Difficulty;
  /** 별 0~3개 */
  stars: number;
};

export type Review = {
  id: string;
  name: string;
  text: string;
  /** 손님이 준 별 (1~5) */
  rating: number;
  /** 0은 흔한 평가, 1은 특별한 조건, 2는 희귀 */
  tier: 0 | 1 | 2;
  when: (stats: RunStats) => boolean;
  /** 도감에서 아직 못 받은 평가 자리에 보여 주는 조건 */
  hint: string;
};

/**
 * 조건을 정할 때 본 한계. 실수 없이 하는 자동 플레이어(core/testing)와 아무것도 안 한 판으로 쟀다 (2026-12-14).
 * 조건은 이 안에서만 잡는다. 못 받는 평가가 도감에 있으면 안 된다.
 */
export const REACH = {
  easy: { served: 16, score: 7243, missed: 3 },
  normal: { served: 18, score: 8170, missed: 9 },
  hard: { served: 27, score: 14645, missed: 14 },
} as const;

export const REVIEWS: readonly Review[] = [
  { id: "commuter", name: "출근길직장인", rating: 5, tier: 0, when: (s) => s.stars === 3, hint: "놓친 주문 없이 끝내기", text: "주문하고 신발끈 묶는데 나왔어요. 사장님 손 네 개 맞죠? 재주문 의사 200%." },
  { id: "event", name: "리뷰이벤트참여", rating: 5, tier: 0, when: (s) => s.stars === 3, hint: "놓친 주문 없이 끝내기", text: "리뷰 쓰면 계란 추가라고 해서 씁니다. 근데 진짜 맛있어요. 진짜로요. 계란 주세요." },
  { id: "regular", name: "단골3년차", rating: 5, tier: 0, when: (s) => s.stars === 3, hint: "놓친 주문 없이 끝내기", text: "여기만 3년째입니다. 사장님 저 이사 가도 올게요. 사실 이사 안 가요." },
  { id: "rival", name: "옆가게사장", rating: 5, tier: 0, when: (s) => s.stars === 3, hint: "놓친 주문 없이 끝내기", text: "견제하러 왔다가 두 개 포장해 갑니다. 분하다." },
  { id: "mom", name: "엄마", rating: 5, tier: 0, when: (s) => s.stars === 3, hint: "놓친 주문 없이 끝내기", text: "우리 애가 하는 가게예요. 많이들 와 주세요. 밥은 먹고 하니?" },
  { id: "lunch10", name: "점심시간10분", rating: 4, tier: 0, when: (s) => s.stars === 2, hint: "주문을 한두 건만 놓치기", text: "맛은 있는데 제 앞 손님이 그냥 가시더라고요. 저는 받아서 다행. 별 하나는 그분 몫으로 뺐어요." },
  { id: "student", name: "배고픈대학생", rating: 4, tier: 0, when: (s) => s.stars === 2, hint: "주문을 한두 건만 놓치기", text: "양 많고 좋아요. 근데 사장님 혼자 하시나요? 알바 구하시면 연락 주세요. 진심입니다." },
  { id: "honest", name: "솔직한편", rating: 4, tier: 0, when: (s) => s.stars === 2, hint: "주문을 한두 건만 놓치기", text: "맛있음. 빠름. 근데 옆 사람 주문 놓치는 거 봄. 내 건 아니라서 4점." },
  { id: "walker", name: "주말산책러", rating: 4, tier: 0, when: (s) => s.stars === 2, hint: "주문을 한두 건만 놓치기", text: "기다릴 만했어요. 사진은 먹느라 못 찍었습니다. 죄송합니다." },
  { id: "overtime", name: "야근러", rating: 4, tier: 0, when: (s) => s.stars === 2, hint: "주문을 한두 건만 놓치기", text: "사장님 손은 빠른데 주문이 더 빠르네요. 힘내세요. 저도 힘낼게요." },
  { id: "tired", name: "기다리다지친", rating: 2, tier: 0, when: (s) => s.stars === 1, hint: "주문을 세 건 넘게 놓치기", text: "주문하고 계절이 바뀌었어요. 그래도 나오긴 나옴. 나오긴." },
  { id: "left", name: "떠난손님", rating: 1, tier: 0, when: (s) => s.stars === 1, hint: "주문을 세 건 넘게 놓치기", text: "결국 못 먹고 갔습니다. 냄새는 좋았어요. 냄새에 별 하나 드립니다." },
  { id: "patience", name: "인내심테스트", rating: 2, tier: 0, when: (s) => s.stars === 1, hint: "주문을 세 건 넘게 놓치기", text: "앞에 세 분이 그냥 가셨어요. 저는 오기로 버텼습니다. 이긴 기분." },
  { id: "retry", name: "재도전예정", rating: 3, tier: 0, when: (s) => s.stars === 1, hint: "주문을 세 건 넘게 놓치기", text: "오늘은 아쉬웠지만 가능성 봤습니다. 다음엔 제 것도 주세요." },
  { id: "empty", name: "빈손귀가", rating: 1, tier: 0, when: (s) => s.served === 0, hint: "하나도 못 내보내기", text: "가게는 열려 있는데 토스트가 안 나와요. 철판 구경 잘했습니다." },
  { id: "museum", name: "의문의손님", rating: 1, tier: 0, when: (s) => s.served === 0, hint: "하나도 못 내보내기", text: "혹시 여기 토스트 전시관인가요? 입장료는 없어서 좋았어요." },
  { id: "hour", name: "한시간째", rating: 1, tier: 0, when: (s) => s.served === 0, hint: "하나도 못 내보내기", text: "사장님, 불은 켜셨죠?" },
  { id: "line", name: "줄서던사람", rating: 5, tier: 1, when: (s) => s.maxCombo >= 10, hint: "10건 연속으로 내보내기", text: "줄이 미친 듯이 줄어요. 컨베이어 벨트인 줄. 구경하다가 제 차례 지나칠 뻔했습니다." },
  { id: "gourmet", name: "까다로운미식가", rating: 5, tier: 1, when: (s) => s.perfects >= 10, hint: "완벽하게 10번 뒤집기", text: "뒤집는 타이밍이 예술. 겉은 바삭, 속은 촉촉. 철판 앞의 지휘자를 봤습니다." },
  { id: "pale", name: "덜익음감별사", rating: 3, tier: 1, when: (s) => s.perfects === 0 && s.served >= 5, hint: "완벽 뒤집기 없이 5건 이상 내보내기", text: "빵이 좀… 창백하네요. 따뜻하긴 했어요. 따뜻하긴." },
  { id: "smoke", name: "탄맛감별사", rating: 2, tier: 1, when: (s) => s.burnts >= 3, hint: "토스트 3개 태우기", text: "제 건 멀쩡했는데 가게에서 캠프파이어 냄새가 나요. 옷에 뱄습니다." },
  { id: "pigeon", name: "지나가던비둘기", rating: 5, tier: 1, when: (s) => s.wastes >= 3, hint: "맞는 주문이 없는 토스트 3개 치우기", text: "주문 없는 토스트가 자꾸 나와서 잘 먹었습니다. 구구. 또 올게요. 구구." },
  { id: "only", name: "유일한손님", rating: 3, tier: 1, when: (s) => s.served === 1, hint: "딱 1건만 내보내기", text: "오늘 이 가게에서 토스트 받은 사람이 저 하나래요. 한정판 먹은 기분." },
  { id: "group", name: "단체손님", rating: 1, tier: 1, when: (s) => s.missed >= 6, hint: "주문 6건 놓치기 (보통이나 어려움에서)", text: "저희 여섯 명이 왔는데 한 명도 못 먹었습니다. 회식 장소 바꿉니다." },
  { id: "grandma", name: "동네할머니", rating: 5, tier: 1, when: (s) => s.difficulty === "easy" && s.stars === 3, hint: "쉬움에서 놓친 주문 없이 끝내기", text: "천천히 해도 다 해 주네. 착한 사장이야. 요구르트 하나 놓고 간다." },
  { id: "blogger", name: "맛집블로거", rating: 5, tier: 1, when: (s) => s.score >= 6000, hint: "6,000점 넘기기", text: "오늘의 발견. 줄 서는 집에는 이유가 있다. (본 포스팅은 내돈내산입니다)" },
  { id: "busy20", name: "단체주문총무", rating: 4, tier: 1, when: (s) => s.served >= 15, hint: "15건 내보내기", text: "열다섯 개 시켰는데 진짜 다 나왔어요. 영수증 길이가 제 팔 길이입니다." },
  { id: "allwrong", name: "메뉴판수집가", rating: 2, tier: 1, when: (s) => s.wastes >= 1 && s.served === 0, hint: "하나도 못 내보내고, 맞는 주문이 없는 토스트 치우기", text: "시킨 건 안 나오고 안 시킨 것만 나와요. 창의적인 가게네요." },
  { id: "legend", name: "전설을본자", rating: 5, tier: 2, when: (s) => s.maxCombo >= 15, hint: "15건 연속으로 내보내기", text: "열다섯 개를 쉬지 않고 내보내는 걸 제 눈으로 봤습니다. 말해도 아무도 안 믿어요." },
  { id: "professor", name: "요리학교교수", rating: 5, tier: 2, when: (s) => s.served >= 8 && s.perfects >= s.served, hint: "8건 이상 내보내며 전부 완벽하게 뒤집기", text: "수업 자료로 쓰게 영상 좀 찍어 가도 될까요? 학생들이 봐야 합니다." },
  { id: "firefighter", name: "출동한소방관", rating: 1, tier: 2, when: (s) => s.burnts >= 6, hint: "토스트 6개 태우기", text: "신고 받고 왔습니다. 불은 없네요. 온 김에 하나 먹었는데 그건 맛있었어요." },
  { id: "market", name: "새벽시장상인", rating: 5, tier: 2, when: (s) => s.difficulty === "hard" && s.stars === 3, hint: "어려움에서 놓친 주문 없이 끝내기", text: "그 난리통에 하나도 안 놓치는 거 봤다. 저 집 사장 보통내기 아니다." },
  { id: "pd", name: "방송국피디", rating: 5, tier: 2, when: (s) => s.score >= 10000, hint: "10,000점 넘기기 (어려움에서)", text: "섭외 전화 드렸는데 바빠서 못 받으시네요. 그게 또 맛집의 증거죠." },
  { id: "survivor", name: "어려움생존자", rating: 3, tier: 2, when: (s) => s.difficulty === "hard" && s.served >= 10 && s.stars < 3, hint: "어려움에서 10건 넘게 내보내되 몇 건은 놓치기", text: "전쟁터에서 토스트를 받아 왔습니다. 살아서 받은 것만으로 감사합니다." },
  { id: "inspector", name: "위생점검원", rating: 4, tier: 2, when: (s) => s.burnts === 0 && s.wastes === 0 && s.served >= 15, hint: "하나도 태우거나 버리지 않고 15건 내보내기", text: "점검 나왔다가 그냥 먹고 갑니다. 버리는 게 하나도 없네요. 이상 없음." },
  { id: "ghost", name: "새벽세시손님", rating: 2, tier: 2, when: (s) => s.served === 0 && s.burnts >= 4, hint: "하나도 못 내보내고 4개 태우기", text: "불 꺼진 줄 알았는데 연기가 나길래 들어왔습니다. 저는 뭘 본 걸까요." },
];

export const TIER_LABEL = ["흔함", "특별", "희귀"] as const;

export function reviewById(id: string | null): Review | undefined {
  return REVIEWS.find((review) => review.id === id);
}

/** 별 0~3개. 놓친 주문이 없으면 3개, 두 건까지는 2개, 그보다 많으면 1개. 하나도 못 내보냈으면 0개. */
export function starsOf(served: number, missed: number): number {
  if (served === 0) return 0;
  return missed === 0 ? 3 : missed <= 2 ? 2 : 1;
}

/**
 * 이번 판에 나올 평가를 고른다.
 * 조건이 맞는 것 중에서 아직 못 받은 것을 먼저, 그중에서도 희귀한 것을 먼저 준다. 같은 급이면 시드로 고른다.
 * 조건이 맞는 것을 이미 다 받았으면 그중에서 고른다.
 */
export function pickReview(stats: RunStats, seed: number, collected: ReadonlySet<string>): Review {
  const matching = REVIEWS.filter((review) => review.when(stats));
  const fresh = matching.filter((review) => !collected.has(review.id));
  const pool = fresh.length > 0 ? fresh : matching;
  const top = Math.max(...pool.map((review) => review.tier));
  const best = pool.filter((review) => review.tier === top);
  return best[Math.abs(Math.floor(seed)) % best.length];
}
