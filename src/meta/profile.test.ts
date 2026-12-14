import { describe, expect, it } from "vitest";
import { NICKNAME_PARTS, checkNickname, randomNickname } from "./profile";

describe("자동으로 지어 주는 닉네임", () => {
  it("어떻게 짝지어도 닉네임 규칙을 통과한다", () => {
    for (const first of NICKNAME_PARTS.first) for (const second of NICKNAME_PARTS.second) expect(checkNickname(`${first}${second}99`)).toEqual({ ok: true, nickname: `${first}${second}99` });
  });

  it("난수의 양 끝에서도 규칙에 맞는 이름이 나온다", () => {
    expect(randomNickname(() => 0)).toBe("바삭한식빵10");
    expect(randomNickname(() => 0.999999)).toBe("신난사장99");
    expect(checkNickname(randomNickname()).ok).toBe(true);
  });
});
