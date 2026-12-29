import { createFileRoute } from "@tanstack/react-router";
import { leaveHttpRoom } from "../../../server/live-http.server";
import { checkRateLimit, clientIpFromRequest, rateLimitResponse } from "../../../server/rate-limit.server";

export const Route = createFileRoute("/api/live/leave")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const ip = clientIpFromRequest(request);
        try {
          const body = (await request.json()) as { code?: string; studentId?: string };
          const code = String(body.code ?? "").toUpperCase();
          const roomRl = checkRateLimit("live.leave.room", `${ip}:${code || "_"}`, { max: 300, windowMs: 60_000 });
          if (!roomRl.allowed) return rateLimitResponse(roomRl);
          const result = await leaveHttpRoom(code, String(body.studentId ?? ""));
          return Response.json(result, { status: result.ok ? 200 : 400 });
        } catch {
          return Response.json({ ok: false, error: "bad-request" }, { status: 400 });
        }
      },
    },
  },
});
