// 효과음과 진동, 그리고 소리가 나가는 길. 효과음은 Kenney의 소리 묶음(CC0)에서 고른 파일이다 (public/sounds/kenney).
// 규칙에서 일어난 일마다 짧은 소리를 낸다. 잘한 일은 밝게, 못한 일은 둔하게.

import { DEFAULT_VOLUME, onGameEvents, useGame } from "./store";

const SOUNDS = ["place", "flip", "perfect", "good", "late", "top", "sauce", "serve", "bonus", "reject", "discard", "burnt", "expired", "order", "over"] as const;
type SoundName = (typeof SOUNDS)[number];

let context: AudioContext | null = null;
let master: GainNode | null = null;
let sfxBus: GainNode | null = null;
let musicBus: GainNode | null = null;
const buffers = new Map<SoundName, AudioBuffer>();
let loading = false;

function audio(): AudioContext | null {
  if (typeof window === "undefined" || !("AudioContext" in window)) return null;
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.6;
    master.connect(context.destination);
    sfxBus = context.createGain();
    sfxBus.connect(master);
    musicBus = context.createGain();
    musicBus.connect(master);
    applyVolumes();
    useGame.subscribe(applyVolumes);
  }
  // 브라우저는 사람이 누른 뒤에야 소리를 허락한다. 판은 늘 누름으로 시작하므로 그때 풀린다.
  if (context.state === "suspended") void context.resume();
  return context;
}

/** 설정의 크기(0~100)를 두 길에 옮긴다. 귀에는 제곱으로 줄여야 고르게 들린다. */
function applyVolumes() {
  const { sfxVolume, musicVolume } = useGame.getState();
  if (sfxBus) sfxBus.gain.value = (sfxVolume / DEFAULT_VOLUME.sfx) ** 2; // 처음 크기에서 1
  // 음악은 계속 깔리므로 효과음보다 작게 둔다. 처음 크기(50)에서 0.4다.
  if (musicBus) musicBus.gain.value = (musicVolume / 100) ** 2 * 1.6;
}

/** 배경음악이 나갈 길. 소리를 낼 수 없는 곳에서는 null이다. */
export function musicOutput(): { ctx: AudioContext; out: GainNode } | null {
  const ctx = audio();
  return ctx && musicBus ? { ctx, out: musicBus } : null;
}

/** 시작 전 3, 2, 1을 셀 때마다 톡, 시작할 때는 밝은 소리 */
export function countSound(go: boolean) {
  if (useGame.getState().sfxVolume <= 0) return;
  load();
  if (go) play("perfect", 0.9);
  else play("top", 0.8);
}

/** 설정 화면에서 크기를 바꿨을 때 들려주는 소리 */
export function previewSound() {
  load();
  play("serve", 1);
}

/** 소리 파일을 미리 받아 풀어 둔다. 다 합쳐 90KB쯤이다. */
function load() {
  const ctx = audio();
  if (!ctx || loading) return;
  loading = true;
  for (const name of SOUNDS) {
    fetch(`/sounds/kenney/${name}.m4a`)
      .then((response) => response.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => buffers.set(name, buffer))
      .catch(() => {
        // 못 받은 소리는 내지 않는다. 게임은 그대로 된다.
      });
  }
}

/** 소리 하나. at은 지금부터 몇 초 뒤, rate는 빠르기(높이)다. */
function play(name: SoundName, volume = 1, rate = 1, at = 0) {
  const ctx = audio();
  const buffer = buffers.get(name);
  if (!ctx || !sfxBus || !buffer) return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(sfxBus);
  source.start(ctx.currentTime + at);
}

function buzz(pattern: number | number[]) {
  if (!useGame.getState().vibrate) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // 진동이 없는 기기에서는 넘어간다.
  }
}

const semitone = (base: number, steps: number) => base * 2 ** (steps / 12);

/** 규칙의 사건을 듣고 소리를 낸다. 돌려주는 함수를 부르면 그만 듣는다. */
export function attachSound(): () => void {
  // 첫 소리부터 나도록 화면이 뜰 때 받아 둔다.
  if (useGame.getState().sfxVolume > 0) load();
  return onGameEvents((events) => {
    // 효과음을 꺼도 진동은 따로 울린다. 크기가 0이면 소리는 나가는 길에서 사라진다.
    if (useGame.getState().sfxVolume > 0) load();
    let ordered = false;
    for (const event of events) {
      switch (event.type) {
        case "placed":
          play("place", 0.9);
          break;
        case "flipped":
          play("flip", 0.5);
          if (event.timing === "perfect") {
            play("perfect", 0.9, 1, 0.03);
            buzz(12);
          } else if (event.timing === "good") play("good", 0.8, 1, 0.03);
          else play("late", 0.7, 0.8, 0.03);
          break;
        case "topped":
          // 같은 소리가 되풀이되면 지루하니 높이를 조금씩 바꾼다.
          play("top", 0.8, semitone(1, Math.floor(Math.random() * 5)));
          break;
        case "sauced":
          play("sauce", 0.7);
          break;
        case "served":
          // 연속으로 내보낼수록 반음씩 올라간다.
          play("serve", 1, semitone(1, Math.min(event.combo - 1, 12)));
          if (event.bonus > 0) play("bonus", 1, 1, 0.12);
          buzz(event.bonus > 0 ? [20, 30, 40] : 18);
          break;
        case "rushed":
        case "rejected":
          play("reject", 0.5);
          break;
        case "wasted":
        case "discarded":
          play("discard", 0.6);
          break;
        case "burnt":
          play("burnt", 0.8);
          buzz([40, 40, 40]);
          break;
        case "expired":
          play("expired", 0.7);
          buzz(40);
          break;
        case "ordered":
          ordered = true;
          break;
        case "over":
          play("over", 1);
          break;
      }
    }
    // 주문이 한꺼번에 여러 건 들어와도 종은 한 번만 친다.
    if (ordered) play("order", 0.5);
  });
}
