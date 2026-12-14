// 시즌. 월요일 0시(한국 시간)에 바뀐다. 이름은 그 주 월요일의 날짜다 (예: "2026-12-14").

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function seasonOf(now: number): string {
  // 한국 시간으로 옮긴 뒤 UTC 함수로 읽는다.
  const kst = new Date(now + KST_OFFSET_MS);
  const sinceMonday = (kst.getUTCDay() + 6) % 7;
  const monday = new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate()) - sinceMonday * DAY_MS);
  return monday.toISOString().slice(0, 10);
}
