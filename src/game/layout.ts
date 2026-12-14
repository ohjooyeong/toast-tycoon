// 철판 위 칸의 자리. 칸 번호는 뒷줄 왼쪽이 0, 앞줄 오른쪽이 7이다.

import { GRID } from "@/core/rules";

export const CELL_SIZE = 1;
export const CELL_GAP = 0.08;
const PITCH = CELL_SIZE + CELL_GAP;

export const GRILL_WIDTH = GRID.cols * PITCH + 0.2;
export const GRILL_DEPTH = GRID.rows * PITCH + 0.2;

/** 조리대 윗면의 높이와 뒤 모서리. 그 너머에 손님이 선다. */
export const COUNTER_TOP = -0.12;
export const COUNTER_BACK = -GRILL_DEPTH / 2 - 0.4;

export function cellPosition(cell: number): [x: number, z: number] {
  const col = cell % GRID.cols;
  const row = Math.floor(cell / GRID.cols);
  return [(col - (GRID.cols - 1) / 2) * PITCH, (row - (GRID.rows - 1) / 2) * PITCH];
}
