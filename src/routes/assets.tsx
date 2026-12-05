import { createFileRoute } from "@tanstack/react-router";
import { AssetsWorkspace } from "@/features/social/assets";
import { pageHead } from "@/features/social/navigation";

export const Route = createFileRoute("/assets")({
  head: () => pageHead("Assets & Media"),
  component: AssetsWorkspace,
});
