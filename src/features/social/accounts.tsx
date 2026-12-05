import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Plus,
  Download,
  RefreshCw,
  Info,
  Pause,
  Play,
  Link2,
  ShieldAlert,
  Settings,
  X,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useWorkspace, accountLabel } from "./store";
import { platforms, uid, rows, object, text, csv, download, type Row } from "./model";
import { executeIntegration } from "./integrations";
import { PageHeading, Panel, SocialIcon } from "./ui";

const authMethods: Record<string, string> = {
  Bluesky: "App password / OAuth",
  Mastodon: "Instance access token",
  YouTube: "Google OAuth 2.0",
  Instagram: "Meta OAuth",
  Facebook: "Meta OAuth",
  TikTok: "OAuth 2.0",
  LinkedIn: "OAuth 2.0",
  Reddit: "OAuth 2.0",
  X: "OAuth 2.0 PKCE",
};

function profileUrlFor(platform: string, handle: string): string {
  const h = handle.trim().replace(/^@/, "");
  if (!h || /\s/.test(h)) return "";
  const bases: Record<string, string> = {
    X: "https://x.com/",
    Instagram: "https://www.instagram.com/",
    TikTok: "https://www.tiktok.com/@",
    YouTube: "https://www.youtube.com/@",
    Facebook: "https://www.facebook.com/",
    Bluesky: "https://bsky.app/profile/",
    Reddit: "https://www.reddit.com/user/",
    LinkedIn: "https://www.linkedin.com/in/",
  };
  return bases[platform] ? bases[platform] + encodeURIComponent(h) : "";
}

function accountStatus(a: Row): string {
  if (a["archivedAt"]) return "Disconnected";
  if (a["postingEnabled"] === false) return "Paused";
  if (a["approvalPending"] && a["health"] !== "ok") return "Approval pending";
  const exp = text(a["tokenExpiresAt"]);
  if (a["health"] === "reauth" || (exp && Date.parse(exp) <= Date.now())) {
    return "Needs reauth";
  }
  if (a["health"] === "ok" && exp && Date.parse(exp) <= Date.now() + 7 * 86400000) {
    return "Expiring";
  }
  const checked = text(a["lastCheckedAt"]);
  if (a["health"] === "ok" && checked && Date.now() - Date.parse(checked) < 86400000) {
    return "Connected";
  }
  if (a["health"] === "ok") return "Check overdue";
  return "Not connected";
}

function statusClass(status: string): string {
  if (status === "Connected") return "badge-status published";
  if (status === "Expiring" || status === "Check overdue") return "badge-status";
  if (status === "Approval pending") return "badge-status drafts";
  return "badge-status";
}

