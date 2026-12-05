import { createFileRoute } from "@tanstack/react-router";
import { InboxWorkspace } from "@/features/social/inbox-engagement";
import { pageHead } from "@/features/social/navigation";

export const Route = createFileRoute("/inbox")({
  head: () => pageHead("Inbox & Comments"),
  component: InboxWorkspace,
});
