// 손님 그림. 지어낸 얼굴 몇 가지를 주문 번호로 돌려 쓰고, 기다린 시간에 따라 표정이 바뀐다.

export type Mood = "happy" | "waiting" | "angry" | "delighted";

const INK = "#1f2a44";
const HAIR = ["#1f2a44", "#7a4a2a", "#8d8d94", "#c9772a"] as const;

/** 남은 대기 시간 비율(1에서 0)로 표정을 정한다. */
export function moodFor(ratio: number): Mood {
  return ratio >= 0.55 ? "happy" : ratio >= 0.3 ? "waiting" : "angry";
}

function Hair({ kind }: { kind: number }) {
  const fill = HAIR[kind];
  switch (kind) {
    case 0: // 짧은 머리
      return <path d="M4.5 11C4 5.5 8 3 12 3s8 2.5 7.5 8c-1.5-3-4-4.5-7.5-4.5S6 8 4.5 11Z" fill={fill} stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />;
    case 1: // 단발
      return <path d="M4 16C3 8 6.5 3 12 3s9 5 8 13l-2.2-.500V10c-2-.500-4-1.5-5.8-3.2C10.5 8.5 8.5 9.5 6.2 10v5.5Z" fill={fill} stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />;
    case 2: // 파마머리
      return (
        <g fill={fill} stroke={INK} strokeWidth="1.2">
          <circle cx="6.5" cy="8" r="2.8" />
          <circle cx="17.5" cy="8" r="2.8" />
          <circle cx="9.5" cy="5" r="2.8" />
          <circle cx="14.5" cy="5" r="2.8" />
        </g>
      );
    default: // 모자
      return (
        <g stroke={INK} strokeWidth="1.2" strokeLinejoin="round">
          <path d="M5 10.5C5 6 8 3.5 12 3.5s7 2.5 7 7Z" fill={fill} />
          <path d="M4 10.5h17.5" strokeLinecap="round" />
        </g>
      );
  }
}

function Expression({ mood }: { mood: Mood }) {
  const line = { fill: "none", stroke: INK, strokeWidth: 1.4, strokeLinecap: "round" as const };
  switch (mood) {
    case "happy":
      return (
        <>
          <circle cx="9" cy="13.5" r="1.1" fill={INK} />
          <circle cx="15" cy="13.5" r="1.1" fill={INK} />
          <path d="M9 17c1.8 1.6 4.2 1.6 6 0" {...line} />
        </>
      );
    case "waiting":
      return (
        <>
          <circle cx="10" cy="13.5" r="1.1" fill={INK} />
          <circle cx="16" cy="13.5" r="1.1" fill={INK} />
          <path d="M9.5 17.5h5" {...line} />
        </>
      );
    case "angry":
      return (
        <>
          <path d="M7.5 11.5l3 1.3M16.5 11.5l-3 1.3" {...line} />
          <circle cx="9.3" cy="14.3" r="1" fill={INK} />
          <circle cx="14.7" cy="14.3" r="1" fill={INK} />
          <path d="M9 18.5c1.8-1.6 4.2-1.6 6 0" {...line} />
        </>
      );
    case "delighted":
      return (
        <>
          <path d="M7.8 13.8c.800-1.2 2-1.2 2.8 0M13.4 13.8c.800-1.2 2-1.2 2.8 0" {...line} />
          <path d="M8.5 16.5h7c0 2.2-1.6 3.5-3.5 3.5s-3.5-1.3-3.5-3.5Z" fill="#d9321f" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
        </>
      );
  }
}

const SHIRT = ["#d9321f", "#3b5b9a", "#2f7d3b", "#f2b01e", "#fffdf5"] as const;

/** 철판 너머에 서 있는 손님의 상반신. 머리와 어깨까지 그린다. seed는 주문 번호다. */
export function CustomerBust({ seed, mood, height }: { seed: number; mood: Mood; height: number }) {
  const shirt = SHIRT[(Math.abs(seed) * 3 + 1) % SHIRT.length];
  return (
    <svg viewBox="0 0 48 52" height={height} width={(height * 48) / 52} className="block shrink-0 overflow-visible">
      {/* 어깨와 옷 */}
      <path d="M2 53C2 40 10 33 24 33s22 7 22 20Z" fill={shirt} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M18 34.500c1.5 3 3.500 4.500 6 4.500s4.500-1.500 6-4.500" fill="#ffe1c2" stroke={INK} strokeWidth="1.800" strokeLinejoin="round" />
      <g transform="translate(6 0) scale(1.5)">
        <circle cx="12" cy="13" r="8.2" fill={mood === "angry" ? "#f6b0a2" : "#ffe1c2"} stroke={INK} strokeWidth="1.4" />
        <Hair kind={Math.abs(seed) % HAIR.length} />
        <Expression mood={mood} />
      </g>
    </svg>
  );
}