export function AccountsWorkspace() {
  const { state, update } = useWorkspace();
  const navigate = useNavigate();

  const [tab, setTab] = useState<"Accounts" | "Health & connection" | "Activity log">("Accounts");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sort, setSort] = useState("Platform");
  const [showArchived, setShowArchived] = useState(false);
  const [undoId, setUndoId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Row | null>(null);

  const accounts = rows(state.accounts["accounts"]);
  const active = accounts.filter((a) => !a["archivedAt"]);
  const logs = rows(state.accounts["logs"]);
  const settings = object(state.accounts["settings"]);
  const bridge = text(settings["bridge"]);
  const interval = Number(settings["interval"] || 30);
  const actor = text(settings["actor"]) || "Workspace owner";

  const statusBuckets = [
    "Connected",
    "Expiring",
    "Needs reauth",
    "Paused",
    "Not connected",
    "Approval pending",
    "Check overdue",
  ];

  const unassignedCount = state.posts.filter(
    (p) => p.status === "Scheduled" && (!p.accountId || !active.some((a) => a.id === p.accountId)),
  ).length;

  const filtered = accounts
    .filter(
      (a) =>
        (showArchived || !a["archivedAt"]) &&
        (platformFilter === "All" || text(a["platform"]) === platformFilter) &&
        (statusFilter === "All" || accountStatus(a) === statusFilter) &&
        [a["handle"], a["displayName"], a["owner"], a["purpose"]]
          .map(text)
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) => {
      if (sort === "Expiry") {
        return (
          (Date.parse(text(a["tokenExpiresAt"])) || Infinity) -
          (Date.parse(text(b["tokenExpiresAt"])) || Infinity)
        );
      }
      if (sort === "Status") return accountStatus(a).localeCompare(accountStatus(b));
      if (sort === "Name") return accountLabel(a).localeCompare(accountLabel(b));
      return text(a["platform"]).localeCompare(text(b["platform"]));
    });

  const appendLog = (account: Row | null, action: string, detail = "") => {
    const entry: Row = {
      id: uid(),
      time: new Date().toISOString(),
      actor,
      account: account
        ? `${text(account["platform"])} · @${text(account["handle"])}`
        : "All accounts",
      action,
      detail,
    };
    update((s) => ({
      ...s,
      accounts: {
        ...s.accounts,
        logs: [entry, ...rows(s.accounts["logs"])].slice(0, 500),
      },
    }));
  };

  const openAccount = (a: Row) => {
    setSelectedId(a.id);
    setDraft({ ...a });
  };

  const openNew = () => {
    setSelectedId("new");
    setTab("Accounts");
    setDraft({
      id: "new",
      platform: "Bluesky",
      displayName: "",
      handle: "",
      profileUrl: "",
      purpose: "",
      owner: "",
      authMethod: authMethods["Bluesky"] ?? "",
      scopes: [],
      credentialRef: "",
      tokenExpiresAt: null,
      lastCheckedAt: null,
      lastPostAt: null,
      health: "unverified",
      rateRemaining: null,
      postingEnabled: true,
      approvalPending: false,
      notes: "",
      archivedAt: null,
    });
  };

  const saveDraft = () => {
    if (!draft) return;
    const platform = text(draft["platform"]);
    const handle = text(draft["handle"]).trim().replace(/^@/, "").toLowerCase();
    const ref = text(draft["credentialRef"]).trim();
    const url = text(draft["profileUrl"]).trim();

    if (!handle || /\s|[<>]/.test(handle)) {
      toast.error("Enter a valid handle without spaces.");
      return;
    }
    if (
      accounts.some(
        (a) =>
          a.id !== draft.id &&
          text(a["platform"]) === platform &&
          text(a["handle"]) === handle,
      )
    ) {
      toast.error("This account already exists (including disconnected records).");
      return;
    }
    if (ref && !/^[a-zA-Z0-9_./:-]{1,100}$/.test(ref)) {
      toast.error("Use a short vault reference identifier, not a token.");
      return;
    }
    if (url) {
      try {
        const parsed = new URL(url);
        if (!["https:", "http:"].includes(parsed.protocol)) throw new Error();
      } catch {
        toast.error("Enter a valid HTTP(S) profile URL.");
        return;
      }
    }

    const isNew = draft.id === "new";
    const id = isNew ? uid() : draft.id;
    const old = accounts.find((a) => a.id === id);
    const credChanged =
      !old ||
      text(old["handle"]) !== handle ||
      text(old["credentialRef"]) !== ref ||
      text(old["authMethod"]) !== text(draft["authMethod"]).trim();

    const saved: Row = {
      ...draft,
      id,
      handle,
      displayName: text(draft["displayName"]).trim() || handle,
      profileUrl: url || profileUrlFor(platform, handle),
      health: credChanged ? "unverified" : draft["health"],
      tokenExpiresAt: credChanged ? null : draft["tokenExpiresAt"],
      lastCheckedAt: credChanged ? null : draft["lastCheckedAt"],
      rateRemaining: credChanged ? null : draft["rateRemaining"],
      lastPostAt: credChanged ? null : draft["lastPostAt"],
    };

    update((s) => ({
      ...s,
      accounts: {
        ...s.accounts,
        accounts: isNew
          ? [...accounts, saved]
          : accounts.map((a) => (a.id === id ? saved : a)),
        logs: [
          {
            id: uid(),
            time: new Date().toISOString(),
            actor,
            account: `${platform} · @${handle}`,
            action: isNew ? "Account added" : "Account updated",
            detail: "Identity and settings saved locally",
          },
          ...rows(s.accounts["logs"]),
        ].slice(0, 500),
      },
    }));
    setSelectedId(id);
    setDraft(saved);
    toast.success("Account saved locally.");
  };

  const runHealthCheck = async (target?: Row) => {
    const targets = target ? [target] : active;
    if (targets.length === 0) {
      toast.info("No active accounts to check.");
      return;
    }
    if (!bridge) {
      for (const a of targets) {
        const result = await executeIntegration(text(a["platform"]), "Health check");
        appendLog(
          a,
          "Local configuration check",
          text(a["credentialRef"])
            ? `Vault reference set; ${result.message}`
            : `No vault reference; ${result.message}`,
        );
      }
      toast.warning("Configuration checked locally. No authenticated backend bridge configured.");
      return;
    }

    for (const a of targets) {
      const result = await executeIntegration(text(a["platform"]), "Authenticated health check");
      appendLog(a, "Health check unavailable", result.message);
    }
    toast.error("Authenticated health checks require a live server endpoint.");
  };

  const requestConnect = async (a: Row) => {
    const result = await executeIntegration(text(a["platform"]), "OAuth authorization");
    appendLog(a, "Connection requested", result.message);
    toast.error(result.message);
  };

  const togglePause = (a: Row) => {
    const nextEnabled = a["postingEnabled"] === false;
    update((s) => ({
      ...s,
      accounts: {
        ...s.accounts,
        accounts: accounts.map((x) =>
          x.id === a.id ? { ...x, postingEnabled: nextEnabled } : x,
        ),
      },
    }));
    if (draft?.id === a.id) setDraft({ ...draft, postingEnabled: nextEnabled });
    appendLog(a, nextEnabled ? "Posting resumed" : "Posting paused", "Local policy toggle");
  };

  const archiveAccount = (a: Row) => {
    const nextRow: Row = {
      ...a,
      archivedAt: new Date().toISOString(),
      health: "unverified",
      lastCheckedAt: null,
      tokenExpiresAt: null,
      rateRemaining: null,
    };
    update((s) => ({
      ...s,
      accounts: {
        ...s.accounts,
        accounts: accounts.map((x) => (x.id === a.id ? nextRow : x)),
      },
    }));
    setUndoId(a.id);
    setSelectedId(null);
    setDraft(null);
    appendLog(a, "Disconnected locally", "Identity retained; provider token not revoked");
    toast.success("Account disconnected locally.");
  };

  const restoreAccount = (id: string) => {
    const target = accounts.find((a) => a.id === id);
    if (!target) return;
    const restored: Row = { ...target, archivedAt: null, health: "unverified" };
    update((s) => ({
      ...s,
      accounts: {
        ...s.accounts,
        accounts: accounts.map((x) => (x.id === id ? restored : x)),
      },
    }));
    setUndoId(null);
    openAccount(restored);
    appendLog(restored, "Account restored", "Requires a new health check");
  };

  const toggleAssignPost = (account: Row, postId: string) => {
    update((s) => ({
      ...s,
      posts: s.posts.map((p) =>
        p.id === postId
          ? { ...p, accountId: p.accountId === account.id ? null : account.id }
          : p,
      ),
    }));
    appendLog(account, "Queue assignment updated", `Post ${postId}`);
  };

  const exportCsv = () => {
    download(
      "xelime-accounts.csv",
      csv([
        [
          "ID",
          "Platform",
          "Display name",
          "Handle",
          "Profile URL",
          "Purpose",
          "Owner",
          "Status",
          "Token expiry",
          "Last checked",
          "Queued",
          "Posting enabled",
        ],
        ...accounts.map((a) => [
          a.id,
          a["platform"],
          a["displayName"],
          a["handle"],
          a["profileUrl"],
          a["purpose"],
          a["owner"],
          accountStatus(a),
          a["tokenExpiresAt"],
          a["lastCheckedAt"],
          state.posts.filter((p) => p.accountId === a.id && p.status === "Scheduled").length,
          a["postingEnabled"] !== false,
        ]),
      ]),
      "text/csv",
    );
  };

  const queuedFor = (id: string) =>
    state.posts.filter((p) => p.accountId === id && p.status === "Scheduled");

  return (
    <>
      <PageHeading
        title="Accounts"
        subtitle="Account Control Center: identities, token readiness, rate limits, and publishing destinations."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => void runHealthCheck()}>
              <RefreshCw />
              Check all
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download />
              Export CSV
            </Button>
            <Button size="sm" onClick={openNew}>
              <Plus />
              Add account
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mb-4">
        {statusBuckets.map((bucket) => {
          const count = active.filter((a) => accountStatus(a) === bucket).length;
          const isSelected = statusFilter === bucket;
          return (
            <button
              key={bucket}
              className={`kpi text-left transition-colors ${isSelected ? "border-primary" : ""}`}
              onClick={() => {
                setStatusFilter(isSelected ? "All" : bucket);
                setTab("Accounts");
              }}
            >
              <div className="kpi-top">
                <span>{bucket}</span>
              </div>
              <div className="kpi-value text-[22px]">{count}</div>
            </button>
          );
        })}
      </div>

      <div className="notice">
        <Info size={14} />
        <span>
          <strong>{bridge ? "Backend bridge configured" : "Local workspace · 0 live connections"}</strong>
          {" — "}
          Configuration checks do not verify provider tokens.
          {unassignedCount > 0 ? ` · ${unassignedCount} scheduled posts need an account assignment.` : ""}
        </span>
      </div>

      {undoId && (
        <div className="notice justify-between">
          <span>Account disconnected locally.</span>
          <Button variant="outline" size="sm" onClick={() => restoreAccount(undoId)}>
            <RotateCcw size={12} />
            Undo
          </Button>
        </div>
      )}

      <div className="tabs-line mb-4">
        {(["Accounts", "Health & connection", "Activity log"] as const).map((t) => (
          <Button
            key={t}
            variant="ghost"
            className={`tab ${tab === t ? "selected" : ""}`}
            onClick={() => setTab(t)}
          >
            {t}
            {t === "Activity log" && <span className="count">{logs.length}</span>}
          </Button>
        ))}
      </div>

      {tab === "Accounts" && (
        <div className="space-y-5">
          <Panel title="Registered social accounts">
            <div className="panel-body space-y-4">
              <div className="flex flex-wrap gap-2 items-center">
                <input
                  className="input-field flex-1 min-w-[180px]"
                  placeholder="Search handle, owner, purpose…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <select
                  className="input-field w-auto"
                  aria-label="Filter by platform"
                  value={platformFilter}
                  onChange={(e) => setPlatformFilter(e.target.value)}
                >
                  {["All", ...platforms].map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
                <select
                  className="input-field w-auto"
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => {
                    const v = e.target.value;
                    setStatusFilter(v);
                    if (v === "Disconnected") setShowArchived(true);
                  }}
                >
                  {["All", ...statusBuckets, "Disconnected"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <select
                  className="input-field w-auto"
                  aria-label="Sort accounts"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  {["Platform", "Status", "Expiry", "Name"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={showArchived}
                    onChange={(e) => setShowArchived(e.target.checked)}
                  />
                  Show disconnected
                </label>
              </div>

              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th>Status</th>
                      <th>Owner / purpose</th>
                      <th>Token expiry / check</th>
                      <th>Queued</th>
                      <th>Rate left</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center text-muted-foreground">
                          No matching accounts.
                        </td>
                      </tr>
                    ) : (
                      filtered.map((a) => {
                        const status = accountStatus(a);
                        const q = queuedFor(a.id);
                        return (
                          <tr
                            key={a.id}
                            className={selectedId === a.id ? "bg-secondary/60" : ""}
                          >
                            <td>
                              <button
                                className="flex items-center gap-2 text-left"
                                onClick={() => openAccount(a)}
                              >
                                <SocialIcon platform={text(a["platform"])} />
                                <span>
                                  <strong className="block">{accountLabel(a)}</strong>
                                  <small className="text-muted-foreground">
                                    @{text(a["handle"])} · {text(a["platform"])}
                                  </small>
                                </span>
                              </button>
                            </td>
                            <td>
                              <span className={statusClass(status)}>{status}</span>
                            </td>
                            <td>
                              <div>{text(a["owner"]) || "—"}</div>
                              <small className="text-muted-foreground">
                                {text(a["purpose"]) || "No purpose set"}
                              </small>
                            </td>
                            <td>
                              <div>
                                {a["tokenExpiresAt"]
                                  ? new Date(text(a["tokenExpiresAt"])).toLocaleDateString()
                                  : "—"}
                              </div>
                              <small className="text-muted-foreground">
                                Checked:{" "}
                                {a["lastCheckedAt"]
                                  ? new Date(text(a["lastCheckedAt"])).toLocaleString()
                                  : "Never"}
                              </small>
                            </td>
                            <td>
                              <strong>{q.length}</strong>
                            </td>
                            <td>{text(a["rateRemaining"]) || "—"}</td>
                            <td>
                              <Button variant="outline" size="sm" onClick={() => openAccount(a)}>
                                Manage
                              </Button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </Panel>

          {draft && (
            <Panel
              title={
                draft.id === "new"
                  ? "New social account"
                  : `${accountLabel(draft)} · account details`
              }
              action={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Close details"
                  onClick={() => {
                    setSelectedId(null);
                    setDraft(null);
                  }}
                >
                  <X size={14} />
                </Button>
              }
            >
              <div className="account-detail space-y-4">
                {draft.id !== "new" && (
                  <div className="flex flex-wrap gap-2 items-center">
                    <span className={statusClass(accountStatus(draft))}>
                      {accountStatus(draft)}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={Boolean(draft["archivedAt"])}
                      onClick={() => void requestConnect(draft)}
                    >
                      <Link2 size={13} />
                      Connect / OAuth
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={Boolean(draft["archivedAt"])}
                      onClick={() => void runHealthCheck(draft)}
                    >
                      <RefreshCw size={13} />
                      Check health
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void navigate({ to: "/settings" })}
                    >
                      <Settings size={13} />
                      API settings
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={Boolean(draft["archivedAt"])}
                      onClick={() => togglePause(draft)}
                    >
                      {draft["postingEnabled"] === false ? <Play size={13} /> : <Pause size={13} />}
                      {draft["postingEnabled"] === false ? "Resume posting" : "Pause posting"}
                    </Button>
                    {draft["archivedAt"] ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => restoreAccount(draft.id)}
                      >
                        <RotateCcw size={13} />
                        Restore
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        onClick={() => archiveAccount(draft)}
                      >
                        <ShieldAlert size={13} />
                        Disconnect locally
                      </Button>
                    )}
                  </div>
                )}

                <div className="form-grid">
                  <label className="field-label">
                    Platform
                    <select
                      className="input-field"
                      disabled={draft.id !== "new"}
                      value={text(draft["platform"])}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          platform: e.target.value,
                          authMethod: authMethods[e.target.value] ?? "",
                        })
                      }
                    >
                      {platforms.map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  </label>
                  <label className="field-label">
                    Display name
                    <input
                      className="input-field"
                      value={text(draft["displayName"])}
                      onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                    />
                  </label>
                  <label className="field-label">
                    Handle (without @)
                    <input
                      className="input-field"
                      value={text(draft["handle"])}
                      onChange={(e) => setDraft({ ...draft, handle: e.target.value })}
                    />
                  </label>
                  <label className="field-label">
                    Profile URL
                    <input
                      type="url"
                      className="input-field"
                      value={text(draft["profileUrl"])}
                      onChange={(e) => setDraft({ ...draft, profileUrl: e.target.value })}
                    />
                  </label>
                  <label className="field-label">
                    Owner / persona
                    <input
                      className="input-field"
                      value={text(draft["owner"])}
                      onChange={(e) => setDraft({ ...draft, owner: e.target.value })}
                    />
                  </label>
                  <label className="field-label">
                    Account purpose
                    <input
                      className="input-field"
                      value={text(draft["purpose"])}
                      onChange={(e) => setDraft({ ...draft, purpose: e.target.value })}
                    />
                  </label>
                  <label className="field-label">
                    Authentication method
                    <input
                      className="input-field"
                      value={text(draft["authMethod"])}
                      onChange={(e) => setDraft({ ...draft, authMethod: e.target.value })}
                    />
                  </label>
                  <label className="field-label">
                    Vault reference (identifier only)
                    <input
                      className="input-field"
                      placeholder="e.g. vault://social/xelime-ig"
                      value={text(draft["credentialRef"])}
                      onChange={(e) => setDraft({ ...draft, credentialRef: e.target.value })}
                    />
                  </label>
                </div>

                <label className="field-label">
                  Requested scopes (comma separated)
                  <input
                    className="input-field"
                    value={Array.isArray(draft["scopes"]) ? draft["scopes"].join(", ") : text(draft["scopes"])}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        scopes: e.target.value
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                  />
                </label>

                <div className="flex flex-wrap gap-6">
                  <label className="flex items-center gap-2 text-[11px]">
                    <input
                      type="checkbox"
                      checked={Boolean(draft["approvalPending"])}
                      onChange={(e) => setDraft({ ...draft, approvalPending: e.target.checked })}
                    />
                    Provider approval pending
                  </label>
                  <label className="flex items-center gap-2 text-[11px]">
                    <input
                      type="checkbox"
                      checked={draft["postingEnabled"] !== false}
                      onChange={(e) => setDraft({ ...draft, postingEnabled: e.target.checked })}
                    />
                    Posting enabled (local policy)
                  </label>
                </div>

                <label className="field-label">
                  Notes
                  <textarea
                    className="input-field min-h-[75px]"
                    value={text(draft["notes"])}
                    onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                  />
                </label>

                <div className="flex items-center gap-3">
                  <Button onClick={saveDraft}>Save account</Button>
                  <span className="text-[10px] text-muted-foreground">
                    Never store raw passwords or OAuth secrets in browser storage.
                  </span>
                </div>

                {draft.id !== "new" && (
                  <div className="form-grid pt-4 border-t">
                    <div className="panel p-4 space-y-2">
                      <h3 className="text-[12px] font-semibold">Health & authentication</h3>
                      <p className="text-[11px] text-muted-foreground">
                        Last verified check:{" "}
                        <strong>
                          {draft["lastCheckedAt"]
                            ? new Date(text(draft["lastCheckedAt"])).toLocaleString()
                            : "—"}
                        </strong>
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Token expires:{" "}
                        <strong>
                          {draft["tokenExpiresAt"]
                            ? new Date(text(draft["tokenExpiresAt"])).toLocaleString()
                            : "—"}
                        </strong>
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Rate remaining:{" "}
                        <strong>{text(draft["rateRemaining"]) || "Unknown"}</strong>
                      </p>
                    </div>
                    <div className="panel p-4 space-y-2">
                      <h3 className="text-[12px] font-semibold">
                        Publishing destinations ({queuedFor(draft.id).length} scheduled)
                      </h3>
                      {state.posts
                        .filter(
                          (p) =>
                            p.platform === text(draft["platform"]) &&
                            p.status !== "Published" &&
                            (!p.accountId || p.accountId === draft.id),
                        )
                        .map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2 py-1 border-b last:border-b-0 text-[11px]"
                          >
                            <span className="truncate">{p.title}</span>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={Boolean(draft["archivedAt"])}
                              onClick={() => toggleAssignPost(draft, p.id)}
                            >
                              {p.accountId === draft.id ? "Unassign" : "Assign"}
                            </Button>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </Panel>
          )}
        </div>
      )}

      {tab === "Health & connection" && (
        <Panel title="Health check configuration">
          <div className="panel-body space-y-4">
            <p className="text-[11px] text-muted-foreground">
              Verify provider identity, token validity, and rate limits through a trusted backend
              endpoint. No credentials are sent by this browser client.
            </p>
            <div className="form-grid">
              <label className="field-label">
                Trusted backend base URL
                <input
                  className="input-field"
                  placeholder="https://api.example.com"
                  value={bridge}
                  onChange={(e) =>
                    update((s) => ({
                      ...s,
                      accounts: {
                        ...s.accounts,
                        settings: { ...settings, bridge: e.target.value },
                      },
                    }))
                  }
                />
              </label>
              <label className="field-label">
                Check interval (minutes)
                <input
                  type="number"
                  min={1}
                  max={1440}
                  className="input-field"
                  value={interval}
                  onChange={(e) =>
                    update((s) => ({
                      ...s,
                      accounts: {
                        ...s.accounts,
                        settings: {
                          ...settings,
                          interval: Math.max(1, Math.min(1440, Number(e.target.value) || 30)),
                        },
                      },
                    }))
                  }
                />
              </label>
              <label className="field-label">
                Local audit actor
                <input
                  className="input-field"
                  value={actor}
                  onChange={(e) =>
                    update((s) => ({
                      ...s,
                      accounts: {
                        ...s.accounts,
                        settings: { ...settings, actor: e.target.value },
                      },
                    }))
                  }
                />
              </label>
            </div>
            <div className="flex gap-2">
              <Button onClick={() => void runHealthCheck()}>Run checks now</Button>
            </div>
            <details className="p-3 rounded bg-secondary text-[11px] leading-relaxed">
              <summary className="cursor-pointer font-medium">Backend integration contract</summary>
              <p className="mt-2 text-muted-foreground">
                GET /api/social/accounts/{"{id}"}/health?platform=...&amp;handle=... returns{" "}
                {"{ authenticated: true, tokenExpiresAt, rateRemaining, lastPostAt }"}. Return{" "}
                {"{ authenticated: false, reason: \"reauth\" }"} only on confirmed auth failure.
              </p>
            </details>
          </div>
        </Panel>
      )}

      {tab === "Activity log" && (
        <Panel title="Account activity history">
          <div className="panel-body">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Actor</th>
                    <th>Account</th>
                    <th>Action</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center text-muted-foreground">
                        No account activity recorded yet.
                      </td>
                    </tr>
                  ) : (
                    logs.map((l) => (
                      <tr key={l.id}>
                        <td>{new Date(text(l["time"])).toLocaleString()}</td>
                        <td>{text(l["actor"])}</td>
                        <td>{text(l["account"])}</td>
                        <td>
                          <strong>{text(l["action"])}</strong>
                        </td>
                        <td>{text(l["detail"])}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </Panel>
      )}
    </>
  );
}
