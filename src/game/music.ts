// 배경음악. 판이 도는 동안 음원 파일 하나를 되풀이해 튼다 (public/sounds/music).
// 크기는 소리 설정의 배경음악 값을 따른다. 0이면 파일을 받지도 않는다.

import { musicOutput } from "./sound";
import { useGame } from "./store";

/** 음원 파일을 넣었는지. 곡을 고르기 전이라 아직 없다. false인 동안은 받으려 하지 않고, 소리 설정에도 배경음악이 보이지 않는다. */
export const MUSIC_READY = false;
const FILE = "/sounds/music/loop.m4a";
const FADE = 0.15; // 그칠 때 줄어드는 시간(초)

let buffer: AudioBuffer | null = null;
let loading: Promise<void> | null = null;

function load(ctx: AudioContext): Promise<void> {
  loading ??= fetch(FILE)
    .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error("no music"))))
    .then((data) => ctx.decodeAudioData(data))
    .then((decoded) => {
      buffer = decoded;
    })
    .catch(() => {
      // 못 받으면 음악 없이 간다. 게임은 그대로 된다.
    });
  return loading;
}

/** 판이 도는 동안 배경음악을 튼다. 돌려주는 함수를 부르면 그친다. */
export function attachMusic(): () => void {
  let playing: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

  const stop = () => {
    if (!playing) return;
    const { source, gain } = playing;
    playing = null;
    const now = gain.context.currentTime;
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + FADE);
    source.stop(now + FADE + 0.02);
  };

  const wanted = () => {
    const { phase, musicVolume, pausedAt } = useGame.getState();
    return phase === "playing" && musicVolume > 0 && pausedAt === null && !document.hidden;
  };

  const sync = () => {
    if (!MUSIC_READY) return;
    if (!wanted()) return stop();
    if (playing) return;
    const output = musicOutput();
    if (!output) return;
    if (!buffer) {
      // 다 받았을 때도 판이 돌고 있으면 그때 튼다.
      void load(output.ctx).then(() => {
        if (buffer) sync();
      });
      return;
    }
    const source = output.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = output.ctx.createGain();
    source.connect(gain).connect(output.out);
    source.start();
    playing = { source, gain };
  };

  // 소리를 내려면 사람이 한 번 눌러야 하므로, 파일은 첫 판이 시작될 때 받는다.
  const unsubscribe = useGame.subscribe(sync);
  document.addEventListener("visibilitychange", sync);
  return () => {
    unsubscribe();
    document.removeEventListener("visibilitychange", sync);
    stop();
  };
}
