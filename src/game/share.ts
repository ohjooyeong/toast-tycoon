// 결과 공유. 결과 카드 그림을 만들어 휴대폰의 공유 창으로 보낸다.
// 그림 공유가 안 되는 브라우저에서는 글과 주소만 보내고, 공유 창이 없으면 클립보드에 복사한다.

import { SHARE_REF } from "./analytics";

export type ShareInfo = {
  score: number;
  served: number;
  missed: number;
  maxCombo: number;
  perfects: number;
  /** 별 0~3개 */
  stars: number;
  /** 난이도 이름 (쉬움, 보통, 어려움) */
  difficulty: string;
  nickname: string | null;
  district: string | null;
  /** "전국 3위 · 서울 마포구 1위" 같은 순위 글. 없으면 빈 문자열 */
  rank: string;
};

export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

const TITLE = "일당백 토스트";
export function shareText(info: ShareInfo): string {
  const who = info.nickname ? `${info.nickname} 사장님, ` : "";
  const rank = info.rank ? ` (${info.rank})` : "";
  return `${TITLE} · ${who}${info.difficulty} ${info.score.toLocaleString("ko-KR")}점${rank}. 60초 동안 주문 ${info.served}건, 최대 ${info.maxCombo}연속. 이 점수 넘을 수 있어요?`;
}

/** 화면에 쓰는 간판 글꼴과 메뉴판 글꼴의 이름. 그림에 쓰기 전에 필요한 글자를 받아 둔다. */
async function fonts(sample: string): Promise<{ sign: string; menu: string }> {
  const style = getComputedStyle(document.documentElement);
  const fallback = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui, sans-serif';
  const sign = `${style.getPropertyValue("--font-sign-src") || "sans-serif"}, ${fallback}`;
  const menu = `${style.getPropertyValue("--font-menu-src") || "sans-serif"}, ${fallback}`;
  await Promise.all([document.fonts.load(`40px ${sign}`, sample), document.fonts.load(`40px ${menu}`, sample)]).catch(() => undefined);
  return { sign, menu };
}

const INK = "#1f2a44";
const KETCHUP = "#d9321f";
const MUSTARD = "#f2b01e";
const SLIP = "#fffdf5";

