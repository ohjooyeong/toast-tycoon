// 닉네임 규칙. 화면과 서버가 같은 규칙을 쓴다.

export const NICKNAME = { min: 2, max: 8 } as const;

/** 한글, 영문, 숫자만 받는다. 띄어쓰기와 기호는 받지 않는다. */
const ALLOWED = /^[가-힣a-zA-Z0-9]+$/;

export type NicknameProblem = "too-short" | "too-long" | "bad-characters";

export function checkNickname(value: unknown): { ok: true; nickname: string } | { ok: false; problem: NicknameProblem } {
  const nickname = typeof value === "string" ? value.trim() : "";
  const length = [...nickname].length;
  if (length < NICKNAME.min) return { ok: false, problem: "too-short" };
  if (length > NICKNAME.max) return { ok: false, problem: "too-long" };
  if (!ALLOWED.test(nickname)) return { ok: false, problem: "bad-characters" };
  return { ok: true, nickname };
}

export const NICKNAME_PROBLEM: Record<NicknameProblem, string> = {
  "too-short": `닉네임은 ${NICKNAME.min}자 이상이어야 해요`,
  "too-long": `닉네임은 ${NICKNAME.max}자까지예요`,
  "bad-characters": "한글, 영문, 숫자만 쓸 수 있어요",
};
