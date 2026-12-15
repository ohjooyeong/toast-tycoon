"use client";

// 소리 설정. 효과음과 배경음악의 크기를 따로 정하고, 배경음악 곡을 고르고, 진동을 켜고 끈다. 값은 이 기기에만 저장된다.

import { useEffect, useState } from "react";
import { startPreview, stopPreview } from "@/game/music";
import { previewPack, previewSound } from "@/game/sound";
import { DEFAULT_VOLUME, useGame } from "@/game/store";
import { SFX_PACKS, TRACKS, type TrackId } from "@/game/tracks";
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

/** 효과음 묶음 고르기. 누르면 그 묶음의 소리 몇 가지를 들려준다. */
function PackList() {
  const sfxPack = useGame((s) => s.sfxPack);
  const setSfxPack = useGame((s) => s.setSfxPack);
  return (
    <div role="radiogroup" aria-label="효과음 묶음" className="mt-3 flex gap-2">
      {SFX_PACKS.map((pack) => {
        const chosen = pack.id === sfxPack;
        return (
          <button
            key={pack.id}
            type="button"
            role="radio"
            aria-checked={chosen}
            onClick={() => {
              setSfxPack(pack.id);
              const game = useGame.getState();
              if (game.sfxVolume <= 0) game.setSfxVolume(DEFAULT_VOLUME.sfx);
              previewPack();
            }}
            className={`h-11 min-w-0 flex-1 rounded-xl border-3 border-ink px-1 text-center text-lg whitespace-nowrap ${FOCUS} ${chosen ? "bg-mustard" : "bg-slip"}`}
          >
            {pack.name}
          </button>
        );
      })}
    </div>
  );
}

/** 배경음악 곡 고르기. 곡을 누르면 그 곡으로 정하고 처음부터 들려준다. */
function TrackList() {
  const musicTrack = useGame((s) => s.musicTrack);
  const setMusicTrack = useGame((s) => s.setMusicTrack);
  const [hearing, setHearing] = useState<TrackId | null>(null);
  const [failed, setFailed] = useState(false);

  // 화면을 닫으면 듣던 곡도 그친다.
  useEffect(() => stopPreview, []);

  const pick = (id: TrackId) => {
    setMusicTrack(id);
    // 꺼 둔 채로는 들을 수 없으니 처음 크기로 켠다.
    const game = useGame.getState();
    if (game.musicVolume <= 0) game.setMusicVolume(DEFAULT_VOLUME.music);
    setHearing(id);
    setFailed(false);
    void startPreview(id).then((ok) => {
      if (ok) return;
      setFailed(true);
      setHearing((now) => (now === id ? null : now));
    });
  };

  const hush = () => {
    stopPreview();
    setHearing(null);
  };

  return (
    <div className="mt-3">
      <div role="radiogroup" aria-label="배경음악 곡" className="flex flex-col gap-2">
        {TRACKS.map((track) => {
          const chosen = track.id === musicTrack;
          const playing = track.id === hearing;
          return (
            <div key={track.id} className="flex items-center gap-2">
              <button
                type="button"
                role="radio"
                aria-checked={chosen}
                onClick={() => pick(track.id)}
                className={`flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border-3 border-ink px-3 text-left text-lg ${FOCUS} ${chosen ? "bg-mustard" : "bg-slip"}`}
              >
                <span aria-hidden className={`size-3 shrink-0 rounded-full border-2 border-ink ${chosen ? "bg-ink" : "bg-transparent"}`} />
                <span className="truncate">{track.name}</span>
                {playing && <span className="sr-only">듣는 중</span>}
              </button>
              {playing && (
                <button type="button" onClick={hush} className={`h-11 w-16 shrink-0 rounded-xl border-3 border-ink bg-slip text-lg shadow-[0_3px_0_var(--color-ink)] ${FOCUS}`}>
                  그만
                </button>
              )}
            </div>
          );
        })}
      </div>
      <p role="status" className="mt-2 text-sm text-ink/70">
        {failed ? "곡을 받지 못했어요. 잠시 뒤에 다시 눌러 주세요." : "곡을 누르면 들어 볼 수 있어요."}
      </p>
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
        <PackList />
        <Volume label="배경음악" value={musicVolume} fallback={DEFAULT_VOLUME.music} onChange={setMusicVolume} />
        <TrackList />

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
        <p className="mt-2 text-sm text-ink/70">배경음악은 판이 도는 동안에만 나와요. 진동은 되는 휴대폰에서만 울려요.</p>
      </div>

      <button type="button" onClick={onClose} className={`chunk mt-5 h-12 w-full rounded-xl bg-ink text-xl text-slip ${FOCUS}`}>
        닫기
      </button>
    </div>
  );
}