/** 결과 카드 그림 (정사각형 PNG). 결과 화면과 같은 영수증 모양이다. 그릴 수 없으면 null이다. */
export async function drawCard(info: ShareInfo, host: string): Promise<Blob | null> {
  const size = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d");
  if (!c) return null;

  const score = `${info.score.toLocaleString("ko-KR")}`;
  const shop = `${TITLE}${info.district ? ` ${info.district} 지점` : ""} (${info.difficulty})`;
  const owner = info.nickname ? `${info.nickname} 사장님` : "";
  const items: [string, string][] = [
    ["내보낸 주문", `${info.served}건`],
    ["놓친 주문", `${info.missed}건`],
    ["최대 연속", `${info.maxCombo}건`],
    ["완벽 뒤집기", `${info.perfects}번`],
  ];
  const font = await fonts([TITLE, score, shop, owner, info.rank, host, "영업 종료 합계 점 이 점수 넘을 수 있어요", ...items.flat()].join(""));

  // 누런 종이 바탕과 망점
  c.fillStyle = "#f7e9c9";
  c.fillRect(0, 0, size, size);
  c.fillStyle = "rgba(31,42,68,0.09)";
  for (let y = 12; y < size; y += 24) for (let x = 12; x < size; x += 24) c.fillRect(x, y, 4, 4);

  // 차양
  for (let x = 0; x < size; x += 90) {
    c.fillStyle = (x / 90) % 2 === 0 ? KETCHUP : SLIP;
    c.fillRect(x, 0, 90, 70);
    c.beginPath();
    c.arc(x + 45, 70, 45, 0, Math.PI);
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 7;
    c.stroke();
  }

  // 영수증 종이: 아래가 톱니 모양
  const left = 150;
  const right = size - 150;
  const top = 170;
  const bottom = 1000;
  const paper = () => {
    c.beginPath();
    c.moveTo(left, top);
    c.lineTo(right, top);
    c.lineTo(right, bottom);
    const teeth = 26;
    const w = (right - left) / teeth;
    for (let i = 0; i < teeth; i++) {
      c.lineTo(right - w * (i + 0.5), bottom + 22);
      c.lineTo(right - w * (i + 1), bottom);
    }
    c.closePath();
  };
  c.save();
  c.translate(0, 14);
  paper();
  c.fillStyle = INK;
  c.fill();
  c.restore();
  paper();
  c.fillStyle = SLIP;
  c.fill();

  c.textBaseline = "alphabetic";
  const text = (value: string, x: number, y: number, px: number, color: string, family: string, align: CanvasTextAlign = "center", max = right - left - 90) => {
    c.font = `${px}px ${family}`;
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(value, x, y, max);
  };
  const mid = size / 2;
  const rule = (y: number) => {
    c.setLineDash([16, 12]);
    c.strokeStyle = "rgba(31,42,68,0.45)";
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(left + 45, y);
    c.lineTo(right - 45, y);
    c.stroke();
    c.setLineDash([]);
  };

  text("영업 종료", mid, 262, 78, INK, font.sign);
  text(shop, mid, 314, 36, "rgba(31,42,68,0.7)", font.menu);
  // 별
  c.font = `76px ${font.menu}`;
  c.textAlign = "center";
  for (let n = 0; n < 3; n++) {
    const x = mid + (n - 1) * 96;
    c.fillStyle = n < info.stars ? MUSTARD : "rgba(31,42,68,0.15)";
    c.fillText("★", x, 400);
    if (n < info.stars) {
      c.strokeStyle = INK;
      c.lineWidth = 4;
      c.strokeText("★", x, 400);
    }
  }
  rule(432);
  items.forEach(([label, value], index) => {
    const y = 494 + index * 58;
    text(label, left + 45, y, 44, INK, font.menu, "left");
    text(value, right - 45, y, 44, INK, font.menu, "right");
  });
  rule(700);
  text("합계", left + 45, 800, 52, INK, font.menu, "left");
  text("점", right - 45, 800, 58, INK, font.sign, "right");
  text(score, right - 115, 806, 150, KETCHUP, font.sign, "right", right - left - 330);

  // 순위 도장. 순위가 없으면 사장님 이름만 적는다.
  if (info.rank) {
    c.save();
    c.translate(mid, 892);
    c.rotate((-5 * Math.PI) / 180);
    c.font = `46px ${font.sign}`;
    const width = Math.min(c.measureText(info.rank).width + 70, right - left - 110);
    c.strokeStyle = KETCHUP;
    c.lineWidth = 7;
    c.beginPath();
    c.roundRect(-width / 2, -42, width, 76, 16);
    c.stroke();
    text(info.rank, 0, 13, 46, KETCHUP, font.sign, "center", width - 40);
    c.restore();
    if (owner) text(owner, left + 45, 982, 34, "rgba(31,42,68,0.7)", font.menu, "left");
  } else if (owner) {
    text(owner, mid, 912, 48, INK, font.menu);
  }
  text(host, owner && info.rank ? right - 45 : mid, 982, 34, "rgba(31,42,68,0.7)", font.menu, owner && info.rank ? "right" : "center");

  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

export async function shareResult(info: ShareInfo): Promise<ShareOutcome> {
  // 공유로 들어온 방문을 셀 수 있게 표시를 붙인다.
  const url = `${location.origin}/?ref=${SHARE_REF}`;
  const text = shareText(info);
  try {
    if (navigator.share) {
      const card = await drawCard(info, location.host).catch(() => null);
      const files = card ? [new File([card], "toast-result.png", { type: "image/png" })] : [];
      if (files.length > 0 && navigator.canShare?.({ files })) await navigator.share({ files, text, url });
      else await navigator.share({ title: TITLE, text, url });
      return "shared";
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    return "copied";
  } catch (error) {
    // 공유 창을 그냥 닫은 것은 실패가 아니다.
    return error instanceof DOMException && error.name === "AbortError" ? "cancelled" : "failed";
  }
}
