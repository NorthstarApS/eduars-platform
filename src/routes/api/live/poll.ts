import { createFileRoute } from "@tanstack/react-router";
import { pollHttpRoom } from "../../../server/live-http.server";

export const Route = createFileRoute("/api/live/poll")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const url = new URL(request.url);
        const result = await pollHttpRoom(String(url.searchParams.get("code") ?? "").toUpperCase());
        return Response.json(result, { status: result.ok ? 200 : 404 });
      },
    },
  },
});
