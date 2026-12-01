const marketplaceTopics = {
  "short-stay": {
    title: "Ask about a short stay",
    prompt: "Tell us where you’d like to stay, your dates and how many guests are travelling.",
  },
  "property-service": {
    title: "Ask for help finding a provider",
    prompt: "Tell us what work you need, the service area and your preferred timing.",
  },
} as const;

export function marketplaceContactTopic(key: unknown) {
  if (key === "short-stay" || key === "property-service") {
    return { key, ...marketplaceTopics[key] };
  }
  return null;
}
