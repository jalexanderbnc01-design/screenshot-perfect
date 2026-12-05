import { createFileRoute } from "@tanstack/react-router";
import { AccountsWorkspace } from "@/features/social/accounts";
import { pageHead } from "@/features/social/navigation";

export const Route = createFileRoute("/accounts")({
  head: () => pageHead("Accounts"),
  component: AccountsWorkspace,
});
