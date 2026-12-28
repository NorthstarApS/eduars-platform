import { createFileRoute } from "@tanstack/react-router";
import { requireUser } from "../../server/session.server";
import { addMemberByEmail, createSchoolOrg, listOrgsFor, listShared, shareResource } from "../../server/org.server";
import { checkRateLimit, rateLimitResponse } from "../../server/rate-limit.server";

export const Route = createFileRoute("/api/orgs")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        try {
          const { user } = await requireUser();
          const orgId = new URL(request.url).searchParams.get("orgId");
          if (orgId) {
            const shared = await listShared(user.id, orgId);
            return Response.json(shared, { status: shared.ok ? 200 : 403 });
          }
          return Response.json({ ok: true, orgs: await listOrgsFor(user.id) });
        } catch {
          return Response.json({ ok: false, error: "unauthenticated" }, { status: 401 });
        }
      },
      POST: async ({ request }: { request: Request }) => {
        try {
          const { user } = await requireUser();
          const body = (await request.json()) as {
            action?: string;
            name?: string;
            orgId?: string;
            email?: string;
            title?: string;
            kind?: string;
            payload?: unknown;
          };
          if (body.action === "create") {
            const id = await createSchoolOrg(user.id, String(body.name ?? "Skole"));
            return Response.json({ ok: true, id });
          }
          if (body.action === "add-member") {
            const rl = checkRateLimit("orgs.add-member", user.id, { max: 30, windowMs: 60 * 60_000 });
            if (!rl.allowed) return rateLimitResponse(rl);
            const result = await addMemberByEmail(user.id, String(body.orgId ?? ""), String(body.email ?? ""));
            return Response.json(result, { status: result.ok ? 200 : 403 });
          }
          if (body.action === "share") {
            const result = await shareResource(user.id, String(body.orgId ?? ""), String(body.title ?? "Delt ressource"), String(body.kind ?? "lesson"), body.payload);
            return Response.json(result, { status: result.ok ? 200 : 403 });
          }
          return Response.json({ ok: false, error: "bad-action" }, { status: 400 });
        } catch {
          return Response.json({ ok: false, error: "unauthenticated" }, { status: 401 });
        }
      },
    },
  },
});
