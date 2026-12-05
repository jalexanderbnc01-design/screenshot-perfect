import { createFileRoute } from "@tanstack/react-router";
import { BlogWorkspace } from "@/features/social/creative";
import { pageHead } from "@/features/social/navigation";

export const Route = createFileRoute("/blog")({
  head: () => pageHead("Blog Manager"),
  component: BlogWorkspace,
});
