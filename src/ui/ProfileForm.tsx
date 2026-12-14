"use client";

// 닉네임과 동네를 정하는 화면. 로그인도 위치 권한도 쓰지 않는다.

import { useState } from "react";
import { useProfile } from "@/game/profile";
import { REGIONS, districtCode } from "@/meta/districts";
import { NICKNAME, NICKNAME_PROBLEM, checkNickname, randomNickname } from "@/meta/profile";
import type { NicknameProblem } from "@/meta/profile";

const FIELD =
  "h-12 w-full rounded-lg border-3 border-ink bg-white px-3 text-lg text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ketchup disabled:opacity-50";

type Props = {
  /** 방금 끝낸 판. 등록하면 그 판이 이 이름으로 올라간다. */
  claimRunId: string | null;
  onDone: (claimed: boolean) => void;
  /** 없으면 "나중에" 버튼을 보여 주지 않는다. */
  onCancel?: () => void;
  title?: string;
  note?: string;
  submitLabel?: string;
};

export function ProfileForm({ claimRunId, onDone, onCancel, title = "닉네임과 동네", note = "랭킹에 이 이름과 동네로 올라가요. 로그인은 없어요.", submitLabel = "정하기" }: Props) {
  const profile = useProfile((s) => s.profile);
  const register = useProfile((s) => s.register);

  const [savedRegion, savedDistrict] = profile ? [profile.districtCode.split(" ")[0], profile.districtCode.split(" ").slice(1).join(" ")] : ["", ""];
  // 처음 정하는 사람에게는 닉네임을 하나 지어서 채워 둔다. 그대로 써도 되고 고쳐도 된다.
  const [nickname, setNickname] = useState(() => profile?.nickname ?? randomNickname());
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
    if (result.reason === "busy") return setError("너무 여러 번 등록했어요. 잠시 뒤에 다시 해 주세요");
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
      <h2 className="text-center font-sign text-2xl">{title}</h2>
      <p className="mt-1 text-center text-sm text-ink/70">{note}</p>

      <label className="mt-4 block text-base" htmlFor="nickname">
        닉네임 ({NICKNAME.min}~{NICKNAME.max}자, 한글·영문·숫자)
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id="nickname"
          className={`min-w-0 flex-1 ${FIELD}`}
          value={nickname}
          onChange={(event) => setNickname(event.target.value)}
          maxLength={NICKNAME.max * 2}
          autoComplete="nickname"
          enterKeyHint="done"
          spellCheck={false}
        />
        <button
          type="button"
          onClick={() => {
            setNickname(randomNickname());
            setError("");
          }}
          className="h-12 shrink-0 rounded-lg border-3 border-ink bg-slip px-3 text-base focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ketchup"
        >
          다시 뽑기
        </button>
      </div>

      <label className="mt-3 block text-base" htmlFor="region">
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

      <p className="mt-2 min-h-5 text-sm text-ketchup" role="alert">
        {error}
      </p>

      <button
        type="submit"
        disabled={busy}
        className="chunk mt-1 h-12 w-full rounded-xl bg-mustard text-xl focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ketchup disabled:opacity-60"
      >
        {busy ? "등록하는 중…" : submitLabel}
      </button>
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="mt-3 h-10 w-full rounded-lg text-base text-ink/70 underline decoration-ink/30 underline-offset-4 hover:text-ink focus-visible:outline-3 focus-visible:outline-ketchup"
        >
          나중에
        </button>
      )}
    </form>
  );
}
