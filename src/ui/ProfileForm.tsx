"use client";

// 닉네임과 동네를 정하는 화면. 로그인도 위치 권한도 쓰지 않는다.

import { useState } from "react";
import { useProfile } from "@/game/profile";
import { REGIONS, districtCode } from "@/meta/districts";
import { NICKNAME, NICKNAME_PROBLEM, checkNickname } from "@/meta/profile";
import type { NicknameProblem } from "@/meta/profile";

const FIELD =
  "h-11 w-full rounded-lg border border-stone-600 bg-stone-800 px-3 text-base text-stone-50 focus-visible:border-amber-400 focus-visible:ring-2 focus-visible:ring-amber-300/40 focus-visible:outline-none";

/** claimRunId: 방금 끝낸 판. 등록하면 그 판이 이 이름으로 올라간다. */
export function ProfileForm({ claimRunId, onDone, onCancel }: { claimRunId: string | null; onDone: (claimed: boolean) => void; onCancel: () => void }) {
  const profile = useProfile((s) => s.profile);
  const register = useProfile((s) => s.register);

  const [savedRegion, savedDistrict] = profile ? [profile.districtCode.split(" ")[0], profile.districtCode.split(" ").slice(1).join(" ")] : ["", ""];
  const [nickname, setNickname] = useState(profile?.nickname ?? "");
  const [region, setRegion] = useState(savedRegion);
  const [district, setDistrict] = useState(savedDistrict);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const districts = REGIONS.find((r) => r.name === region)?.districts ?? [];

  const submit = async () => {
    const checked = checkNickname(nickname);
    if (!checked.ok) return setError(NICKNAME_PROBLEM[checked.problem]);
    if (!region || !district) return setError("동네를 골라 주세요");
    setError("");
    setBusy(true);
    const result = await register(checked.nickname, districtCode(region, district), claimRunId);
    setBusy(false);
    if (result.ok) return onDone(result.claimed);
    // 서버에 닿지 못했거나 아직 랭킹이 열리지 않았으면 이 기기에만 저장된다.
    if (result.reason !== "rejected") return onDone(false);
    setError(result.detail && result.detail in NICKNAME_PROBLEM ? NICKNAME_PROBLEM[result.detail as NicknameProblem] : "등록하지 못했어요. 다시 시도해 주세요");
  };

  return (
    <form
      className="text-left"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <h2 className="text-center text-xl font-extrabold">닉네임과 동네</h2>
      <p className="mt-1 text-center text-xs text-stone-400">랭킹에 이 이름과 동네로 올라가요. 로그인은 없어요.</p>

      <label className="mt-4 block text-xs font-bold text-stone-300" htmlFor="nickname">
        닉네임 ({NICKNAME.min}~{NICKNAME.max}자, 한글·영문·숫자)
      </label>
      <input
        id="nickname"
        className={`mt-1 ${FIELD}`}
        value={nickname}
        onChange={(event) => setNickname(event.target.value)}
        maxLength={NICKNAME.max * 2}
        autoComplete="nickname"
        enterKeyHint="done"
        spellCheck={false}
      />

      <label className="mt-3 block text-xs font-bold text-stone-300" htmlFor="region">
        동네
      </label>
      <div className="mt-1 grid grid-cols-2 gap-2">
        <select
          id="region"
          className={FIELD}
          value={region}
          onChange={(event) => {
            setRegion(event.target.value);
            setDistrict("");
          }}
        >
          <option value="">시/도</option>
          {REGIONS.map((r) => (
            <option key={r.name} value={r.name}>
              {r.name}
            </option>
          ))}
        </select>
        <select aria-label="시/군/구" className={FIELD} value={district} onChange={(event) => setDistrict(event.target.value)} disabled={!region}>
          <option value="">시/군/구</option>
          {districts.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <p className="mt-2 min-h-5 text-sm text-red-300" role="alert">
        {error}
      </p>

      <button
        type="submit"
        disabled={busy}
        className="mt-1 h-12 w-full rounded-xl bg-amber-400 text-lg font-extrabold text-stone-900 hover:bg-amber-300 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none disabled:opacity-60"
      >
        {busy ? "등록하는 중…" : "정하기"}
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="mt-2 h-10 w-full rounded-lg text-sm text-stone-400 hover:text-stone-200 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
      >
        나중에
      </button>
    </form>
  );
}
