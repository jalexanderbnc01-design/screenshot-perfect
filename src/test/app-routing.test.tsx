import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { navigation } from "@/features/social/navigation";
import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches every navigation workspace route instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    for (const item of navigation) {
      const matches = router.matchRoutes(item.path);
      expect(matches.at(-1)?.routeId, `route ${item.path}`).not.toBe(rootRouteId);
      expect(matches.at(-1)?.routeId, `route ${item.path} not found`).toBeDefined();
    }
  });
});
