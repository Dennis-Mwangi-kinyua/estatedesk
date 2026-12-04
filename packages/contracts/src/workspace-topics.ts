export const workspaceTopics = ["inventory", "leasing", "billing", "work", "messages"] as const;
export type WorkspaceTopic = typeof workspaceTopics[number];

export function parseWorkspaceTopics(value: string | null) {
  const requested = value?.split(",") ?? [];
  return workspaceTopics.filter(topic => requested.includes(topic));
}

export function workspaceTopicsForPath(path: string): readonly WorkspaceTopic[] {
  if (/^\/dashboard\/(?:org|caretaker)\/(?:units|properties)\/?$/.test(path)) return ["inventory", "leasing", "work"];
  if (/^\/dashboard\/(?:org|caretaker|tenant)\/notifications\/?$/.test(path)) return ["messages", "leasing"];
  if (/^\/dashboard\/support(?:\/[^/]+)?\/?$/.test(path)) return ["messages"];
  return [];
}

export function parseWorkspaceSignal(payload: string): { scope: string; topic: WorkspaceTopic | "general" } {
  const [scope, topic] = payload.split("|");
  return { scope, topic: workspaceTopics.find(value => value === topic) ?? "general" };
}
