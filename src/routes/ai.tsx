import { createFileRoute } from "@tanstack/react-router";
import { AIAssistantWorkspace } from "@/features/social/creative";
import { pageHead } from "@/features/social/navigation";

export const Route = createFileRoute("/ai")({
  head: () => pageHead("AI Assistant"),
  component: AIAssistantWorkspace,
});
