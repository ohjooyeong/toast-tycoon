// 효과음과 진동, 그리고 소리가 나가는 길. 효과음 묶음은 둘이고 소리 설정에서 고른다.
// 가게는 Shapeforms Audio의 무료 묶음에서 고른 실제 녹음으로, 한 파일로 합쳐 둔 것을 받아서 자른다 (public/sounds/shop).
// 경쾌는 Kenney의 소리 묶음(CC0, public/sounds/kenney), 레트로는 Kronbits의 200 Free SFX(CC0, public/sounds/retro)에서 고른 파일이다.
// 규칙에서 일어난 일마다 짧은 소리를 낸다. 잘한 일은 밝게, 못한 일은 둔하게.

import { onComboBreak } from "./combo";
import { DEFAULT_VOLUME, onGameEvents, useGame } from "./store";
import { SHOP_SPRITE } from "./shopSprite";
import type { SfxPackId } from "./tracks";

const SOUNDS = ["place", "flip", "perfect", "good", "late", "top", "sauce", "serve", "bonus", "reject", "discard", "burnt", "expired", "order", "over"] as const;
type SoundName = (typeof SOUNDS)[number];

let context: AudioContext | null = null;
let master: GainNode | null = null;
let sfxBus: GainNode | null = null;
let musicBus: GainNode | null = null;
const buffers = new Map<string, AudioBuffer>();
const loading = new Set<SfxPackId>();

// 레트로 묶음은 파일마다 크기가 들쭉날쭉해서, 경쾌(Kenney) 묶음의 같은 소리와 비슷하게 들리도록 맞춘 값이다.
const RETRO_GAIN: Record<SoundName, number> = {
  place: 0.83,
  flip: 1.2,
  perfect: 0.64,
  good: 0.88,
  late: 0.22,
  top: 0.49,
  sauce: 1.28,
  serve: 2.04,
  bonus: 0.66,
  reject: 0.47,
  discard: 0.79,
  burnt: 1.58,
  expired: 0.63,
  order: 0.52,
  over: 3.59,
};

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

/** 설정 화면에서 묶음을 바꿨을 때, 받는 대로 몇 가지를 이어서 들려준다. */
export function previewPack() {
  load();
  const pack = useGame.getState().sfxPack;
  const names: SoundName[] = ["place", "flip", "perfect", "top", "serve"];
  let tries = 0;
  const go = () => {
    if (useGame.getState().sfxPack !== pack) return;
    if (!names.every((name) => buffers.has(`${pack}/${name}`))) {
      if (++tries < 30) setTimeout(go, 100);
      return;
    }
    names.forEach((name, index) => play(name, 0.9, 1, index * 0.3));
  };
  go();
}

/** 합친 파일에서 소리 하나를 잘라 낸다. 압축하면 자리가 조금 밀릴 수 있어, 적힌 자리 앞뒤에서 소리가 시작되는 곳을 찾는다. */
function cut(ctx: AudioContext, whole: AudioBuffer, start: number, length: number): AudioBuffer {
  const rate = whole.sampleRate;
  const data = whole.getChannelData(0);
  const from = Math.max(0, Math.floor((start - 0.12) * rate));
  const until = Math.min(data.length, Math.floor((start + 0.12) * rate));
  let first = from;
  while (first < until && Math.abs(data[first]) < 0.004) first++;
  if (first === until) first = Math.floor(start * rate);
  first = Math.max(0, first - 64);
  const size = Math.max(1, Math.min(data.length - first, Math.ceil((length + 0.02) * rate)));
  const piece = ctx.createBuffer(1, size, rate);
  piece.getChannelData(0).set(data.subarray(first, first + size));
  return piece;
}

// 연속 음. 어느 묶음을 쓰든 내보낼 때마다 이 음이 한 계단씩 올라간다.
// 동전 같은 실제 녹음은 빠르기를 올려도 음이 올라가는 느낌이 나지 않아서, 음정이 있는 소리를 따로 겹친다.
const NOTE = "note";
let noteLoading = false;

function loadNote(ctx: AudioContext) {
  if (noteLoading) return;
  noteLoading = true;
  fetch("/sounds/kenney/serve.m4a")
    .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error("no sound"))))
    .then((data) => ctx.decodeAudioData(data))
    .then((buffer) => buffers.set(NOTE, buffer))
    .catch(() => {
      noteLoading = false;
    });
}

// 도레미파솔라시도를 따라 한 옥타브 반까지 오른다 (반음 수).
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19];
const noteFor = (combo: number) => SCALE[Math.min(Math.max(combo, 1), SCALE.length) - 1];

function playNote(steps: number, volume: number, at = 0) {
  const ctx = audio();
  const buffer = buffers.get(NOTE);
  if (ctx && buffer) playBuffer(ctx, buffer, volume, semitone(1, steps), at);
}

/** 고른 묶음의 소리 파일을 미리 받아 풀어 둔다. 묶음 하나가 90~170KB쯤이다. */
function load() {
  const ctx = audio();
  const pack = useGame.getState().sfxPack;
  if (!ctx) return;
  loadNote(ctx);
  if (loading.has(pack)) return;
  loading.add(pack);
  if (pack === "shop") {
    fetch("/sounds/shop/pack.m4a")
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error("no sound"))))
      .then((data) => ctx.decodeAudioData(data))
      .then((whole) => {
        for (const name of SOUNDS) {
          const [start, length] = SHOP_SPRITE[name];
          buffers.set(`shop/${name}`, cut(ctx, whole, start, length));
        }
      })
      .catch(() => {
        // 못 받으면 소리 없이 간다.
      });
    return;
  }
  for (const name of SOUNDS) {
    fetch(`/sounds/${pack}/${name}.m4a`)
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error("no sound"))))
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => buffers.set(`${pack}/${name}`, buffer))
      .catch(() => {
        // 못 받은 소리는 내지 않는다. 게임은 그대로 된다.
      });
  }
}

/** 소리 하나. at은 지금부터 몇 초 뒤, rate는 빠르기(높이)다. */
function play(name: SoundName, volume = 1, rate = 1, at = 0) {
  const ctx = audio();
  const pack = useGame.getState().sfxPack;
  const buffer = buffers.get(`${pack}/${name}`);
  if (!ctx || !buffer) return;
  playBuffer(ctx, buffer, pack === "retro" ? volume * RETRO_GAIN[name] : volume, rate, at);
}

function playBuffer(ctx: AudioContext, buffer: AudioBuffer, volume: number, rate: number, at: number) {
  if (!sfxBus) return;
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
  // 쌓인 기록이 끊기면 두 음이 내려앉는다.
  const offBreak = onComboBreak(() => {
    if (useGame.getState().sfxVolume <= 0) return;
    playNote(-5, 0.6, 0.08);
    playNote(-10, 0.7, 0.24);
  });
  const offEvents = onGameEvents((events) => {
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
          // 연속으로 내보낼수록 겹친 음이 한 계단씩 올라가고, 5연속마다 화음으로 펼쳐진다.
          if (useGame.getState().sfxPack !== "kenney") play("serve", 0.9);
          playNote(noteFor(event.combo), 0.7);
          if (event.bonus > 0) {
            play("bonus", 1, 1, 0.12);
            playNote(noteFor(event.combo) + 4, 0.6, 0.1);
            playNote(noteFor(event.combo) + 7, 0.7, 0.2);
          }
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
  return () => {
    offBreak();
    offEvents();
  };
}
