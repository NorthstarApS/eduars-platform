import { createFileRoute } from "@tanstack/react-router";
import { query } from "../../../server/db.server";
import { isTestFlagAllowed } from "../../../server/env.server";

export const Route = createFileRoute("/api/mail/preview")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        if (!isTestFlagAllowed("EDUARS_MAIL_PREVIEW")) {
          return Response.json({ ok: false, error: "preview-disabled" }, { status: 404 });
        }
        const email = new URL(request.url).searchParams.get("email") ?? "";
        if (!email.endsWith("@example.test")) {
          return Response.json({ ok: false, error: "test-address-required" }, { status: 403 });
        }
        const row = await query<{ subject: string; body: string }>(
          "select subject, body from mail_outbox where to_email = $1 order by created_at desc limit 1",
          [email],
        );
        const mail = row.rows[0];
        if (!mail) return Response.json({ ok: false, error: "missing" }, { status: 404 });
        const match = mail.body.match(/https?:\/\/\S+/);
        return Response.json({ ok: true, subject: mail.subject, verifyUrl: match?.[0] ?? null });
      },
    },
  },
});
