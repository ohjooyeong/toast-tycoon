// 배경음악으로 고를 수 있는 곡. 파일은 public/sounds/music/<id>.m4a 이고, 출처는 같은 폴더의 License.txt에 적는다.
// 맨 앞의 곡이 처음 설정이다.

export const TRACKS = [
  { id: "catchy-swing", name: "Catchy Swing", by: "Doge" },
  { id: "happy-adventure", name: "Happy Adventure", by: "TinyWorlds" },
  { id: "happy-clappy", name: "Happy Clappy", by: "OwlishMedia" },
  { id: "pixel-sprinter", name: "Pixel Sprinter", by: "Zane Little Music" },
  { id: "funky-house", name: "Funky House", by: "Of Far Different Nature" },
] as const;

export type TrackId = (typeof TRACKS)[number]["id"];

export const DEFAULT_TRACK: TrackId = TRACKS[0].id;

export const isTrack = (value: unknown): value is TrackId => TRACKS.some((track) => track.id === value);

export const trackFile = (id: TrackId) => `/sounds/music/${id}.m4a`;

// 효과음 묶음. 같은 사건에 다른 소리를 낸다. 맨 앞의 묶음이 처음 설정이다. 파일은 public/sounds/<id>/<소리 이름>.m4a 다.
// 가게 묶음만은 라이선스가 낱개 파일 배포를 막아서 한 파일(pack.m4a)로 합쳐 두고 받아서 자른다.
export const SFX_PACKS = [
  { id: "shop", name: "가게" },
  { id: "kenney", name: "경쾌" },
  { id: "retro", name: "레트로" },
] as const;

export type SfxPackId = (typeof SFX_PACKS)[number]["id"];

export const DEFAULT_SFX_PACK: SfxPackId = SFX_PACKS[0].id;

export const isSfxPack = (value: unknown): value is SfxPackId => SFX_PACKS.some((pack) => pack.id === value);
