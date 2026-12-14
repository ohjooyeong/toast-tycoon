import { submitRun } from "@/server/api";
import { respond } from "../../respond";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return respond(request, (store, body, now) => submitRun(store, id, body, now));
}
