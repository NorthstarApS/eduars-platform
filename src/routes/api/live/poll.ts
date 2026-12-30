import { createFileRoute } from "@tanstack/react-router";
import { pollHttpRoom } from "../../../server/live-http.server";
import { missingLimit } from "../../../server/live-limits.server";
import { checkRateLimit, clientIpFromRequest, rateLimitResponse } from "../../../server/rate-limit.server";

export const Route = createFileRoute("/api/live/poll")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const ip = clientIpFromRequest(request);
        const url = new URL(request.url);
        const code = String(url.searchParams.get("code") ?? "").toUpperCase();
        const studentId = String(url.searchParams.get("studentId") ?? "");
        // Key by IP + room code so a classroom of 40+ students behind one school IP can poll smoothly
        const rl = checkRateLimit("live.poll", `${ip}:${code || "_"}`, { max: 3000, windowMs: 60_000 });
        if (!rl.allowed) return rateLimitResponse(rl);
        const result = await pollHttpRoom(code, studentId || undefined, request.headers.get("x-eduars-teacher-token") ?? undefined);
        if (!result.ok && result.error === "missing") {
          const guessing = missingLimit("poll", ip);
          if (guessing) return rateLimitResponse(guessing);
        }
        return Response.json(result, { status: result.ok ? 200 : 404 });
      },
    },
  },
});
