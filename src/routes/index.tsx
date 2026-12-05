import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/features/social/dashboard";
import { pageHead } from "@/features/social/navigation";

export const Route = createFileRoute("/")({
  head: () => pageHead("Dashboard"),
  component: Dashboard,
});
