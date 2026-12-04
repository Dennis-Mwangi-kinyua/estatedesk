import type { WorkspaceTopic } from "@estatedesk/contracts/workspace-topics";

export type LiveScope = { userId: string; activeOrgId: string | null; platformRole: string; provider?: boolean };

/** Signals contain only a scope identifier, never record data. */
export function liveScopeKeys(session: LiveScope) {
  const keys = [`user:${session.userId}`];
  if (session.activeOrgId) keys.push(`org:${session.activeOrgId}`);
  if (session.provider === true) keys.push("marketplace");
  if (["PLATFORM_ADMIN", "SUPER_ADMIN"].includes(session.platformRole)) keys.push("platform");
  return keys;
}

export function matchesLiveScope(payload: string, session: LiveScope) {
  return liveScopeKeys(session).includes(payload);
}

export function liveRevisionKeys(keys: readonly string[], topics: readonly WorkspaceTopic[]) {
  return topics.length ? keys.flatMap(key => [...topics, "general"].map(topic => `${key}|${topic}`)) : keys;
}
