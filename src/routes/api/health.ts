import { createFileRoute } from "@tanstack/react-router";
import { dbHealthy } from "../../server/db.server";

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const db = await dbHealthy();
        return Response.json(
          {
            ok: db,
            service: "eduars-platform",
            db,
            time: new Date().toISOString(),
          },
          { status: db ? 200 : 503 },
        );
      },
    },
  },
});
