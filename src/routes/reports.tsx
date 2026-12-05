import { createFileRoute } from "@tanstack/react-router";
import { ReportsWorkspace } from "@/features/social/analytics";
import { pageHead } from "@/features/social/navigation";

export const Route = createFileRoute("/reports")({
  head: () => pageHead("Reports"),
  component: ReportsWorkspace,
});
