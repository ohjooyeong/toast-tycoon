import { NOT_READY, getRank } from "@/server/api";
import { getStore } from "@/server/store";

export async function GET(request: Request) {
  const store = getStore();
  const result = store ? await getRank(store, new URL(request.url).searchParams, Date.now()) : NOT_READY;
  return Response.json(result.body, { status: result.status, headers: { "Cache-Control": "no-store" } });
}
