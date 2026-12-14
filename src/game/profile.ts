// 이 기기의 플레이어. 로그인이 없으므로 닉네임, 동네, 기기 토큰을 브라우저에 둔다.

import { create } from "zustand";
import { isDistrictCode } from "@/meta/districts";
import { checkNickname } from "@/meta/profile";
import { registerPlayer } from "./api";
import type { Identity, RegisterResult } from "./api";

const KEY = "toast.profile";

export type Profile = { nickname: string; districtCode: string; deviceToken: string; playerId: string | null };

function newToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function load(): Profile | null {
  try {
    const saved: unknown = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? "null");
    if (typeof saved !== "object" || saved === null) return null;
    const { nickname, districtCode, deviceToken, playerId } = saved as Record<string, unknown>;
    if (!checkNickname(nickname).ok || !isDistrictCode(districtCode) || typeof deviceToken !== "string") return null;
    return { nickname: nickname as string, districtCode, deviceToken, playerId: typeof playerId === "string" ? playerId : null };
  } catch {
    return null;
  }
}

function save(profile: Profile) {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(profile));
  } catch {
    // 저장이 막힌 브라우저에서는 이번 방문 동안만 기억한다.
  }
}

type ProfileStore = {
  profile: Profile | null;
  /**
   * 닉네임과 동네를 정한다. 서버에 등록되면 playerId가 생긴다.
   * 서버가 아직 없으면 이 기기에만 저장해 두고, 다음에 판을 시작할 때 다시 등록을 시도한다.
   */
  register: (nickname: string, districtCode: string, claimRunId: string | null) => Promise<RegisterResult>;
};

export const useProfile = create<ProfileStore>((set, get) => ({
  profile: load(),
  register: async (nickname, districtCode, claimRunId) => {
    const deviceToken = get().profile?.deviceToken ?? newToken();
    const result = await registerPlayer(nickname, districtCode, deviceToken, claimRunId);
    // 서버가 거절한 이름은 저장하지 않는다. 서버에 닿지 못했을 때는 이 기기에만 둔다.
    if (result.ok || result.reason === "offline" || result.reason === "not-ready") {
      const profile = { nickname, districtCode, deviceToken, playerId: result.ok ? result.playerId : null };
      save(profile);
      set({ profile });
    }
    return result;
  },
}));

/** 서버에 등록된 플레이어면 판을 시작할 때 보낼 값 */
export function identity(): Identity | null {
  const profile = useProfile.getState().profile;
  return profile?.playerId ? { playerId: profile.playerId, deviceToken: profile.deviceToken } : null;
}

/** 서버가 이 플레이어를 모른다고 하면 번호만 버린다. 닉네임과 동네는 남아서 다음 등록에 다시 쓰인다. */
export function forgetPlayer(): void {
  const profile = useProfile.getState().profile;
  if (!profile?.playerId) return;
  const next = { ...profile, playerId: null };
  save(next);
  useProfile.setState({ profile: next });
}

/** 이 기기에만 저장된 프로필이 있으면 서버 등록을 다시 시도한다. */
export async function retryRegistration(): Promise<void> {
  const profile = useProfile.getState().profile;
  if (profile && !profile.playerId) await useProfile.getState().register(profile.nickname, profile.districtCode, null);
}
