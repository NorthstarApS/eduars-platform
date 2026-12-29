import { createFileRoute } from "@tanstack/react-router";
import { skoleAbcWebhookResponse } from "../../../server/skoleabc.server";

export const Route = createFileRoute("/api/skoleabc/webhook")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => skoleAbcWebhookResponse(request),
    },
  },
});
