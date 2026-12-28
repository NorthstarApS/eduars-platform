import { createFileRoute } from "@tanstack/react-router";
import { requireUser } from "../../../server/session.server";
import { query } from "../../../server/db.server";
import { isTestFlagAllowed } from "../../../server/env.server";
import { entitlementsFor } from "../../../server/entitlements.server";
import { uid } from "../../../lib/classroom/id";

export const Route = createFileRoute("/api/entitlements/test")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        if (!isTestFlagAllowed("EDUARS_ALLOW_TEST_GRANTS")) {
          return Response.json({ ok: false, error: "disabled" }, { status: 404 });
        }
        try {
          const { user, workspaceId } = await requireUser();
          const body = (await request.json()) as { action?: string; source?: string };
          const source = body.source === "campaign" ? "campaign" : "manual";
          if (body.action === "grant") {
            await query(
              "insert into entitlements (id, subject_type, subject_id, source, status) values ($1,'user',$2,$3,'active')",
              [uid("ent"), user.id, source],
            );
          } else if (body.action === "revoke") {
            await query("update entitlements set status = 'revoked' where subject_type = 'user' and subject_id = $1 and source = $2", [
              user.id,
              source,
            ]);
          } else {
            return Response.json({ ok: false, error: "bad-action" }, { status: 400 });
          }
          const classes = await query("select count(*)::int as n from classes where workspace_id = $1", [workspaceId]);
          return Response.json({
            ok: true,
            entitlements: await entitlementsFor(user.id),
            classCount: classes.rows[0]?.n ?? 0,
          });
        } catch {
          return Response.json({ ok: false, error: "unauthenticated" }, { status: 401 });
        }
      },
    },
  },
});
