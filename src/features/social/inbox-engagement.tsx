import { useState } from "react";
import {
  Plus,
  Send,
  Save,
  CheckCircle2,
  Trash2,
  Info,
  MessageSquare,
  CalendarClock,
  Kanban,
  Table as TableIcon,
  Pencil,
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
import { platforms, uid, rows, object, text, type Row } from "./model";
import { executeIntegration } from "./integrations";
import { PageHeading, Panel, SocialIcon, Empty } from "./ui";

interface InboxItem {
  id: string;
  type: "Reply" | "Mention" | "DM";
  platform: string;
  sender: string;
  message: string;
  reply: string;
  status: "Open" | "Drafted" | "Resolved";
  updatedAt: string;
}

function normalizeInbox(raw: unknown): InboxItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item, i) => {
    if (Array.isArray(item)) {
      const t = text(item[0]).toLowerCase();
      const type: InboxItem["type"] = t.includes("dm")
        ? "DM"
        : t.includes("mention")
          ? "Mention"
          : "Reply";
      const st = text(item[5]).toLowerCase();
      const status: InboxItem["status"] = st.includes("resolv") || st.includes("done")
        ? "Resolved"
        : text(item[4])
          ? "Drafted"
          : "Open";
      return {
        id: `legacy-inbox-${i}`,
        type,
        platform: text(item[1]) || "Instagram",
        sender: text(item[2]) || "Unknown",
        message: text(item[3]),
        reply: text(item[4]),
        status,
        updatedAt: new Date().toISOString(),
      };
    }
    const o = object(item);
    return {
      id: text(o["id"]) || `inbox-${i}`,
      type: (text(o["type"]) as InboxItem["type"]) || "Reply",
      platform: text(o["platform"]) || "Instagram",
      sender: text(o["sender"]) || "Unknown",
      message: text(o["message"]),
      reply: text(o["reply"]),
      status: (text(o["status"]) as InboxItem["status"]) || "Open",
      updatedAt: text(o["updatedAt"]) || new Date().toISOString(),
    };
  });
}

