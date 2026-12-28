import { createFileRoute } from "@tanstack/react-router";
import { query } from "../../../server/db.server";
import { isTestFlagAllowed } from "../../../server/env.server";
import { readLocalSinkMail } from "../../../server/mail.server";

export const Route = createFileRoute("/api/mail/preview")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        if (!isTestFlagAllowed("EDUARS_MAIL_PREVIEW")) {
          return Response.json({ ok: false, error: "preview-disabled" }, { status: 404 });
        }
        const email = new URL(request.url).searchParams.get("email")?.trim().toLowerCase() ?? "";
        if (!email.endsWith("@example.test")) {
          return Response.json({ ok: false, error: "test-address-required" }, { status: 403 });
        }
        // The database only holds a redacted body. The link lives in the private local sink file.
        const row = await query<{ id: string; subject: string }>(
          "select id, subject from mail_outbox where to_email = $1 and status = 'local_sink' order by created_at desc limit 1",
          [email],
        );
        const mail = row.rows[0];
        const text = mail ? readLocalSinkMail(mail.id) : null;
        if (!mail || !text) return Response.json({ ok: false, error: "missing" }, { status: 404 });
        const match = text.match(/https?:\/\/\S+/);
        return Response.json({ ok: true, subject: mail.subject, verifyUrl: match?.[0] ?? null });
      },
    },
  },
});
