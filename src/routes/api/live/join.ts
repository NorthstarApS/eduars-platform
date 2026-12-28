import { createFileRoute } from "@tanstack/react-router";
import { joinHttpRoom } from "../../../server/live-http.server";

export const Route = createFileRoute("/api/live/join")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const body = (await request.json()) as { code?: string; name?: string; studentId?: string };
        const result = await joinHttpRoom(String(body.code ?? "").toUpperCase(), String(body.name ?? ""), body.studentId);
        return Response.json(result, { status: result.ok ? 200 : 400 });
      },
    },
  },
});
