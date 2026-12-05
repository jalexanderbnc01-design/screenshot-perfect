import { useState, type ChangeEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Workflow,
  Zap,
  GitBranch,
  PlayCircle,
  ArrowRight,
  Plus,
  Trash2,
  ShieldAlert,
  Download,
  Upload,
  Info,
  Pencil,
  RefreshCw,
  Link2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { useWorkspace } from "./store";
import { uid, object, rows, text, download, scrubSecrets, type Row } from "./model";
import { executeIntegration } from "./integrations";
import { PageHeading, Panel, SocialIcon } from "./ui";

// ---------------- Automation ----------------

interface WorkflowRule {
  id: string;
  name: string;
  trigger: string;
  condition: string;
  action: string;
  enabled: boolean;
}

const defaultRules: WorkflowRule[] = [
  {
    id: "rule-1",
    name: "Low queue reminder",
    trigger: "Scheduled check",
    condition: "Fewer than 3 scheduled posts",
    action: "Flag queue review in logs",
    enabled: true,
  },
  {
    id: "rule-2",
    name: "Auto-tag",
    trigger: "Draft saved",
    condition: "Caption contains keyword",
    action: "Suggest content pillar",
    enabled: true,
  },
];

function normalizeRules(raw: unknown): WorkflowRule[] {
  if (!Array.isArray(raw)) return defaultRules;
  return raw.map((item, i) => {
    if (Array.isArray(item)) {
      return {
        id: `legacy-rule-${i}`,
        name: text(item[0]) || "Rule",
        trigger: text(item[1]) || "Manual trigger",
        condition: "Always",
        action: text(item[2]) || "Log reminder",
        enabled: true,
      };
    }
    const o = object(item);
    return {
      id: text(o["id"]) || `rule-${i}`,
      name: text(o["name"]) || "Rule",
      trigger: text(o["trigger"]) || "Manual trigger",
      condition: text(o["condition"]) || "Always",
      action: text(o["action"]) || "Log reminder",
      enabled: o["enabled"] !== false,
    };
  });
}

export function AutomationWorkspace() {
  const { state, update } = useWorkspace();
  const rules = normalizeRules(state.workspace["rules"]);
  const apiGeneral = object(state.api["general"]);
  const emergencyStop = Boolean(apiGeneral["stop"]);

  const [selectedRule, setSelectedRule] = useState<WorkflowRule | null>(
    rules[0] ?? null,
  );
  const [editing, setEditing] = useState<WorkflowRule | null>(null);

  const runner = text(state.config["runner"]) || "Local Node / cron";
  const interval = Number(state.config["interval"] || 5);
  const duePosts = state.posts.filter(
    (p) => p.status === "Scheduled" && p.date && new Date(p.date) <= new Date(),
  );

  const toggleEmergencyStop = () => {
    const nextStop = !emergencyStop;
    update((s) => ({
      ...s,
      api: {
        ...s.api,
        general: { ...object(s.api["general"]), stop: nextStop },
      },
      logs: [
        {
          id: uid(),
          time: new Date().toLocaleString(),
          message: nextStop
            ? "Emergency stop ACTIVATED locally."
            : "Emergency stop released locally.",
        },
        ...s.logs,
      ].slice(0, 200),
    }));
    toast.warning(nextStop ? "Emergency stop activated." : "Emergency stop released.");
  };

  const runDryCheck = () => {
    if (emergencyStop) {
      toast.error("Emergency stop is active. Release it before running queue checks.");
      return;
    }
    const entry: Row = {
      id: uid(),
      time: new Date().toLocaleString(),
      message: `Dry check: ${state.posts.length} posts inspected, ${duePosts.length} due. No external API calls made.`,
    };
    update((s) => ({ ...s, logs: [entry, ...s.logs].slice(0, 200) }));
    toast.info(`${duePosts.length} due · dry check logged (no API calls made).`);
  };

  const setRules = (next: WorkflowRule[]) =>
    update((s) => ({ ...s, workspace: { ...s.workspace, rules: next } }));

  const saveRule = () => {
    if (!editing || !editing.name.trim()) {
      toast.error("Enter a rule name.");
      return;
    }
    const record: WorkflowRule = {
      ...editing,
      id: editing.id || uid(),
      name: editing.name.trim(),
    };
    const next = editing.id
      ? rules.map((r) => (r.id === editing.id ? record : r))
      : [...rules, record];
    setRules(next);
    setSelectedRule(record);
    setEditing(null);
    toast.success("Workflow rule saved locally.");
  };

  const previewRule = selectedRule ?? rules[0] ?? defaultRules[0]!;

  return (
    <>
      <PageHeading
        title="Automation"
        subtitle="Visual workflow rules, publishing schedules, approval checks, and dry-run logs."
        actions={
          <>
            <Button
              variant={emergencyStop ? "destructive" : "outline"}
              size="sm"
              onClick={toggleEmergencyStop}
            >
              <ShieldAlert />
              {emergencyStop ? "Emergency stop: ON" : "Emergency stop: OFF"}
            </Button>
            <Button variant="outline" size="sm" onClick={runDryCheck}>
              <PlayCircle />
              Run dry check
            </Button>
            <Button
              size="sm"
              onClick={() =>
                setEditing({
                  id: "",
                  name: "",
                  trigger: "Scheduled check",
                  condition: "Approval recorded",
                  action: "Prepare publishing job",
                  enabled: true,
                })
              }
            >
              <Plus />
              Add rule
            </Button>
          </>
        }
      />

      <div className="notice">
        <Info size={14} />
        <span>
          Dry-run mode only. Local workflow checks inspect browser records and never simulate or
          execute external platform API requests.
        </span>
      </div>

      <Panel title="Visual workflow preview" className="mb-5">
        <div className="panel-body space-y-4">
          <div className="workflow">
            <div className="workflow-node">
              <Zap size={18} />
              <h3>Trigger</h3>
              <p>{previewRule.trigger}</p>
            </div>
            <ArrowRight size={18} className="text-muted-foreground" />
            <div className="workflow-node">
              <GitBranch size={18} />
              <h3>Condition</h3>
              <p>{previewRule.condition}</p>
            </div>
            <ArrowRight size={18} className="text-muted-foreground" />
            <div className="workflow-node">
              <Workflow size={18} />
              <h3>Action</h3>
              <p>{previewRule.action}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 items-center text-[11px] text-muted-foreground">
            <span>Inspecting rule:</span>
            <strong>{previewRule.name}</strong>
            <span className="ml-auto">
              Runner: {runner} · Interval: {interval}m · {duePosts.length} due posts
            </span>
          </div>
        </div>
      </Panel>

      <div className="composer-split">
        <Panel title="Workflow rules">
          <div className="panel-body space-y-3">
            {rules.map((r) => (
              <div
                key={r.id}
                onClick={() => setSelectedRule(r)}
                className={`p-3 rounded-md border cursor-pointer transition-colors ${
                  selectedRule?.id === r.id ? "border-primary bg-secondary/50" : "bg-card"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[12px]">{r.name}</strong>
                  <div className="flex items-center gap-1">
                    <span className="badge-status">{r.enabled ? "Active" : "Paused"}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Edit rule"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditing({ ...r });
                      }}
                    >
                      <Pencil size={12} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Delete rule"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRules(rules.filter((x) => x.id !== r.id));
                        toast.success("Rule removed.");
                      }}
                    >
                      <Trash2 size={12} />
                    </Button>
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  {r.trigger} → {r.condition} → {r.action}
                </p>
              </div>
            ))}
          </div>
        </Panel>

        <div className="space-y-5">
          <Panel title="Scheduler & approval settings">
            <div className="panel-body space-y-4">
              <div className="form-grid">
                <label className="field-label">
                  Target runner
                  <select
                    className="input-field"
                    value={runner}
                    onChange={(e) =>
                      update((s) => ({
                        ...s,
                        config: { ...s.config, runner: e.target.value },
                      }))
                    }
                  >
                    <option>Local Node / cron</option>
                    <option>GitHub Actions</option>
                    <option>Server worker</option>
                  </select>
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
                        config: {
                          ...s.config,
                          interval: Math.max(1, Math.min(1440, Number(e.target.value) || 5)),
                        },
                      }))
                    }
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 text-[11px]">
                <input
                  type="checkbox"
                  checked={apiGeneral["approval"] !== false}
                  onChange={(e) =>
                    update((s) => ({
                      ...s,
                      api: {
                        ...s.api,
                        general: { ...apiGeneral, approval: e.target.checked },
                      },
                    }))
                  }
                />
                Require editorial approval before scheduled posts are eligible
              </label>
              <label className="flex items-center gap-2 text-[11px]">
                <input
                  type="checkbox"
                  checked={apiGeneral["readonly"] !== false}
                  onChange={(e) =>
                    update((s) => ({
                      ...s,
                      api: {
                        ...s.api,
                        general: { ...apiGeneral, readonly: e.target.checked },
                      },
                    }))
                  }
                />
                Global read-only safety lock (blocks live writes even when connected)
              </label>
            </div>
          </Panel>

          <Panel
            title="Execution log"
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  update((s) => ({ ...s, logs: [] }));
                  toast.success("Logs cleared.");
                }}
              >
                Clear logs
              </Button>
            }
          >
            <div className="panel-body space-y-2 max-h-[280px] overflow-auto">
              {state.logs.length === 0 ? (
                <p className="text-[11px] text-muted-foreground">No dry checks recorded yet.</p>
              ) : (
                state.logs.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-start justify-between gap-3 py-2 border-b last:border-b-0 text-[11px]"
                  >
                    <div>
                      <strong className="block">{text(l["message"])}</strong>
                      <small className="text-muted-foreground">{text(l["time"])}</small>
                    </div>
                    <span className="badge-status">DRY RUN</span>
                  </div>
                ))
              )}
            </div>
          </Panel>
        </div>
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogTitle>{editing?.id ? "Edit workflow rule" : "New workflow rule"}</DialogTitle>
          <DialogDescription>Configure local trigger, condition, and action.</DialogDescription>
          {editing && (
            <div className="space-y-3">
              <label className="field-label">
                Rule name
                <input
                  className="input-field"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                />
              </label>
              <label className="field-label">
                Trigger
                <input
                  className="input-field"
                  value={editing.trigger}
                  onChange={(e) => setEditing({ ...editing, trigger: e.target.value })}
                />
              </label>
              <label className="field-label">
                Condition
                <input
                  className="input-field"
                  value={editing.condition}
                  onChange={(e) => setEditing({ ...editing, condition: e.target.value })}
                />
              </label>
              <label className="field-label">
                Action
                <input
                  className="input-field"
                  value={editing.action}
                  onChange={(e) => setEditing({ ...editing, action: e.target.value })}
                />
              </label>
              <label className="flex items-center gap-2 text-[11px]">
                <input
                  type="checkbox"
                  checked={editing.enabled}
                  onChange={(e) => setEditing({ ...editing, enabled: e.target.checked })}
                />
                Rule enabled
              </label>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button onClick={saveRule}>Save rule</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

// ---------------- Settings & API Integrations ----------------

const providerSpecs = [
  {
    name: "Bluesky",
    auth: "App password / OAuth",
    cost: "Free",
    caps: "Publish, feed, replies, media",
    defaultUrl: "https://bsky.social",
  },
  {
    name: "Mastodon",
    auth: "Instance access token",
    cost: "Free",
    caps: "Publish, media, notifications",
    defaultUrl: "",
  },
  {
    name: "YouTube",
    auth: "Google OAuth 2.0",
    cost: "Quota-based",
    caps: "Uploads, comments, analytics",
    defaultUrl: "",
  },
  {
    name: "Instagram",
    auth: "Meta OAuth",
    cost: "Restricted",
    caps: "Publishing, media, insights",
    defaultUrl: "",
  },
  {
    name: "Facebook",
    auth: "Meta OAuth",
    cost: "Restricted",
    caps: "Page posts, comments, insights",
    defaultUrl: "",
  },
  {
    name: "TikTok",
    auth: "OAuth 2.0",
    cost: "Audit required",
    caps: "Video publishing",
    defaultUrl: "",
  },
  {
    name: "LinkedIn",
    auth: "OAuth 2.0",
    cost: "Approval required",
    caps: "Publishing, engagement",
    defaultUrl: "",
  },
  {
    name: "Reddit",
    auth: "OAuth 2.0",
    cost: "Restricted",
    caps: "Posts, comments",
    defaultUrl: "",
  },
  {
    name: "X",
    auth: "OAuth 2.0 PKCE",
    cost: "Paid",
    caps: "Publishing, analytics",
    defaultUrl: "",
  },
] as const;

const settingsTabs = [
  "API Integrations",
  "General",
  "Authentication",
  "Permissions",
  "Usage & Costs",
  "Synchronization",
  "Publishing Rules",
  "Scheduler",
  "Diagnostics",
  "Backup & Storage",
] as const;

type SettingsTab = (typeof settingsTabs)[number];

export function SettingsWorkspace() {
  const { state, update, backup, restore } = useWorkspace();
  const navigate = useNavigate();

  const [tab, setTab] = useState<SettingsTab>("API Integrations");
  const [selectedProvider, setSelectedProvider] = useState<string>("Bluesky");

  const providersObj = object(state.api["providers"]);
  const generalObj = object(state.api["general"]);
  const apiLogs = rows(state.api["logs"]);
  const emergencyStop = Boolean(generalObj["stop"]);

  const getProviderCfg = (name: string) => {
    const spec = providerSpecs.find((p) => p.name === name);
    return {
      enabled: false,
      account: "",
      url: spec?.defaultUrl ?? "",
      credentialRef: "",
      clientId: "",
      read: true,
      write: false,
      media: false,
      analytics: false,
      interval: 15,
      limit: 5,
      requests: 100,
      refresh: true,
      ...object(providersObj[name]),
    };
  };

  const setProviderField = (name: string, key: string, value: unknown) => {
    const current = getProviderCfg(name);
    update((s) => ({
      ...s,
      api: {
        ...s.api,
        providers: {
          ...object(s.api["providers"]),
          [name]: { ...current, [key]: value },
        },
      },
    }));
  };

  const setGeneralField = (key: string, value: unknown) => {
    update((s) => ({
      ...s,
      api: {
        ...s.api,
        general: { ...object(s.api["general"]), [key]: value },
      },
    }));
  };

  const setWsPref = (key: string, value: string) => {
    update((s) => ({
      ...s,
      workspace: { ...s.workspace, [key]: value },
    }));
  };

  const appendApiLog = (message: string) => {
    update((s) => ({
      ...s,
      api: {
        ...s.api,
        logs: [{ id: uid(), time: new Date().toISOString(), message }, ...rows(s.api["logs"])].slice(
          0,
          200,
        ),
      },
    }));
  };

  const checkProviderConfig = (name: string) => {
    const c = getProviderCfg(name);
    const msg = !c["enabled"]
      ? `${name}: integration disabled`
      : !text(c["account"]) || !text(c["credentialRef"])
        ? `${name}: account or vault reference missing`
        : `${name}: local configuration present; live connection not tested`;
    appendApiLog(msg);
    toast.info(msg);
  };

  const enabledCount = providerSpecs.filter((p) =>
    Boolean(getProviderCfg(p.name)["enabled"]),
  ).length;

  const activeSpec =
    providerSpecs.find((p) => p.name === selectedProvider) ?? providerSpecs[0];
  const cfg = getProviderCfg(selectedProvider);

  const exportApiConfig = () => {
    download(
      "social-api-config.json",
      JSON.stringify(scrubSecrets(state.api), null, 2),
    );
  };

  const importApiConfig = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = object(JSON.parse(await file.text()));
      if (!parsed["providers"] || !parsed["general"]) {
        throw new Error("Invalid API configuration file");
      }
      update((s) => ({
        ...s,
        api: object(scrubSecrets(parsed)),
      }));
      toast.success("API configuration imported (secrets scrubbed).");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid configuration");
    }
    e.target.value = "";
  };

  const importFullBackup = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      restore(parsed);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Backup restore failed.");
    }
    e.target.value = "";
  };

  const xPlain = Number(state.config["plain"] ?? 0.015);
  const xUrl = Number(state.config["url"] ?? 0.2);
  const xBudget = Number(state.config["budget"] ?? 5);
  const xEstimate = state.posts
    .filter((p) => p.platform === "X" && p.status === "Scheduled")
    .reduce(
      (sum, p) => sum + (/https?:\/\//i.test(p.caption) ? xUrl : xPlain),
      0,
    );

  return (
    <>
      <PageHeading
        title="Settings"
        subtitle="Centralized API & Integrations Manager, governance policies, and local backup controls."
        actions={
          <Button
            variant={emergencyStop ? "destructive" : "outline"}
            size="sm"
            onClick={() => {
              setGeneralField("stop", !emergencyStop);
              toast.warning(
                !emergencyStop ? "Emergency stop activated." : "Emergency stop released.",
              );
            }}
          >
            <ShieldAlert />
            {emergencyStop ? "Emergency stop: ON" : "Emergency stop: OFF"}
          </Button>
        }
      />

      <div className="notice justify-between flex-wrap">
        <span className="flex items-center gap-2">
          <Info size={14} />
          Local configuration only. Never store raw API secrets, passwords, or OAuth tokens in
          browser storage.
        </span>
        <span className="badge-status">
          {enabledCount} configured locally · 0 connected
        </span>
      </div>

      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {settingsTabs.map((t) => (
            <Button
              key={t}
              variant="ghost"
              size="sm"
              className={tab === t ? "active" : ""}
              onClick={() => setTab(t)}
            >
              {t}
            </Button>
          ))}
        </nav>

        <div className="settings-content">
          {tab === "API Integrations" && (
            <>
              <h2>Platform API Integrations</h2>
              <p className="description">
                Configure vault references, OAuth client IDs, scopes, and rate limits for all 9
                platforms.
              </p>
              <div className="provider-grid">
                {providerSpecs.map((p) => {
                  const pCfg = getProviderCfg(p.name);
                  return (
                    <button
                      key={p.name}
                      className={`provider-item ${selectedProvider === p.name ? "selected" : ""}`}
                      onClick={() => setSelectedProvider(p.name)}
                    >
                      <SocialIcon platform={p.name} />
                      <div className="min-w-0">
                        <strong>{p.name}</strong>
                        <small>
                          {pCfg["enabled"] ? "Enabled locally" : "Disabled"} · {p.cost}
                        </small>
                      </div>
                    </button>
                  );
                })}
              </div>

              <Panel title={`${activeSpec.name} configuration`}>
                <div className="panel-body space-y-4">
                  <p className="text-[11px] text-muted-foreground">
                    {activeSpec.auth} · {activeSpec.cost} · Capabilities: {activeSpec.caps}
                  </p>
                  <label className="flex items-center gap-2 text-[12px]">
                    <input
                      type="checkbox"
                      checked={Boolean(cfg["enabled"])}
                      onChange={(e) =>
                        setProviderField(selectedProvider, "enabled", e.target.checked)
                      }
                    />
                    Enable integration locally
                  </label>
                  <div className="form-grid">
                    <label className="field-label">
                      Account / profile identifier
                      <input
                        className="input-field"
                        value={text(cfg["account"])}
                        onChange={(e) =>
                          setProviderField(selectedProvider, "account", e.target.value)
                        }
                      />
                    </label>
                    {selectedProvider === "Bluesky" || selectedProvider === "Mastodon" ? (
                      <label className="field-label">
                        Service / instance URL
                        <input
                          className="input-field"
                          value={text(cfg["url"])}
                          onChange={(e) =>
                            setProviderField(selectedProvider, "url", e.target.value)
                          }
                        />
                      </label>
                    ) : (
                      <label className="field-label">
                        OAuth client ID (public)
                        <input
                          className="input-field"
                          value={text(cfg["clientId"])}
                          onChange={(e) =>
                            setProviderField(selectedProvider, "clientId", e.target.value)
                          }
                        />
                      </label>
                    )}
                    <label className="field-label">
                      Backend vault reference (not a secret)
                      <input
                        className="input-field"
                        placeholder="vault://social/token-ref"
                        value={text(cfg["credentialRef"])}
                        onChange={(e) =>
                          setProviderField(selectedProvider, "credentialRef", e.target.value)
                        }
                      />
                    </label>
                    <label className="field-label">
                      Daily posting limit
                      <input
                        type="number"
                        min={0}
                        className="input-field"
                        value={Number(cfg["limit"] ?? 5)}
                        onChange={(e) =>
                          setProviderField(
                            selectedProvider,
                            "limit",
                            Math.max(0, Number(e.target.value) || 0),
                          )
                        }
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-5 pt-1">
                    {(["read", "write", "media", "analytics"] as const).map((perm) => (
                      <label key={perm} className="flex items-center gap-2 text-[11px]">
                        <input
                          type="checkbox"
                          checked={Boolean(cfg[perm])}
                          onChange={(e) =>
                            setProviderField(selectedProvider, perm, e.target.checked)
                          }
                        />
                        Allow {perm}
                      </label>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2">
                    <Button
                      variant="outline"
                      onClick={() => checkProviderConfig(selectedProvider)}
                    >
                      <RefreshCw size={13} />
                      Check configuration
                    </Button>
                    <Button
                      onClick={() =>
                        void executeIntegration(selectedProvider, "OAuth connection").then((r) =>
                          toast.error(r.message),
                        )
                      }
                    >
                      <Link2 size={13} />
                      Connect / OAuth
                    </Button>
                  </div>
                </div>
              </Panel>
            </>
          )}

          {tab === "General" && (
            <>
              <h2>General preferences</h2>
              <p className="description">
                Workspace preferences saved locally. Permissions are advisory without a backend.
              </p>
              <Panel title="Workspace preferences">
                <div className="panel-body space-y-4">
                  <label className="field-label">
                    Preferred time zone
                    <input
                      className="input-field"
                      value={text(state.workspace["timezone"]) || "America/New_York"}
                      onChange={(e) => setWsPref("timezone", e.target.value)}
                    />
                  </label>
                  <label className="field-label">
                    Notification preferences
                    <input
                      className="input-field"
                      value={
                        text(state.workspace["notifications"]) ||
                        "Queue reminders, daily inbox"
                      }
                      onChange={(e) => setWsPref("notifications", e.target.value)}
                    />
                  </label>
                  <label className="field-label">
                    Team permissions
                    <input
                      className="input-field"
                      value={text(state.workspace["permissions"]) || "Owner only"}
                      onChange={(e) => setWsPref("permissions", e.target.value)}
                    />
                  </label>
                  <label className="field-label">
                    Approval workflow
                    <input
                      className="input-field"
                      value={
                        text(state.workspace["approval"]) ||
                        "Review drafts before publishing"
                      }
                      onChange={(e) => setWsPref("approval", e.target.value)}
                    />
                  </label>
                  <label className="field-label">
                    Language
                    <input
                      className="input-field"
                      value={text(generalObj["language"]) || "English"}
                      onChange={(e) => setGeneralField("language", e.target.value)}
                    />
                  </label>
                </div>
              </Panel>
            </>
          )}

          {tab === "Authentication" && (
            <>
              <h2>Authentication</h2>
              <p className="description">
                Token status and vault references per platform. Token refresh requires a backend.
              </p>
              <Panel title={`${activeSpec.name} authentication`}>
                <div className="panel-body space-y-4">
                  <label className="field-label">
                    Platform
                    <select
                      className="input-field"
                      value={selectedProvider}
                      onChange={(e) => setSelectedProvider(e.target.value)}
                    >
                      {providerSpecs.map((p) => (
                        <option key={p.name}>{p.name}</option>
                      ))}
                    </select>
                  </label>
                  <p className="text-[11px] text-muted-foreground">
                    Method: {activeSpec.auth} · Token status: Not connected · Expiration: Unknown
                  </p>
                  <label className="flex items-center gap-2 text-[11px]">
                    <input
                      type="checkbox"
                      checked={Boolean(cfg["refresh"])}
                      onChange={(e) =>
                        setProviderField(selectedProvider, "refresh", e.target.checked)
                      }
                    />
                    Allow automatic token refresh (when backend is connected)
                  </label>
                  <label className="field-label">
                    Backend vault reference
                    <input
                      className="input-field"
                      value={text(cfg["credentialRef"])}
                      onChange={(e) =>
                        setProviderField(selectedProvider, "credentialRef", e.target.value)
                      }
                    />
                  </label>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      onClick={() => checkProviderConfig(selectedProvider)}
                    >
                      Check configuration
                    </Button>
                    <Button
                      onClick={() =>
                        void executeIntegration(selectedProvider, "Token refresh").then((r) =>
                          toast.error(r.message),
                        )
                      }
                    >
                      Refresh token
                    </Button>
                  </div>
                </div>
              </Panel>
            </>
          )}

          {tab === "Permissions" && (
            <>
              <h2>Permissions & safety scopes</h2>
              <p className="description">
                Requested capability scopes and global read-only enforcement.
              </p>
              <Panel title={`${activeSpec.name} scopes`}>
                <div className="panel-body space-y-4">
                  <label className="field-label">
                    Platform
                    <select
                      className="input-field"
                      value={selectedProvider}
                      onChange={(e) => setSelectedProvider(e.target.value)}
                    >
                      {providerSpecs.map((p) => (
                        <option key={p.name}>{p.name}</option>
                      ))}
                    </select>
                  </label>
                  {(["read", "write", "media", "analytics"] as const).map((k) => (
                    <label key={k} className="flex items-center gap-2 text-[11px]">
                      <input
                        type="checkbox"
                        checked={Boolean(cfg[k])}
                        onChange={(e) =>
                          setProviderField(selectedProvider, k, e.target.checked)
                        }
                      />
                      Allow {k}
                    </label>
                  ))}
                  <div className="pt-3 border-t">
                    <label className="flex items-center gap-2 text-[12px] font-medium">
                      <input
                        type="checkbox"
                        checked={generalObj["readonly"] !== false}
                        onChange={(e) => setGeneralField("readonly", e.target.checked)}
                      />
                      Global read-only mode
                    </label>
                  </div>
                </div>
              </Panel>
            </>
          )}

          {tab === "Usage & Costs" && (
            <>
              <h2>Usage limits & spending controls</h2>
              <p className="description">
                Advisory limits and X posting cost estimates. No live provider billing is measured.
              </p>
              <Panel title="Budget controls" className="mb-5">
                <div className="panel-body space-y-4">
                  <label className="flex items-center gap-2 text-[11px]">
                    <input
                      type="checkbox"
                      checked={generalObj["freeOnly"] !== false}
                      onChange={(e) => setGeneralField("freeOnly", e.target.checked)}
                    />
                    Free-access providers only
                  </label>
                  <div className="form-grid">
                    <label className="field-label">
                      Daily budget ($)
                      <input
                        type="number"
                        min={0}
                        className="input-field"
                        value={Number(generalObj["dailyBudget"] ?? 0)}
                        onChange={(e) =>
                          setGeneralField(
                            "dailyBudget",
                            Math.max(0, Number(e.target.value) || 0),
                          )
                        }
                      />
                    </label>
                    <label className="field-label">
                      Monthly budget ($)
                      <input
                        type="number"
                        min={0}
                        className="input-field"
                        value={Number(generalObj["monthlyBudget"] ?? 5)}
                        onChange={(e) =>
                          setGeneralField(
                            "monthlyBudget",
                            Math.max(0, Number(e.target.value) || 0),
                          )
                        }
                      />
                    </label>
                  </div>
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Provider</th>
                          <th>Session requests</th>
                          <th>Planning request limit</th>
                          <th>Cost</th>
                        </tr>
                      </thead>
                      <tbody>
                        {providerSpecs.map((p) => {
                          const pCfg = getProviderCfg(p.name);
                          return (
                            <tr key={p.name}>
                              <td>
                                <strong>{p.name}</strong>
                              </td>
                              <td>0</td>
                              <td>
                                <input
                                  type="number"
                                  min={0}
                                  aria-label={`${p.name} planning limit`}
                                  className="input-field w-28"
                                  value={Number(pCfg["requests"] ?? 100)}
                                  onChange={(e) =>
                                    setProviderField(
                                      p.name,
                                      "requests",
                                      Math.max(0, Number(e.target.value) || 0),
                                    )
                                  }
                                />
                              </td>
                              <td>Not measured</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </Panel>

              <Panel title="Estimated X queue cost">
                <div className="panel-body space-y-3">
                  <div className="form-grid">
                    <label className="field-label">
                      Text post ($)
                      <input
                        type="number"
                        step="0.001"
                        min={0}
                        className="input-field"
                        value={xPlain}
                        onChange={(e) =>
                          update((s) => ({
                            ...s,
                            config: {
                              ...s.config,
                              plain: Math.max(0, Number(e.target.value) || 0),
                            },
                          }))
                        }
                      />
                    </label>
                    <label className="field-label">
                      Post with URL ($)
                      <input
                        type="number"
                        step="0.001"
                        min={0}
                        className="input-field"
                        value={xUrl}
                        onChange={(e) =>
                          update((s) => ({
                            ...s,
                            config: {
                              ...s.config,
                              url: Math.max(0, Number(e.target.value) || 0),
                            },
                          }))
                        }
                      />
                    </label>
                    <label className="field-label">
                      Planning budget ($)
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        className="input-field"
                        value={xBudget}
                        onChange={(e) =>
                          update((s) => ({
                            ...s,
                            config: {
                              ...s.config,
                              budget: Math.max(0, Number(e.target.value) || 0),
                            },
                          }))
                        }
                      />
                    </label>
                  </div>
                  <p className="text-[12px]">
                    Scheduled X queue estimate: <strong>${xEstimate.toFixed(3)}</strong> / $
                    {xBudget.toFixed(2)}
                    {xEstimate > xBudget ? " · Over budget" : ""}
                  </p>
                </div>
              </Panel>
            </>
          )}

          {tab === "Synchronization" && (
            <>
              <h2>Synchronization</h2>
              <p className="description">Configure polling intervals per provider.</p>
              <Panel title={`${activeSpec.name} sync settings`}>
                <div className="panel-body space-y-4">
                  <label className="field-label">
                    Platform
                    <select
                      className="input-field"
                      value={selectedProvider}
                      onChange={(e) => setSelectedProvider(e.target.value)}
                    >
                      {providerSpecs.map((p) => (
                        <option key={p.name}>{p.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="field-label">
                    Sync interval (minutes)
                    <input
                      type="number"
                      min={1}
                      className="input-field"
                      value={Number(cfg["interval"] ?? 15)}
                      onChange={(e) =>
                        setProviderField(
                          selectedProvider,
                          "interval",
                          Math.max(1, Number(e.target.value) || 15),
                        )
                      }
                    />
                  </label>
                  <Button
                    variant="outline"
                    onClick={() => {
                      const msg = `${selectedProvider}: manual sync not executed; backend unavailable`;
                      appendApiLog(msg);
                      toast.error(msg);
                    }}
                  >
                    <RefreshCw size={13} />
                    Sync now
                  </Button>
                  <p className="text-[11px] text-muted-foreground">Last successful sync: —</p>
                </div>
              </Panel>
            </>
          )}

          {tab === "Publishing Rules" && (
            <>
              <h2>Publishing rules</h2>
              <p className="description">
                Safety policies stored for future server-side publishing enforcement.
              </p>
              <Panel title="Safety & approval policies">
                <div className="panel-body space-y-3">
                  <label className="flex items-center gap-2 text-[12px]">
                    <input
                      type="checkbox"
                      checked={generalObj["approval"] !== false}
                      onChange={(e) => setGeneralField("approval", e.target.checked)}
                    />
                    Require approval before publishing
                  </label>
                  <label className="flex items-center gap-2 text-[12px]">
                    <input
                      type="checkbox"
                      checked={generalObj["duplicate"] !== false}
                      onChange={(e) => setGeneralField("duplicate", e.target.checked)}
                    />
                    Prevent duplicate publishing
                  </label>
                  <label className="flex items-center gap-2 text-[12px]">
                    <input
                      type="checkbox"
                      checked={generalObj["readonly"] !== false}
                      onChange={(e) => setGeneralField("readonly", e.target.checked)}
                    />
                    Read-only mode
                  </label>
                  <label className="flex items-center gap-2 text-[12px]">
                    <input
                      type="checkbox"
                      checked={emergencyStop}
                      onChange={(e) => setGeneralField("stop", e.target.checked)}
                    />
                    Emergency stop
                  </label>
                </div>
              </Panel>
            </>
          )}

          {tab === "Scheduler" && (
            <>
              <h2>Publishing worker & scheduler</h2>
              <p className="description">
                External worker endpoint configuration and shortcut to Automation dry checks.
              </p>
              <Panel title="Worker settings">
                <div className="panel-body space-y-4">
                  <label className="field-label">
                    Worker endpoint (future backend)
                    <input
                      className="input-field"
                      placeholder="https://worker.example.com/cron"
                      value={text(generalObj["worker"])}
                      onChange={(e) => setGeneralField("worker", e.target.value)}
                    />
                  </label>
                  <label className="field-label">
                    Check interval (minutes)
                    <input
                      type="number"
                      min={1}
                      className="input-field"
                      value={Number(generalObj["interval"] ?? 5)}
                      onChange={(e) =>
                        setGeneralField("interval", Math.max(1, Number(e.target.value) || 5))
                      }
                    />
                  </label>
                  <Button onClick={() => void navigate({ to: "/automation" })}>
                    Open Automation workspace
                  </Button>
                </div>
              </Panel>
            </>
          )}

          {tab === "Diagnostics" && (
            <>
              <h2>Diagnostics & integration log</h2>
              <p className="description">
                Inspect configuration checks without exposing credentials.
              </p>
              <Panel title="Checks & log">
                <div className="panel-body space-y-4">
                  <div className="flex gap-2 items-end">
                    <label className="field-label flex-1">
                      Platform
                      <select
                        className="input-field"
                        value={selectedProvider}
                        onChange={(e) => setSelectedProvider(e.target.value)}
                      >
                        {providerSpecs.map((p) => (
                          <option key={p.name}>{p.name}</option>
                        ))}
                      </select>
                    </label>
                    <Button onClick={() => checkProviderConfig(selectedProvider)}>
                      Check local configuration
                    </Button>
                  </div>
                  <div className="space-y-2 max-h-[300px] overflow-auto">
                    {apiLogs.length === 0 ? (
                      <p className="text-[11px] text-muted-foreground">No diagnostic checks yet.</p>
                    ) : (
                      apiLogs.map((l) => (
                        <div
                          key={l.id}
                          className="py-2 border-b last:border-b-0 text-[11px]"
                        >
                          <small className="text-muted-foreground block">
                            {new Date(text(l["time"])).toLocaleString()}
                          </small>
                          <span>{text(l["message"])}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </Panel>
            </>
          )}

          {tab === "Backup & Storage" && (
            <>
              <h2>Backup & Storage</h2>
              <p className="description">
                Export or restore the full XELIME workspace (xelime-full-v7) or API configuration
                with raw secrets automatically scrubbed.
              </p>
              <div className="space-y-5">
                <Panel title="Full workspace backup (xelime-full-v7)">
                  <div className="panel-body space-y-3">
                    <p className="text-[11px] text-muted-foreground">
                      Includes posts, linked assets/metrics/followers/relationships, blog
                      articles, accounts, and scrubbed API configuration. Compatible with the
                      original HTML application.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button onClick={backup}>
                        <Download />
                        Export workspace backup
                      </Button>
                      <label className="cursor-pointer">
                        <Button variant="outline" asChild>
                          <span>
                            <Upload />
                            Restore workspace JSON
                          </span>
                        </Button>
                        <input
                          hidden
                          type="file"
                          accept=".json"
                          onChange={(e) => void importFullBackup(e)}
                        />
                      </label>
                    </div>
                  </div>
                </Panel>

                <Panel title="API configuration backup">
                  <div className="panel-body space-y-3">
                    <p className="text-[11px] text-muted-foreground">
                      Exports local settings and vault references only.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" onClick={exportApiConfig}>
                        <Download />
                        Export API config
                      </Button>
                      <label className="cursor-pointer">
                        <Button variant="outline" asChild>
                          <span>
                            <Upload />
                            Import API config
                          </span>
                        </Button>
                        <input
                          hidden
                          type="file"
                          accept=".json"
                          onChange={(e) => void importApiConfig(e)}
                        />
                      </label>
                    </div>
                  </div>
                </Panel>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
