import { createFileRoute } from "@tanstack/react-router";
import { handleAuthRequest } from "../../../server/auth.server";

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => handleAuthRequest(request),
      POST: async ({ request }: { request: Request }) => handleAuthRequest(request),
    },
  },
});
