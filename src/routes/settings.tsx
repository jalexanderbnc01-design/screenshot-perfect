import { createFileRoute } from "@tanstack/react-router";
import { SettingsWorkspace } from "@/features/social/operations";
import { pageHead } from "@/features/social/navigation";

export const Route = createFileRoute("/settings")({
  head: () => pageHead("Settings"),
  component: SettingsWorkspace,
});
