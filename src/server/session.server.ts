import { getRequestHeaders } from "@tanstack/react-start/server";
import { auth } from "./auth.server";
import { ensurePersonalWorkspace } from "./authz.server";

export async function currentSession() {
  const headers = getRequestHeaders();
  return auth.api.getSession({ headers });
}

export async function requireUser() {
  const session = await currentSession();
  if (!session?.user) throw new Error("unauthenticated");
  const workspaceId = await ensurePersonalWorkspace(session.user.id, session.user.name || "Lærer");
  return { session, user: session.user, workspaceId };
}
