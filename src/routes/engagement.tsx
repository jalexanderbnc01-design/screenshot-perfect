import { createFileRoute } from "@tanstack/react-router";
import { EngagementWorkspace } from "@/features/social/inbox-engagement";
import { pageHead } from "@/features/social/navigation";

export const Route = createFileRoute("/engagement")({
  head: () => pageHead("Engagement"),
  component: EngagementWorkspace,
});
