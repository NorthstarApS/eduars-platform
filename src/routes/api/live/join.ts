import { createFileRoute } from "@tanstack/react-router";
import { joinHttpRoom } from "../../../server/live-http.server";
import { joinLimit, missingLimit } from "../../../server/live-limits.server";
import { clientIpFromRequest, rateLimitResponse } from "../../../server/rate-limit.server";

export const Route = createFileRoute("/api/live/join")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const ip = clientIpFromRequest(request);
        const body = (await request.json()) as { code?: string; name?: string; studentId?: string };
        const code = String(body.code ?? "").toUpperCase();
        const blocked = joinLimit(ip, code);
        if (blocked) return rateLimitResponse(blocked);

        const result = await joinHttpRoom(code, String(body.name ?? ""), body.studentId);
        if (!result.ok && result.error === "missing") {
          const guessing = missingLimit("join", ip);
          if (guessing) return rateLimitResponse(guessing);
        }
        return Response.json(result, { status: result.ok ? 200 : 400 });
      },
    },
  },
});
