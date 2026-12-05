import { createFileRoute } from "@tanstack/react-router";
import { AutomationWorkspace } from "@/features/social/operations";
import { pageHead } from "@/features/social/navigation";

export const Route = createFileRoute("/automation")({
  head: () => pageHead("Automation"),
  component: AutomationWorkspace,
});
