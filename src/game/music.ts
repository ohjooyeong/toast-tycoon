// 배경음악. 판이 도는 동안 고른 곡의 음원 파일을 되풀이해 튼다 (곡 목록은 tracks.ts, 파일은 public/sounds/music).
// 크기는 소리 설정의 배경음악 값을 따른다. 0이면 파일을 받지도 않는다.
// 소리 설정에서는 곡을 골라 미리 들어 볼 수 있다.

import { musicOutput } from "./sound";
import { useGame } from "./store";
import { trackFile, type TrackId } from "./tracks";

const FADE = 0.15; // 그칠 때 줄어드는 시간(초)

// 되풀이할 구간(초). 압축하면서 앞뒤에 붙은 무음을 빼야 이어 붙인 자리가 끊기지 않는다.
type Loaded = { buffer: AudioBuffer; loopFrom: number; loopTo: number };

const loaded = new Map<TrackId, Loaded>();
const loading = new Map<TrackId, Promise<Loaded | null>>();

function findLoop(buffer: AudioBuffer): Loaded {
  const data = buffer.getChannelData(0);
  const loud = (index: number) => Math.abs(data[index]) > 0.003;
  let first = 0;
  let last = data.length - 1;
  while (first < last && !loud(first)) first++;
  while (last > first && !loud(last)) last--;
  return { buffer, loopFrom: first / buffer.sampleRate, loopTo: (last + 1) / buffer.sampleRate };
}

function load(ctx: AudioContext, id: TrackId): Promise<Loaded | null> {
  let promise = loading.get(id);
  if (!promise) {
    promise = fetch(trackFile(id))
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error("no music"))))
      .then((data) => ctx.decodeAudioData(data))
      .then((decoded) => {
        const track = findLoop(decoded);
        loaded.set(id, track);
        return track;
      })
      .catch(() => {
        // 못 받으면 음악 없이 간다. 게임은 그대로 된다. 다음에 다시 받아 본다.
        loading.delete(id);
        return null;
      });
    loading.set(id, promise);
  }
  return promise;
}

type Playing = { source: AudioBufferSourceNode; gain: GainNode; startedAt: number; from: number; track: Loaded };

function startSource(output: { ctx: AudioContext; out: GainNode }, track: Loaded, from: number): Playing {
  const source = output.ctx.createBufferSource();
  source.buffer = track.buffer;
  source.loop = true;
  source.loopStart = track.loopFrom;
  source.loopEnd = track.loopTo;
  const gain = output.ctx.createGain();
  source.connect(gain).connect(output.out);
  source.start(0, from);
  return { source, gain, startedAt: output.ctx.currentTime, from, track };
}

/** 소리를 줄이며 그친다. 그친 자리(초)를 돌려준다. */
function fadeOut({ source, gain, startedAt, from, track }: Playing): number {
  const now = gain.context.currentTime;
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(0, now + FADE);
  source.stop(now + FADE + 0.02);
  return track.loopFrom + ((from - track.loopFrom + now - startedAt) % (track.loopTo - track.loopFrom));
}

// 미리 듣기. 한 번에 한 곡만 튼다.
let preview: Playing | null = null;
let previewWanted: TrackId | null = null;

/** 미리 듣던 곡을 그친다. */
export function stopPreview() {
  previewWanted = null;
  if (preview) fadeOut(preview);
  preview = null;
}

/** 소리 설정에서 곡을 처음부터 들려준다. 틀었으면 true, 못 틀었으면 false. */
export async function startPreview(id: TrackId): Promise<boolean> {
  stopPreview();
  const output = musicOutput();
  if (!output) return false;
  previewWanted = id;
  const track = await load(output.ctx, id);
  // 받는 사이에 다른 곡을 골랐거나 그쳤으면 틀지 않는다.
  if (previewWanted !== id) return true;
  if (!track) {
    previewWanted = null;
    return false;
  }
  preview = startSource(output, track, track.loopFrom);
  return true;
}

/** 판이 도는 동안 배경음악을 튼다. 돌려주는 함수를 부르면 그친다. */
export function attachMusic(): () => void {
  let playing: Playing | null = null;
  let playingId: TrackId | null = null;
  // 멈췄다 풀면 곡이 멈춘 자리에서 이어지도록 기억해 둔 위치(초)
  let resumeFrom = 0;

  const stop = () => {
    if (!playing) return;
    resumeFrom = fadeOut(playing);
    playing = null;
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
    stopPreview();
    const id = useGame.getState().musicTrack;
    const track = loaded.get(id);
    if (!track) {
      // 다 받았을 때도 판이 돌고 있으면 그때 튼다.
      void load(output.ctx, id).then((got) => {
        if (got) sync();
      });
      return;
    }
    // 멈춘 적 없는 새 판은 곡의 처음부터 튼다.
    const { pausedMs } = useGame.getState();
    const from = pausedMs > 0 && playingId === id ? Math.max(resumeFrom, track.loopFrom) : track.loopFrom;
    playing = startSource(output, track, from);
    playingId = id;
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
