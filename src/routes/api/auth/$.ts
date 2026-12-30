import { createFileRoute } from "@tanstack/react-router";
import { handleAuthRequest } from "../../../server/auth.server";
import { withMailLang } from "../../../server/mail-lang.server";

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => withMailLang(request, () => handleAuthRequest(request)),
      POST: async ({ request }: { request: Request }) => withMailLang(request, () => handleAuthRequest(request)),
    },
  },
});
