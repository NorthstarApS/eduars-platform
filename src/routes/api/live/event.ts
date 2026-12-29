import { createFileRoute } from "@tanstack/react-router";
import { asPayload, eventHttpRoom } from "../../../server/live-http.server";
import { checkRateLimit, clientIpFromRequest, rateLimitResponse } from "../../../server/rate-limit.server";

export const Route = createFileRoute("/api/live/event")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const ip = clientIpFromRequest(request);
        try {
          const body = (await request.json()) as {
            code?: string;
            type?: string;
            body?: Record<string, unknown>;
            studentId?: string;
          };
          const code = String(body.code ?? "").toUpperCase();
          const roomRl = checkRateLimit("live.event.room", `${ip}:${code || "_"}`, { max: 3000, windowMs: 60_000 });
          if (!roomRl.allowed) return rateLimitResponse(roomRl);
          const ipRl = checkRateLimit("live.event", ip, { max: 8000, windowMs: 60_000 });
          if (!ipRl.allowed) return rateLimitResponse(ipRl);
          const result = await eventHttpRoom(code, String(body.type ?? ""), asPayload(body.body), String(body.studentId ?? ""));
          if (!result.ok && result.error === "missing") {
            const missRl = checkRateLimit("live.event.missing", ip, { max: 20, windowMs: 60_000 });
            if (!missRl.allowed) return rateLimitResponse(missRl);
          }
          return Response.json(result, { status: result.ok ? 200 : 400 });
        } catch {
          return Response.json({ ok: false, error: "bad-request" }, { status: 400 });
        }
      },
    },
  },
});
