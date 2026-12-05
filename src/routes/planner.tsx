import { createFileRoute } from "@tanstack/react-router";
import { Planner } from "@/features/social/publishing";
import { pageHead } from "@/features/social/navigation";

export const Route = createFileRoute("/planner")({
  head: () => pageHead("Content Planner"),
  component: Planner,
});
