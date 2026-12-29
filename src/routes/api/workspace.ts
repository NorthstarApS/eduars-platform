import { createFileRoute } from "@tanstack/react-router";
import { requireUser } from "../../server/session.server";
import { loadWorkspace, saveWorkspace } from "../../server/workspace.server";
import type { ClassroomState } from "../../lib/classroom/storage";
import { InvalidWorkspacePayloadError } from "../../lib/classroom/workspace-payload";

export const Route = createFileRoute("/api/workspace")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { user, workspaceId } = await requireUser();
          const loaded = await loadWorkspace(user.id, workspaceId);
          return Response.json({
            workspaceId: loaded.workspaceId,
            revision: loaded.revision,
            classNames: loaded.state.classes.map((c) => c.name),
            studentCounts: loaded.state.classes.map((c) => ({ name: c.name, n: c.students.length })),
            boardTitles: loaded.state.boards.map((b) => b.title),
            lessonTitles: loaded.state.lessons.map((l) => l.title),
            quizTitles: loaded.state.quizzes.filter((q) => !q.template).map((q) => q.title),
            groupRuleCounts: Object.fromEntries(Object.entries(loaded.state.groupRules ?? {}).map(([id, rules]) => [id, rules.length])),
            savedGroupCounts: Object.fromEntries(Object.entries(loaded.state.groupSettings ?? {}).map(([id, settings]) => [id, settings.saved?.length ?? 0])),
            normalPageTitles: (loaded.state.normalPages?.docs ?? []).map((doc) => doc.title),
            normalPageRule: loaded.state.normalPages?.ruleId ?? null,
            widgetTypes: loaded.state.boards.flatMap((b) => b.pages.flatMap((p) => p.widgets.map((w) => w.type))),
            widgetBoxes: loaded.state.boards.flatMap((b) =>
              b.pages.flatMap((p) => p.widgets.map((w) => ({ type: w.type, x: w.x, y: w.y, w: w.w, h: w.h }))),
            ),
            hasSnapshot: loaded.hasSnapshot,
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : "unauthenticated";
          return Response.json({ ok: false, error: message === "unauthenticated" ? "unauthenticated" : "workspace-load-failed" }, { status: message === "unauthenticated" ? 401 : 500 });
        }
      },
      POST: async ({ request }: { request: Request }) => {
        try {
          const { user, workspaceId } = await requireUser();
          const body = (await request.json()) as { revision?: number; state?: ClassroomState };
          if (!body.state) return Response.json({ ok: false, error: "missing-state" }, { status: 400 });
          const saved = await saveWorkspace(user.id, workspaceId, Number(body.revision) || 0, body.state);
          return Response.json(saved, { status: saved.ok ? 200 : 409 });
        } catch (error) {
          if (error instanceof InvalidWorkspacePayloadError) {
            return Response.json(
              { ok: false, error: "invalid-workspace-payload", message: "Ugyldige data blev afvist. Tidligere gemte data er bevaret.", issues: error.issues },
              { status: 400 },
            );
          }
          const message = error instanceof Error ? error.message : "unauthenticated";
          const status =
            message === "unauthenticated"
              ? 401
              : message === "forbidden" || message === "foreign-reference" || message === "class-limit"
                ? 403
                : message === "invalid-references" || message === "invalid-workspace-payload"
                  ? 400
                  : 500;
          return Response.json({ ok: false, error: status === 500 ? "workspace-save-failed" : message }, { status });
        }
      },
    },
  },
});
