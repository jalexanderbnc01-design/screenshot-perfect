import { createFileRoute } from "@tanstack/react-router";
import { Composer } from "@/features/social/publishing";
import { pageHead } from "@/features/social/navigation";

export const Route = createFileRoute("/publish")({
  validateSearch: (search: Record<string, unknown>): { post?: string | undefined } => ({
    post: typeof search["post"] === "string" && search["post"].length > 0 ? search["post"] : undefined,
  }),
  head: () => pageHead("Publish / Schedule"),
  component: PublishRoute,
});

function PublishRoute() {
  const { post } = Route.useSearch();
  return <Composer postId={post} />;
}
