// 효과음과 진동. 효과음은 Kenney의 소리 묶음(CC0)에서 고른 파일이다 (public/sounds/kenney).
// 규칙에서 일어난 일마다 짧은 소리를 낸다. 잘한 일은 밝게, 못한 일은 둔하게.

import { onGameEvents, useGame } from "./store";

const SOUNDS = ["place", "flip", "perfect", "good", "late", "top", "sauce", "serve", "bonus", "reject", "discard", "burnt", "expired", "order", "over"] as const;
type SoundName = (typeof SOUNDS)[number];

let context: AudioContext | null = null;
let master: GainNode | null = null;
const buffers = new Map<SoundName, AudioBuffer>();
let loading = false;

function audio(): AudioContext | null {
  if (typeof window === "undefined" || !("AudioContext" in window)) return null;
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.6;
    master.connect(context.destination);
  }
  // 브라우저는 사람이 누른 뒤에야 소리를 허락한다. 판은 늘 누름으로 시작하므로 그때 풀린다.
  if (context.state === "suspended") void context.resume();
  return context;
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
  if (!ctx || !master || !buffer) return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(master);
  source.start(ctx.currentTime + at);
}

function buzz(pattern: number | number[]) {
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
  if (useGame.getState().sound) load();
  return onGameEvents((events) => {
    if (!useGame.getState().sound) return;
    load();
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
