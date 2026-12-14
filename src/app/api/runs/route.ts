import { startRun } from "@/server/api";
import { respond } from "../respond";

export function POST(request: Request) {
  return respond(request, startRun);
}
