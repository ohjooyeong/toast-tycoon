"use client";

// 소리 설정. 효과음과 배경음악의 크기를 따로 정하고, 진동을 켜고 끈다. 값은 이 기기에만 저장된다.

import { MUSIC_READY } from "@/game/music";
import { previewSound } from "@/game/sound";
import { DEFAULT_VOLUME, useGame } from "@/game/store";
import { BOARD, FOCUS } from "./menu";

function Volume({ label, value, fallback, onChange, onSettle }: { label: string; value: number; fallback: number; onChange: (value: number) => void; onSettle?: () => void }) {
  const on = value > 0;
  return (
    <div className="mt-5 first:mt-0">
      <div className="flex items-center justify-between">
        <label htmlFor={`volume-${label}`} className="font-sign text-2xl">
          {label}
        </label>
        <span className="text-lg text-ink/70" aria-hidden>
          {on ? value : "꺼짐"}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-3">
        <input
          id={`volume-${label}`}
          type="range"
          min={0}
          max={100}
          step={5}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          onPointerUp={onSettle}
          onKeyUp={onSettle}
          className={`h-11 min-w-0 flex-1 touch-pan-y accent-ketchup scheme-light ${FOCUS}`}
        />
        <button
          type="button"
          aria-pressed={on}
          aria-label={`${label} ${on ? "끄기" : "켜기"}`}
          onClick={() => {
            onChange(on ? 0 : fallback);
            if (!on) onSettle?.();
          }}
          className={`h-11 w-16 shrink-0 rounded-xl border-3 border-ink text-lg ${FOCUS} ${on ? "bg-slip shadow-[0_3px_0_var(--color-ink)]" : "translate-y-[3px] bg-ink text-slip"}`}
        >
          {on ? "끄기" : "켜기"}
        </button>
      </div>
    </div>
  );
}

export function SoundPanel({ onClose }: { onClose: () => void }) {
  const sfxVolume = useGame((s) => s.sfxVolume);
  const setSfxVolume = useGame((s) => s.setSfxVolume);
  const musicVolume = useGame((s) => s.musicVolume);
  const setMusicVolume = useGame((s) => s.setMusicVolume);
  const vibrate = useGame((s) => s.vibrate);
  const setVibrate = useGame((s) => s.setVibrate);

  return (
    <div className={`p-5 text-left ${BOARD}`}>
      <h2 className="text-center font-sign text-3xl">소리 설정</h2>

      <div className="mt-5">
        <Volume label="효과음" value={sfxVolume} fallback={DEFAULT_VOLUME.sfx} onChange={setSfxVolume} onSettle={previewSound} />
        {MUSIC_READY && <Volume label="배경음악" value={musicVolume} fallback={DEFAULT_VOLUME.music} onChange={setMusicVolume} />}

        <div className="mt-5 flex items-center justify-between">
          <span className="font-sign text-2xl">진동</span>
          <button
            type="button"
            aria-pressed={vibrate}
            aria-label={`진동 ${vibrate ? "끄기" : "켜기"}`}
            onClick={() => setVibrate(!vibrate)}
            className={`h-11 w-16 rounded-xl border-3 border-ink text-lg ${FOCUS} ${vibrate ? "bg-slip shadow-[0_3px_0_var(--color-ink)]" : "translate-y-[3px] bg-ink text-slip"}`}
          >
            {vibrate ? "끄기" : "켜기"}
          </button>
        </div>
        <p className="mt-2 text-sm text-ink/70">{MUSIC_READY && "배경음악은 판이 도는 동안에만 나와요. "}진동은 되는 휴대폰에서만 울려요.</p>
      </div>

      <button type="button" onClick={onClose} className={`chunk mt-5 h-12 w-full rounded-xl bg-ink text-xl text-slip ${FOCUS}`}>
        닫기
      </button>
    </div>
  );
}
