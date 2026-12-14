// 닉네임 규칙. 화면과 서버가 같은 규칙을 쓴다.

export const NICKNAME = { min: 2, max: 8 } as const;

/** 한글, 영문, 숫자만 받는다. 띄어쓰기와 기호는 받지 않는다. */
const ALLOWED = /^[가-힣a-zA-Z0-9]+$/;

export type NicknameProblem = "too-short" | "too-long" | "bad-characters" | "banned";

/**
 * 닉네임에 들어가면 안 되는 말. 소문자로 바꾼 닉네임에 이 말이 들어 있으면 거절한다.
 * 욕설과 성적인 말, 그리고 운영자인 척하는 말이다. 흔한 것만 막는 얕은 목록이라 돌려 쓴 말은 지나간다.
 * 멀쩡한 말이 걸릴 수 있어 짧은 말은 넣지 않았다.
 */
const BANNED = [
  "시발", "씨발", "씨바", "씨팔", "시팔", "쓰발", "병신", "븅신", "좆", "존나", "졸라", "개새", "새끼", "색히", "지랄", "염병", "엠창", "느금", "니애미", "니미", "애미",
  "미친놈", "미친년", "썅", "쌍놈", "쌍년", "창녀", "걸레", "섹스", "야동", "자위", "성기", "보지", "자지", "강간", "살인", "자살", "일베", "한남", "김치녀", "장애인",
  "fuck", "shit", "bitch", "cunt", "dick", "pussy", "porn", "sex", "nigg", "fag", "rape",
  "운영자", "관리자", "운영진", "admin", "official",
];

export function hasBannedWord(nickname: string): boolean {
  const lower = nickname.toLowerCase();
  return BANNED.some((word) => lower.includes(word));
}

export function checkNickname(value: unknown): { ok: true; nickname: string } | { ok: false; problem: NicknameProblem } {
  const nickname = typeof value === "string" ? value.trim() : "";
  const length = [...nickname].length;
  if (length < NICKNAME.min) return { ok: false, problem: "too-short" };
  if (length > NICKNAME.max) return { ok: false, problem: "too-long" };
  if (!ALLOWED.test(nickname)) return { ok: false, problem: "bad-characters" };
  if (hasBannedWord(nickname)) return { ok: false, problem: "banned" };
  return { ok: true, nickname };
}

export const NICKNAME_PROBLEM: Record<NicknameProblem, string> = {
  "too-short": `닉네임은 ${NICKNAME.min}자 이상이어야 해요`,
  "too-long": `닉네임은 ${NICKNAME.max}자까지예요`,
  "bad-characters": "한글, 영문, 숫자만 쓸 수 있어요",
  banned: "쓸 수 없는 말이 들어 있어요",
};

/** 자동으로 지어 주는 닉네임의 재료. 꾸미는 말 + 가게에 있는 것 + 숫자 두 자리. 어떻게 짝지어도 8자를 넘지 않는다. */
export const NICKNAME_PARTS = {
  first: ["바삭한", "따끈한", "노릇한", "든든한", "달콤한", "고소한", "배고픈", "씩씩한", "수줍은", "용감한", "졸린", "빠른", "느긋한", "신난"],
  second: ["식빵", "계란", "치즈", "햄", "양배추", "베이컨", "뒤집개", "철판", "버터", "케첩", "토스트", "사장"],
} as const;

/** 닉네임을 하나 지어 준다. 예: 바삭한식빵27. random은 0 이상 1 미만의 수를 돌려주는 함수다. */
export function randomNickname(random: () => number = Math.random): string {
  const pick = <T>(list: readonly T[]) => list[Math.min(Math.floor(random() * list.length), list.length - 1)];
  const number = 10 + Math.min(Math.floor(random() * 90), 89);
  return `${pick(NICKNAME_PARTS.first)}${pick(NICKNAME_PARTS.second)}${number}`;
}
