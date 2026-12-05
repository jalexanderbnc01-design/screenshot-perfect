import { createFileRoute } from "@tanstack/react-router";
import { BrandKitWorkspace } from "@/features/social/creative";
import { pageHead } from "@/features/social/navigation";

export const Route = createFileRoute("/brand")({
  head: () => pageHead("Brand Kit"),
  component: BrandKitWorkspace,
});