export function InboxWorkspace() {
  const { state, update } = useWorkspace();
  const items = normalizeInbox(state.workspace["inbox"]);

  const [category, setCategory] = useState<string>("All");
  const [platformFilter, setPlatformFilter] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>(items[0]?.id ?? "");
  const [replyDraft, setReplyDraft] = useState<string>(items[0]?.reply ?? "");
  const [newOpen, setNewOpen] = useState(false);
  const [newForm, setNewForm] = useState<Omit<InboxItem, "id" | "updatedAt">>({
    type: "Reply",
    platform: "Instagram",
    sender: "",
    message: "",
    reply: "",
    status: "Open",
  });

  const setInbox = (next: InboxItem[]) => {
    update((s) => ({
      ...s,
      workspace: { ...s.workspace, inbox: next },
    }));
  };

  const filtered = items.filter((item) => {
    if (category === "Replies" && item.type !== "Reply") return false;
    if (category === "Mentions" && item.type !== "Mention") return false;
    if (category === "Direct Messages" && item.type !== "DM") return false;
    if (category === "Needs reply" && item.status === "Resolved") return false;
    if (category === "Resolved" && item.status !== "Resolved") return false;
    if (platformFilter !== "All" && item.platform !== platformFilter) return false;
    if (
      search &&
      ![item.sender, item.message, item.platform].join(" ").toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const active = items.find((i) => i.id === selectedId) ?? filtered[0] ?? null;

  const selectItem = (item: InboxItem) => {
    setSelectedId(item.id);
    setReplyDraft(item.reply);
  };

  const saveReply = (markResolved = false) => {
    if (!active) return;
    const next = items.map((i) =>
      i.id === active.id
        ? {
            ...i,
            reply: replyDraft,
            status: markResolved ? ("Resolved" as const) : replyDraft.trim() ? ("Drafted" as const) : i.status,
            updatedAt: new Date().toISOString(),
          }
        : i,
    );
    setInbox(next);
    toast.success(markResolved ? "Marked resolved locally." : "Draft reply saved locally.");
  };

  const sendReply = async () => {
    if (!active) return;
    if (!replyDraft.trim()) {
      toast.error("Write a reply first.");
      return;
    }
    saveReply(false);
    const res = await executeIntegration(active.platform, "Send reply");
    toast.error(res.message);
  };

  const addConversation = () => {
    if (!newForm.sender.trim() || !newForm.message.trim()) {
      toast.error("Enter sender and message text.");
      return;
    }
    const created: InboxItem = {
      ...newForm,
      id: uid(),
      sender: newForm.sender.trim(),
      message: newForm.message.trim(),
      updatedAt: new Date().toISOString(),
    };
    setInbox([created, ...items]);
    setSelectedId(created.id);
    setReplyDraft(created.reply);
    setNewOpen(false);
    setNewForm({
      type: "Reply",
      platform: "Instagram",
      sender: "",
      message: "",
      reply: "",
      status: "Open",
    });
    toast.success("Message added to local inbox.");
  };

  const categories = [
    { name: "All", count: items.length },
    { name: "Needs reply", count: items.filter((i) => i.status !== "Resolved").length },
    { name: "Replies", count: items.filter((i) => i.type === "Reply").length },
    { name: "Mentions", count: items.filter((i) => i.type === "Mention").length },
    { name: "Direct Messages", count: items.filter((i) => i.type === "DM").length },
    { name: "Resolved", count: items.filter((i) => i.status === "Resolved").length },
  ];

  return (
    <>
      <PageHeading
        title="Inbox & Comments"
        subtitle="Daily 15-minute triage for replies, mentions, and direct messages."
        actions={
          <Button size="sm" onClick={() => setNewOpen(true)}>
            <Plus />
            Log message
          </Button>
        }
      />

      <div className="notice">
        <Info size={14} />
        <span>
          Local inbox triage. Replies are saved as local drafts until a platform messaging API is
          connected.
        </span>
      </div>

      <div className="inbox-layout">
        <aside className="inbox-categories">
          <div className="nav-label px-0">Folders</div>
          {categories.map((c) => (
            <Button
              key={c.name}
              variant={category === c.name ? "secondary" : "ghost"}
              size="sm"
              className="justify-between text-[11px]"
              onClick={() => setCategory(c.name)}
            >
              <span>{c.name}</span>
              <span className="count">{c.count}</span>
            </Button>
          ))}
          <div className="nav-label px-0 pt-4">Channel</div>
          <select
            className="input-field"
            aria-label="Filter inbox platform"
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
          >
            {["All", ...platforms].map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </aside>

        <section className="inbox-list space-y-3">
          <input
            className="input-field"
            placeholder="Search sender or text…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="space-y-1">
            {filtered.length === 0 ? (
              <Empty label="No messages in this folder" />
            ) : (
              filtered.map((item) => (
                <button
                  key={item.id}
                  onClick={() => selectItem(item)}
                  className={`w-full text-left p-3 rounded-md border transition-colors ${
                    active?.id === item.id
                      ? "bg-secondary border-primary"
                      : "bg-card border-transparent hover:bg-secondary/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="flex items-center gap-2 text-[11px] font-medium truncate">
                      <SocialIcon platform={item.platform} small />
                      {item.sender}
                    </span>
                    <span className="badge-status">{item.status}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground line-clamp-2">{item.message}</p>
                </button>
              ))
            )}
          </div>
        </section>

        <section className="inbox-detail">
          {!active ? (
            <Empty
              label="Select a conversation or log an incoming comment/DM to draft a reply."
              action={
                <Button size="sm" onClick={() => setNewOpen(true)}>
                  <Plus />
                  Log message
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <SocialIcon platform={active.platform} />
                    <span className="text-[11px] text-muted-foreground">
                      {active.platform} · {active.type}
                    </span>
                    <span className="badge-status">{active.status}</span>
                  </div>
                  <h2>{active.sender}</h2>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => saveReply(active.status !== "Resolved")}>
                    <CheckCircle2 size={13} />
                    {active.status === "Resolved" ? "Reopen" : "Mark resolved"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Delete conversation"
                    onClick={() => {
                      const next = items.filter((i) => i.id !== active.id);
                      setInbox(next);
                      setSelectedId(next[0]?.id ?? "");
                      setReplyDraft(next[0]?.reply ?? "");
                      toast.success("Message removed.");
                    }}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </div>

              <div className="message-bubble">
                <p className="text-[12px]">{active.message}</p>
                <small className="block text-[10px] text-muted-foreground mt-2">
                  Recorded {new Date(active.updatedAt).toLocaleString()}
                </small>
              </div>

              <label className="field-label">
                Draft reply
                <textarea
                  className="input-field min-h-[130px]"
                  placeholder="Write your reply..."
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                />
              </label>

              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => saveReply(false)}>
                  <Save />
                  Save draft reply
                </Button>
                <Button onClick={() => void sendReply()}>
                  <Send />
                  Send reply · not connected
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent>
          <DialogTitle>Log incoming message</DialogTitle>
          <DialogDescription>Add a reply, mention, or DM to your local triage queue.</DialogDescription>
          <div className="space-y-3">
            <div className="form-grid">
              <label className="field-label">
                Type
                <select
                  className="input-field"
                  value={newForm.type}
                  onChange={(e) =>
                    setNewForm({ ...newForm, type: e.target.value as InboxItem["type"] })
                  }
                >
                  <option value="Reply">Reply</option>
                  <option value="Mention">Mention</option>
                  <option value="DM">DM</option>
                </select>
              </label>
              <label className="field-label">
                Platform
                <select
                  className="input-field"
                  value={newForm.platform}
                  onChange={(e) => setNewForm({ ...newForm, platform: e.target.value })}
                >
                  {platforms.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field-label">
              Sender handle / name
              <input
                className="input-field"
                placeholder="@creator"
                value={newForm.sender}
                onChange={(e) => setNewForm({ ...newForm, sender: e.target.value })}
              />
            </label>
            <label className="field-label">
              Message
              <textarea
                className="input-field"
                placeholder="Incoming comment or DM text..."
                value={newForm.message}
                onChange={(e) => setNewForm({ ...newForm, message: e.target.value })}
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setNewOpen(false)}>
                Cancel
              </Button>
              <Button onClick={addConversation}>Add to inbox</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

const todayDate = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });

export function EngagementWorkspace() {
  const { state, getRows, setRows } = useWorkspace();
  const relationships = getRows("relationships");
  const accounts = rows(state.accounts["accounts"]);

  const [view, setView] = useState<"Table" | "Kanban" | "Timeline">("Table");
  const [filter, setFilter] = useState("All");
  const [editing, setEditing] = useState<Row | null>(null);

  const today = todayDate();
  const filtered = relationships
    .filter((r) => {
      const status = text(r["status"]) || "To reply";
      const due = text(r["due"]);
      if (filter === "Due today") return status !== "Done" && Boolean(due) && due <= today;
      if (filter !== "All") return status === filter;
      return true;
    })
    .sort((a, b) => (text(a["due"]) || "9999").localeCompare(text(b["due"]) || "9999"));

  const accountName = (id: unknown) => {
    const a = accounts.find((x) => x.id === text(id));
    return a ? `${text(a["platform"])} · @${text(a["handle"])}` : "Unassigned";
  };

  const openNew = () =>
    setEditing({
      id: "",
      accountId: accounts[0]?.id ?? "",
      person: "",
      url: "",
      topic: "",
      status: "To reply",
      due: today,
      action: "",
      outcome: "",
      last: new Date().toISOString(),
    });

  const saveRelationship = () => {
    if (!editing) return;
    if (!text(editing["person"]).trim()) {
      toast.error("Enter a person or community.");
      return;
    }
    const record: Row = {
      ...editing,
      id: editing.id || uid(),
      person: text(editing["person"]).trim(),
      status: text(editing["status"]) || "To reply",
      last: new Date().toISOString(),
    };
    const next = editing.id
      ? relationships.map((r) => (r.id === editing.id ? record : r))
      : [...relationships, record];
    setRows("relationships", next);
    setEditing(null);
    toast.success("Relationship saved locally.");
  };

  const moveStatus = (id: string, status: string) => {
    setRows(
      "relationships",
      relationships.map((r) =>
        r.id === id ? { ...r, status, last: new Date().toISOString() } : r,
      ),
    );
  };

  const dueCount = relationships.filter(
    (r) => text(r["status"]) !== "Done" && text(r["due"]) && text(r["due"]) <= today,
  ).length;

  return (
    <>
      <PageHeading
        title="Engagement"
        subtitle="Community outreach, creator relationships, next actions, and outcomes."
        actions={
          <Button size="sm" onClick={openNew}>
            <Plus />
            Add relationship
          </Button>
        }
      />

      <div className="kpi-grid">
        {(["To reply", "Waiting", "Done"] as const).map((status) => (
          <section className="kpi" key={status}>
            <div className="kpi-top">
              <span>{status}</span>
            </div>
            <div className="kpi-value">
              {relationships.filter((r) => (text(r["status"]) || "To reply") === status).length}
            </div>
          </section>
        ))}
        <section className="kpi">
          <div className="kpi-top">
            <span>Due / overdue</span>
          </div>
          <div className="kpi-value">{dueCount}</div>
        </section>
      </div>

      <div className="workspace-toolbar">
        <div className="flex gap-2 items-center">
          <select
            className="input-field w-auto"
            aria-label="Filter engagement status"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            {["All", "Due today", "To reply", "Waiting", "Done"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="segmented">
          <Button
            variant="ghost"
            size="sm"
            className={view === "Table" ? "active" : ""}
            onClick={() => setView("Table")}
          >
            <TableIcon size={13} />
            Table
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className={view === "Kanban" ? "active" : ""}
            onClick={() => setView("Kanban")}
          >
            <Kanban size={13} />
            Kanban
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className={view === "Timeline" ? "active" : ""}
            onClick={() => setView("Timeline")}
          >
            <CalendarClock size={13} />
            Timeline
          </Button>
        </div>
      </div>

      {view === "Table" && (
        <Panel title="Relationship tracker">
          <div className="panel-body">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Person / community</th>
                    <th>Your account</th>
                    <th>Topic</th>
                    <th>Status</th>
                    <th>Due date</th>
                    <th>Next action</th>
                    <th>Outcome</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center text-muted-foreground">
                        No relationship records yet.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <strong>{text(r["person"])}</strong>
                          {text(r["url"]) && (
                            <div className="text-[10px] text-muted-foreground truncate max-w-[180px]">
                              {text(r["url"])}
                            </div>
                          )}
                        </td>
                        <td>{accountName(r["accountId"])}</td>
                        <td>{text(r["topic"]) || "—"}</td>
                        <td>
                          <span className="badge-status">{text(r["status"]) || "To reply"}</span>
                        </td>
                        <td>{text(r["due"]) || "—"}</td>
                        <td>{text(r["action"]) || "—"}</td>
                        <td>{text(r["outcome"]) || "—"}</td>
                        <td>
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Edit relationship"
                              onClick={() => setEditing({ ...r })}
                            >
                              <Pencil size={13} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Delete relationship"
                              onClick={() => {
                                setRows(
                                  "relationships",
                                  relationships.filter((x) => x.id !== r.id),
                                );
                                toast.success("Relationship removed.");
                              }}
                            >
                              <Trash2 size={13} />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </Panel>
      )}

      {view === "Kanban" && (
        <div className="kanban">
          {(["To reply", "Waiting", "Done"] as const).map((col) => {
            const colItems = filtered.filter((r) => (text(r["status"]) || "To reply") === col);
            return (
              <div className="kanban-column" key={col}>
                <h3>
                  {col} <span className="count">{colItems.length}</span>
                </h3>
                {colItems.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground">No items in {col}.</p>
                ) : (
                  colItems.map((r) => (
                    <div className="kanban-item" key={r.id}>
                      <div className="flex justify-between items-start gap-2">
                        <strong>{text(r["person"])}</strong>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          aria-label="Edit card"
                          onClick={() => setEditing({ ...r })}
                        >
                          <Pencil size={12} />
                        </Button>
                      </div>
                      <p>{text(r["action"]) || text(r["topic"]) || "No next action"}</p>
                      <div className="flex items-center justify-between text-[10px] text-muted-foreground mt-2">
                        <span>Due: {text(r["due"]) || "—"}</span>
                        <select
                          aria-label="Move status"
                          className="input-field w-auto py-1 px-2 text-[10px]"
                          value={text(r["status"]) || "To reply"}
                          onChange={(e) => moveStatus(r.id, e.target.value)}
                        >
                          <option>To reply</option>
                          <option>Waiting</option>
                          <option>Done</option>
                        </select>
                      </div>
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      )}

      {view === "Timeline" && (
        <Panel title="Activity timeline">
          <div className="panel-body space-y-3">
            {filtered.length === 0 ? (
              <Empty label="No relationship activity scheduled" />
            ) : (
              filtered.map((r) => (
                <div
                  key={r.id}
                  className="flex items-start justify-between gap-4 py-3 border-b last:border-b-0"
                >
                  <div className="flex items-start gap-3">
                    <span className="kpi-icon mt-0.5">
                      <MessageSquare size={14} />
                    </span>
                    <div>
                      <strong className="text-[12px] block">
                        {text(r["person"])} · {text(r["topic"]) || "General outreach"}
                      </strong>
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Next: {text(r["action"]) || "—"} · Account: {accountName(r["accountId"])}
                      </p>
                      {text(r["outcome"]) && (
                        <p className="text-[11px] text-muted-foreground mt-1">
                          Outcome: {text(r["outcome"])}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="badge-status">{text(r["status"]) || "To reply"}</span>
                    <div className="text-[10px] text-muted-foreground mt-1">
                      Due {text(r["due"]) || "—"}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Panel>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogTitle>{editing?.id ? "Edit relationship" : "New relationship"}</DialogTitle>
          <DialogDescription>Track community outreach and follow-up actions.</DialogDescription>
          {editing && (
            <div className="space-y-3">
              <div className="form-grid">
                <label className="field-label">
                  Your account
                  <select
                    className="input-field"
                    value={text(editing["accountId"])}
                    onChange={(e) => setEditing({ ...editing, accountId: e.target.value })}
                  >
                    <option value="">Unassigned</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {text(a["platform"])} · @{text(a["handle"])}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field-label">
                  Status
                  <select
                    className="input-field"
                    value={text(editing["status"]) || "To reply"}
                    onChange={(e) => setEditing({ ...editing, status: e.target.value })}
                  >
                    <option>To reply</option>
                    <option>Waiting</option>
                    <option>Done</option>
                  </select>
                </label>
                <label className="field-label">
                  Person / handle / community
                  <input
                    className="input-field"
                    value={text(editing["person"])}
                    onChange={(e) => setEditing({ ...editing, person: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  Topic / pillar
                  <input
                    className="input-field"
                    value={text(editing["topic"])}
                    onChange={(e) => setEditing({ ...editing, topic: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  Thread URL
                  <input
                    className="input-field"
                    value={text(editing["url"])}
                    onChange={(e) => setEditing({ ...editing, url: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  Next action date
                  <input
                    type="date"
                    className="input-field"
                    value={text(editing["due"])}
                    onChange={(e) => setEditing({ ...editing, due: e.target.value })}
                  />
                </label>
              </div>
              <label className="field-label">
                Next action
                <input
                  className="input-field"
                  value={text(editing["action"])}
                  onChange={(e) => setEditing({ ...editing, action: e.target.value })}
                />
              </label>
              <label className="field-label">
                Outcome
                <input
                  className="input-field"
                  value={text(editing["outcome"])}
                  onChange={(e) => setEditing({ ...editing, outcome: e.target.value })}
                />
              </label>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button onClick={saveRelationship}>Save record</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
