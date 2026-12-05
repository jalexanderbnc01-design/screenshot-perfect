import { createFileRoute } from "@tanstack/react-router";
import { AnalyticsWorkspace } from "@/features/social/analytics";
import { pageHead } from "@/features/social/navigation";

export const Route = createFileRoute("/analytics")({
  head: () => pageHead("Analytics"),
  component: AnalyticsWorkspace,
});
