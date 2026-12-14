// Route Handler들이 같이 쓰는 도우미.

import { NOT_READY } from "@/server/api";
import type { ApiResult } from "@/server/api";
import { getStore } from "@/server/store";
import type { Store } from "@/server/store";

/** 요청 본문을 JSON으로 읽는다. 읽을 수 없으면 undefined다. 너무 큰 본문은 읽지 않는다. */
async function readJson(request: Request): Promise<unknown> {
  const length = Number(request.headers.get("content-length") ?? 0);
  // 입력 4,000건이 6만 바이트쯤이다.
  if (length > 200_000) return undefined;
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/** 저장소와 본문을 준비해 처리 함수에 넘기고, 결과를 응답으로 바꾼다. */
export async function respond(request: Request, handle: (store: Store, body: unknown, now: number) => Promise<ApiResult>): Promise<Response> {
  const store = getStore();
  const result = store ? await handle(store, await readJson(request), Date.now()) : NOT_READY;
  return Response.json(result.body, { status: result.status, headers: { "Cache-Control": "no-store" } });
}
