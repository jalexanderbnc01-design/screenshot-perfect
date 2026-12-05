import { createFileRoute } from "@tanstack/react-router";
import { TemplatesWorkspace } from "@/features/social/creative";
import { pageHead } from "@/features/social/navigation";

export const Route = createFileRoute("/templates")({
  head: () => pageHead("Templates"),
  component: TemplatesWorkspace,
});
