// 배경음악. 판이 도는 동안 음원 파일 하나를 되풀이해 튼다 (public/sounds/music).
// 곡은 Doge의 "Catchy Swing"(CC0, OpenGameArt)이고 길이가 60초라 한 판과 거의 같다.
// 크기는 소리 설정의 배경음악 값을 따른다. 0이면 파일을 받지도 않는다.

import { musicOutput } from "./sound";
import { useGame } from "./store";

const FILE = "/sounds/music/catchy-swing.m4a";
const FADE = 0.15; // 그칠 때 줄어드는 시간(초)

let buffer: AudioBuffer | null = null;
// 되풀이할 구간(초). 압축하면서 앞뒤에 붙은 무음을 빼야 이어 붙인 자리가 끊기지 않는다.
let loopFrom = 0;
let loopTo = 0;

function findLoop(decoded: AudioBuffer) {
  const data = decoded.getChannelData(0);
  const loud = (index: number) => Math.abs(data[index]) > 0.003;
  let first = 0;
  let last = data.length - 1;
  while (first < last && !loud(first)) first++;
  while (last > first && !loud(last)) last--;
  loopFrom = first / decoded.sampleRate;
  loopTo = (last + 1) / decoded.sampleRate;
}
let loading: Promise<void> | null = null;

function load(ctx: AudioContext): Promise<void> {
  loading ??= fetch(FILE)
    .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error("no music"))))
    .then((data) => ctx.decodeAudioData(data))
    .then((decoded) => {
      findLoop(decoded);
      buffer = decoded;
    })
    .catch(() => {
      // 못 받으면 음악 없이 간다. 게임은 그대로 된다.
    });
  return loading;
}

/** 판이 도는 동안 배경음악을 튼다. 돌려주는 함수를 부르면 그친다. */
export function attachMusic(): () => void {
  let playing: { source: AudioBufferSourceNode; gain: GainNode; startedAt: number; from: number } | null = null;
  // 멈췄다 풀면 곡이 멈춘 자리에서 이어지도록 기억해 둔 위치(초)
  let resumeFrom = 0;

  const stop = () => {
    if (!playing) return;
    const { source, gain, startedAt, from } = playing;
    playing = null;
    const now = gain.context.currentTime;
    resumeFrom = loopFrom + ((from - loopFrom + now - startedAt) % (loopTo - loopFrom));
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + FADE);
    source.stop(now + FADE + 0.02);
  };

  const wanted = () => {
    const { phase, musicVolume, pausedAt } = useGame.getState();
    return phase === "playing" && musicVolume > 0 && pausedAt === null && !document.hidden;
  };

  const sync = () => {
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
    source.loopStart = loopFrom;
    source.loopEnd = loopTo;
    const gain = output.ctx.createGain();
    source.connect(gain).connect(output.out);
    // 멈춘 적 없는 새 판은 곡의 처음부터 튼다.
    const { pausedMs } = useGame.getState();
    const from = pausedMs > 0 ? Math.max(resumeFrom, loopFrom) : loopFrom;
    source.start(0, from);
    playing = { source, gain, startedAt: output.ctx.currentTime, from };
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
