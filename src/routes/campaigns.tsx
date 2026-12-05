import { createFileRoute } from "@tanstack/react-router";
import { CampaignsWorkspace } from "@/features/social/creative";
import { pageHead } from "@/features/social/navigation";

export const Route = createFileRoute("/campaigns")({
  head: () => pageHead("Campaigns"),
  component: CampaignsWorkspace,
});
