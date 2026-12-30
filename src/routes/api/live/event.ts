import { createFileRoute } from "@tanstack/react-router";
import { asPayload, eventHttpRoom } from "../../../server/live-http.server";
import { eventLimit, missingLimit } from "../../../server/live-limits.server";
import { clientIpFromRequest, rateLimitResponse } from "../../../server/rate-limit.server";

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
          const blocked = eventLimit(ip, code);
          if (blocked) return rateLimitResponse(blocked);
          const result = await eventHttpRoom(code, String(body.type ?? ""), asPayload(body.body), String(body.studentId ?? ""));
          if (!result.ok && result.error === "missing") {
            const guessing = missingLimit("event", ip);
            if (guessing) return rateLimitResponse(guessing);
          }
          return Response.json(result, { status: result.ok ? 200 : 400 });
        } catch {
          return Response.json({ ok: false, error: "bad-request" }, { status: 400 });
        }
      },
    },
  },
});
