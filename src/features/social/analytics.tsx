import { useState } from "react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
  LineChart,
  Line,
} from "recharts";
import {
  Plus,
  Download,
  Info,
  Pencil,
  Trash2,
  Printer,
  TrendingUp,
  BarChart3,
  Users,
  MousePointerClick,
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
import {
  platforms,
  uid,
  latestMetrics,
  csv,
  download,
  rows,
  text,
  type Row,
} from "./model";
import { PageHeading, Panel, SocialIcon, Empty } from "./ui";

const todayISO = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });

function formatRate(interactions: number, impressions: number): string {
  if (!impressions) return "N/A";
  return `${((interactions / impressions) * 100).toFixed(2)}%`;
}

const demoPlatformRates = [
  { name: "Instagram", rate: 4.82, impressions: 640000 },
  { name: "TikTok", rate: 4.15, impressions: 520000 },
  { name: "YouTube", rate: 3.24, impressions: 390000 },
  { name: "X", rate: 2.41, impressions: 180000 },
  { name: "Facebook", rate: 1.85, impressions: 110000 },
];

export function AnalyticsWorkspace() {
  const { state, getRows, setRows } = useWorkspace();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [metricModal, setMetricModal] = useState<Row | null>(null);
  const [followerModal, setFollowerModal] = useState<Row | null>(null);

  const metrics = getRows("metrics");
  const followers = getRows("followers");
  const accounts = rows(state.accounts["accounts"]);

  const filtered = metrics.filter(
    (r) =>
      (!from || text(r["measured"]).slice(0, 10) >= from) &&
      (!to || text(r["measured"]).slice(0, 10) <= to),
  );
  const summary = latestMetrics(metrics, from, to);

  // Follower growth across accounts with at least 2 distinct snapshots in range
  let followerGrowth = 0;
  let validAccounts = 0;
  for (const a of accounts) {
    const ss = followers
      .filter((s) => text(s["accountId"]) === a.id && (!to || text(s["date"]) <= to))
      .sort((x, y) => text(x["date"]).localeCompare(text(y["date"])));
    const first = from
      ? ss.filter((s) => text(s["date"]) <= from).at(-1)
      : ss[0];
    const last = ss.at(-1);
    if (first && last && first.id !== last.id) {
      followerGrowth += Number(last["count"] || 0) - Number(first["count"] || 0);
      validAccounts++;
    }
  }

  // Pillar aggregation from deduplicated latest snapshots
  const pillarMap = new Map<
    string,
    { name: string; posts: number; impressions: number; interactions: number; clicks: number }
  >();
  for (const r of summary.data) {
    const key = text(r["pillar"]) || "Untagged";
    const cur = pillarMap.get(key) ?? {
      name: key,
      posts: 0,
      impressions: 0,
      interactions: 0,
      clicks: 0,
    };
    cur.posts += 1;
    cur.impressions += Number(r["impressions"] || 0);
    cur.interactions += Number(r["interactions"] || 0);
    cur.clicks += Number(r["clicks"] || 0);
    pillarMap.set(key, cur);
  }
  const pillarRows = [...pillarMap.values()].map((x) => ({
    ...x,
    rateNum: x.impressions ? Number(((x.interactions / x.impressions) * 100).toFixed(2)) : 0,
  }));

  // Follower timeline grouped by date
  const followerByDate = new Map<string, number>();
  for (const f of followers) {
    const d = text(f["date"]);
    if (!d || (from && d < from) || (to && d > to)) continue;
    followerByDate.set(d, (followerByDate.get(d) ?? 0) + Number(f["count"] || 0));
  }
  const followerSeries = [...followerByDate.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, total]) => ({ date, total }));

  const accountName = (id: unknown) => {
    const a = accounts.find((x) => x.id === text(id));
    return a ? `${text(a["platform"])} · @${text(a["handle"])}` : "Unassigned";
  };
  const postTitle = (id: unknown) =>
    state.posts.find((p) => p.id === text(id))?.title || "Missing post";

  const saveMetric = (form: Row) => {
    const postId = text(form["postId"]);
    const post = state.posts.find((p) => p.id === postId);
    if (!post) {
      toast.error("Select a post first.");
      return;
    }
    const posted = text(form["posted"]);
    const measured = text(form["measured"]);
    if (!posted || !measured || measured < posted) {
      toast.error("Enter valid posted and measured dates.");
      return;
    }
    const impressions = Number(form["impressions"]);
    const interactions = Number(form["interactions"]);
    const clicks = Number(form["clicks"]);
    if (
      [impressions, interactions, clicks].some((n) => !Number.isFinite(n) || n < 0)
    ) {
      toast.error("Enter non-negative numeric values.");
      return;
    }
    const record: Row = {
      ...form,
      id: form.id || uid(),
      postId,
      accountId: post.accountId || "",
      posted,
      measured,
      window: text(form["window"]) || "7 days",
      format: text(form["format"]) || "Post",
      pillar: text(form["pillar"]).trim() || post.tags[0] || "Untagged",
      impressions,
      interactions,
      clicks,
    };
    const next = form.id
      ? metrics.map((m) => (m.id === form.id ? record : m))
      : [...metrics, record];
    setRows("metrics", next);
    setMetricModal(null);
    toast.success("Measurement saved locally.");
  };

  const saveFollower = (form: Row) => {
    const accountId = text(form["accountId"]);
    const date = text(form["date"]);
    const count = Number(form["count"]);
    if (!accountId || !date || !Number.isFinite(count) || count < 0) {
      toast.error("Select an account, date, and valid follower count.");
      return;
    }
    const duplicate = followers.find(
      (f) =>
        text(f["accountId"]) === accountId &&
        text(f["date"]) === date &&
        f.id !== form.id,
    );
    if (duplicate) {
      toast.error("A snapshot already exists for this account and date.");
      return;
    }
    const record: Row = { id: form.id || uid(), accountId, date, count };
    const next = form.id
      ? followers.map((f) => (f.id === form.id ? record : f))
      : [...followers, record];
    setRows("followers", next);
    setFollowerModal(null);
    toast.success("Follower snapshot saved locally.");
  };

  const exportMeasurements = () => {
    download(
      "xelime-analytics-measurements.csv",
      csv([
        [
          "Post",
          "Account",
          "Posted",
          "Measured",
          "Window",
          "Format",
          "Pillar",
          "Impressions",
          "Interactions",
          "Rate",
          "Clicks",
        ],
        ...filtered.map((r) => [
          postTitle(r["postId"]),
          accountName(r["accountId"]),
          r["posted"],
          r["measured"],
          r["window"],
          r["format"],
          r["pillar"],
          r["impressions"],
          r["interactions"],
          formatRate(Number(r["interactions"] || 0), Number(r["impressions"] || 0)),
          r["clicks"],
        ]),
      ]),
      "text/csv",
    );
  };

  return (
    <>
      <PageHeading
        title="Analytics"
        subtitle="Collected post measurements, follower snapshots, and content pillar analysis."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={exportMeasurements}>
              <Download />
              Export CSV
            </Button>
            <Button
              size="sm"
              onClick={() =>
                setMetricModal({
                  id: "",
                  postId: state.posts[0]?.id ?? "",
                  posted: todayISO(),
                  measured: new Date().toISOString().slice(0, 16),
                  window: "7 days",
                  format: "Post",
                  pillar: "",
                  impressions: 0,
                  interactions: 0,
                  clicks: 0,
                })
              }
            >
              <Plus />
              Add measurement
            </Button>
          </>
        }
      />

      <div className="notice">
        <Info size={14} />
        <span>
          Manual measurements use the latest snapshot per post in the selected range (never summed
          repeatedly). Live platform APIs are not connected.
        </span>
      </div>

      <div className="panel p-4 mb-5 flex flex-wrap gap-3 items-end">
        <label className="field-label">
          From
          <input
            type="date"
            className="input-field w-auto"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label className="field-label">
          To
          <input
            type="date"
            className="input-field w-auto"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        {(from || to) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFrom("");
              setTo("");
            }}
          >
            Clear range
          </Button>
        )}
        <span className="ml-auto demo-label">
          <Info size={11} />
          {summary.data.length > 0
            ? `${summary.data.length} measured posts in range`
            : "No collected measurements yet — showing demo reference chart below"}
        </span>
      </div>

      <div className="kpi-grid">
        <section className="kpi">
          <div className="kpi-top">
            <span>Collected impressions</span>
            <span className="kpi-icon">
              <BarChart3 size={15} />
            </span>
          </div>
          <div className="kpi-value">
            {summary.data.length ? summary.impressions.toLocaleString() : "—"}
          </div>
          <div className="kpi-bottom">
            <span>{summary.data.length ? "Latest per post" : "Add measurements below"}</span>
          </div>
        </section>
        <section className="kpi">
          <div className="kpi-top">
            <span>Engagement rate</span>
            <span className="kpi-icon">
              <TrendingUp size={15} />
            </span>
          </div>
          <div className="kpi-value">
            {summary.data.length ? `${summary.rate.toFixed(2)}%` : "—"}
          </div>
          <div className="kpi-bottom">
            <span>
              {summary.data.length
                ? `${summary.interactions.toLocaleString()} interactions`
                : "Calculated from collected metrics"}
            </span>
          </div>
        </section>
        <section className="kpi">
          <div className="kpi-top">
            <span>Follower growth</span>
            <span className="kpi-icon">
              <Users size={15} />
            </span>
          </div>
          <div className="kpi-value">
            {validAccounts ? `${followerGrowth > 0 ? "+" : ""}${followerGrowth.toLocaleString()}` : "—"}
          </div>
          <div className="kpi-bottom">
            <span>
              {validAccounts
                ? `Across ${validAccounts} account${validAccounts > 1 ? "s" : ""}`
                : "Needs 2+ snapshots per account"}
            </span>
          </div>
        </section>
        <section className="kpi">
          <div className="kpi-top">
            <span>Collected clicks</span>
            <span className="kpi-icon">
              <MousePointerClick size={15} />
            </span>
          </div>
          <div className="kpi-value">
            {summary.data.length ? summary.clicks.toLocaleString() : "—"}
          </div>
          <div className="kpi-bottom">
            <span>{summary.data.length ? "Measured link & CTA clicks" : "No collected clicks"}</span>
          </div>
        </section>
      </div>

      <div className="chart-grid mb-5">
        <Panel
          title={pillarRows.length ? "Engagement by content pillar (collected)" : "Engagement by platform (demo baseline)"}
          action={
            <span className="demo-label">
              {pillarRows.length ? "Collected data" : "Demo benchmark"}
            </span>
          }
        >
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={pillarRows.length ? pillarRows : demoPlatformRates}
                margin={{ left: -18, right: 10, top: 12, bottom: 0 }}
              >
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                />
                <YAxis
                  tickFormatter={(v) => `${v}%`}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: 6,
                  }}
                  formatter={(v: number) => `${v}%`}
                />
                <Bar
                  name="Engagement %"
                  dataKey={pillarRows.length ? "rateNum" : "rate"}
                  fill={pillarRows.length ? "var(--primary)" : "var(--purple)"}
                  radius={[4, 4, 0, 0]}
                  barSize={26}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel
          title="Follower trajectory"
          action={
            <Button
              variant="ghost"
              size="sm"
              className="text-[10px]"
              onClick={() =>
                setFollowerModal({
                  id: "",
                  accountId: accounts[0]?.id ?? "",
                  date: todayISO(),
                  count: 0,
                })
              }
            >
              <Plus size={12} />
              Snapshot
            </Button>
          }
        >
          {followerSeries.length > 0 ? (
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={followerSeries} margin={{ left: -14, right: 10, top: 12, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 9 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 9 }}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: 6,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="total"
                    name="Followers"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Empty label="Add follower snapshots to plot growth over time" />
          )}
        </Panel>
      </div>

      <div className="space-y-5">
        <Panel title="Performance by content pillar">
          <div className="panel-body">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Pillar</th>
                    <th>Measured posts</th>
                    <th>Impressions</th>
                    <th>Interactions</th>
                    <th>Engagement rate</th>
                    <th>Clicks</th>
                  </tr>
                </thead>
                <tbody>
                  {pillarRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center text-muted-foreground">
                        No collected pillar measurements yet.
                      </td>
                    </tr>
                  ) : (
                    pillarRows.map((p) => (
                      <tr key={p.name}>
                        <td>
                          <strong>{p.name}</strong>
                        </td>
                        <td>{p.posts}</td>
                        <td>{p.impressions.toLocaleString()}</td>
                        <td>{p.interactions.toLocaleString()}</td>
                        <td>{formatRate(p.interactions, p.impressions)}</td>
                        <td>{p.clicks.toLocaleString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </Panel>

        <Panel
          title="Post measurements"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setMetricModal({
                  id: "",
                  postId: state.posts[0]?.id ?? "",
                  posted: todayISO(),
                  measured: new Date().toISOString().slice(0, 16),
                  window: "7 days",
                  format: "Post",
                  pillar: "",
                  impressions: 0,
                  interactions: 0,
                  clicks: 0,
                })
              }
            >
              <Plus size={12} />
              Measurement
            </Button>
          }
        >
          <div className="panel-body">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Post</th>
                    <th>Account</th>
                    <th>Measured</th>
                    <th>Window</th>
                    <th>Format</th>
                    <th>Pillar</th>
                    <th>Impressions</th>
                    <th>Interactions</th>
                    <th>Rate</th>
                    <th>Clicks</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="text-center text-muted-foreground">
                        No post measurements recorded yet.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <strong>{postTitle(r["postId"])}</strong>
                        </td>
                        <td>{accountName(r["accountId"])}</td>
                        <td>{text(r["measured"]).replace("T", " ")}</td>
                        <td>{text(r["window"])}</td>
                        <td>{text(r["format"])}</td>
                        <td>{text(r["pillar"])}</td>
                        <td>{Number(r["impressions"] || 0).toLocaleString()}</td>
                        <td>{Number(r["interactions"] || 0).toLocaleString()}</td>
                        <td>
                          {formatRate(
                            Number(r["interactions"] || 0),
                            Number(r["impressions"] || 0),
                          )}
                        </td>
                        <td>{Number(r["clicks"] || 0).toLocaleString()}</td>
                        <td>
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Edit measurement"
                              onClick={() => setMetricModal({ ...r })}
                            >
                              <Pencil size={13} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Delete measurement"
                              onClick={() => {
                                setRows(
                                  "metrics",
                                  metrics.filter((m) => m.id !== r.id),
                                );
                                toast.success("Measurement removed.");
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

        <Panel
          title="Follower snapshots"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setFollowerModal({
                  id: "",
                  accountId: accounts[0]?.id ?? "",
                  date: todayISO(),
                  count: 0,
                })
              }
            >
              <Plus size={12} />
              Snapshot
            </Button>
          }
        >
          <div className="panel-body">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Date</th>
                    <th>Followers</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {followers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="text-center text-muted-foreground">
                        No follower snapshots recorded yet.
                      </td>
                    </tr>
                  ) : (
                    followers.map((r) => (
                      <tr key={r.id}>
                        <td>{accountName(r["accountId"])}</td>
                        <td>{text(r["date"])}</td>
                        <td>{Number(r["count"] || 0).toLocaleString()}</td>
                        <td>
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Edit snapshot"
                              onClick={() => setFollowerModal({ ...r })}
                            >
                              <Pencil size={13} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Delete snapshot"
                              onClick={() => {
                                setRows(
                                  "followers",
                                  followers.filter((f) => f.id !== r.id),
                                );
                                toast.success("Snapshot removed.");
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
      </div>

      <Dialog open={!!metricModal} onOpenChange={(o) => !o && setMetricModal(null)}>
        <DialogContent>
          <DialogTitle>{metricModal?.id ? "Edit measurement" : "New post measurement"}</DialogTitle>
          <DialogDescription>Record manual analytics for a workspace post.</DialogDescription>
          {metricModal && (
            <div className="space-y-3">
              <label className="field-label">
                Linked post
                <select
                  className="input-field"
                  value={text(metricModal["postId"])}
                  onChange={(e) => setMetricModal({ ...metricModal, postId: e.target.value })}
                >
                  <option value="">Select post</option>
                  {state.posts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} · {p.platform}
                    </option>
                  ))}
                </select>
              </label>
              <div className="form-grid">
                <label className="field-label">
                  Date posted
                  <input
                    type="date"
                    className="input-field"
                    value={text(metricModal["posted"])}
                    onChange={(e) => setMetricModal({ ...metricModal, posted: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  Measured at
                  <input
                    type="datetime-local"
                    className="input-field"
                    value={text(metricModal["measured"]).slice(0, 16)}
                    onChange={(e) => setMetricModal({ ...metricModal, measured: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  Measurement window
                  <select
                    className="input-field"
                    value={text(metricModal["window"])}
                    onChange={(e) => setMetricModal({ ...metricModal, window: e.target.value })}
                  >
                    {["24 hours", "7 days", "30 days", "Lifetime", "Other"].map((w) => (
                      <option key={w}>{w}</option>
                    ))}
                  </select>
                </label>
                <label className="field-label">
                  Format
                  <select
                    className="input-field"
                    value={text(metricModal["format"])}
                    onChange={(e) => setMetricModal({ ...metricModal, format: e.target.value })}
                  >
                    {["Post", "Story", "Reel", "Short", "Thread", "Video"].map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </label>
                <label className="field-label">
                  Pillar
                  <input
                    className="input-field"
                    placeholder="Defaults to post tag"
                    value={text(metricModal["pillar"])}
                    onChange={(e) => setMetricModal({ ...metricModal, pillar: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  Impressions
                  <input
                    type="number"
                    min={0}
                    className="input-field"
                    value={Number(metricModal["impressions"] || 0)}
                    onChange={(e) =>
                      setMetricModal({ ...metricModal, impressions: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="field-label">
                  Interactions
                  <input
                    type="number"
                    min={0}
                    className="input-field"
                    value={Number(metricModal["interactions"] || 0)}
                    onChange={(e) =>
                      setMetricModal({ ...metricModal, interactions: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="field-label">
                  Clicks
                  <input
                    type="number"
                    min={0}
                    className="input-field"
                    value={Number(metricModal["clicks"] || 0)}
                    onChange={(e) =>
                      setMetricModal({ ...metricModal, clicks: Number(e.target.value) })
                    }
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setMetricModal(null)}>
                  Cancel
                </Button>
                <Button onClick={() => saveMetric(metricModal)}>Save measurement</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!followerModal} onOpenChange={(o) => !o && setFollowerModal(null)}>
        <DialogContent>
          <DialogTitle>
            {followerModal?.id ? "Edit follower snapshot" : "New follower snapshot"}
          </DialogTitle>
          <DialogDescription>Track follower count for a workspace account.</DialogDescription>
          {followerModal && (
            <div className="space-y-3">
              <label className="field-label">
                Account
                <select
                  className="input-field"
                  value={text(followerModal["accountId"])}
                  onChange={(e) =>
                    setFollowerModal({ ...followerModal, accountId: e.target.value })
                  }
                >
                  <option value="">Select account</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {text(a["platform"])} · @{text(a["handle"])}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                Snapshot date
                <input
                  type="date"
                  className="input-field"
                  value={text(followerModal["date"])}
                  onChange={(e) => setFollowerModal({ ...followerModal, date: e.target.value })}
                />
              </label>
              <label className="field-label">
                Follower count
                <input
                  type="number"
                  min={0}
                  className="input-field"
                  value={Number(followerModal["count"] || 0)}
                  onChange={(e) =>
                    setFollowerModal({ ...followerModal, count: Number(e.target.value) })
                  }
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setFollowerModal(null)}>
                  Cancel
                </Button>
                <Button onClick={() => saveFollower(followerModal)}>Save snapshot</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function ReportsWorkspace() {
  const { state, update, getRows } = useWorkspace();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const metrics = getRows("metrics");
  const summary = latestMetrics(metrics, from, to);

  const reportMonth = text(state.workspace["reportMonth"]) || "2026-12";
  const followerChange = text(state.workspace["followerChange"]);
  const nextExperiment = text(state.workspace["nextExperiment"]);
  const reportNotes = text(state.workspace["reportNotes"]);

  const setWsField = (key: string, value: string) =>
    update((s) => ({ ...s, workspace: { ...s.workspace, [key]: value } }));

  const topPosts = [...summary.data]
    .sort((a, b) => Number(b["impressions"] || 0) - Number(a["impressions"] || 0))
    .slice(0, 10);

  const exportReportCSV = () => {
    download(
      `xelime-report-${reportMonth}.csv`,
      csv([
        ["Report Month", reportMonth],
        ["Follower Change", followerChange],
        ["Impressions", summary.impressions],
        ["Interactions", summary.interactions],
        ["Engagement Rate", `${summary.rate.toFixed(2)}%`],
        ["Clicks", summary.clicks],
        [],
        ["Top Post", "Pillar", "Format", "Impressions", "Interactions", "Clicks"],
        ...topPosts.map((r) => [
          state.posts.find((p) => p.id === text(r["postId"]))?.title ?? text(r["postId"]),
          r["pillar"],
          r["format"],
          r["impressions"],
          r["interactions"],
          r["clicks"],
        ]),
      ]),
      "text/csv",
    );
  };

  const exportReportJSON = () => {
    download(
      `xelime-report-${reportMonth}.json`,
      JSON.stringify(
        {
          reportMonth,
          range: { from: from || null, to: to || null },
          summary: {
            impressions: summary.impressions,
            interactions: summary.interactions,
            engagementRate: summary.rate,
            clicks: summary.clicks,
            followerChange,
          },
          nextExperiment,
          reportNotes,
          topPosts,
        },
        null,
        2,
      ),
    );
  };

  return (
    <>
      <PageHeading
        title="Reports"
        subtitle="Monthly performance review, top content, follower delta, and next experiment."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer />
              Print summary
            </Button>
            <Button variant="outline" size="sm" onClick={exportReportJSON}>
              <Download />
              Export JSON
            </Button>
            <Button size="sm" onClick={exportReportCSV}>
              <Download />
              Export CSV
            </Button>
          </>
        }
      />

      <div className="notice">
        <Info size={14} />
        <span>
          Report values summarize your collected local measurements and workspace notes. No external
          platform analytics are fetched.
        </span>
      </div>

      <div className="panel p-4 mb-5 flex flex-wrap gap-4 items-end">
        <label className="field-label">
          Report month
          <input
            type="month"
            className="input-field w-auto"
            value={reportMonth}
            onChange={(e) => setWsField("reportMonth", e.target.value)}
          />
        </label>
        <label className="field-label">
          Filter from
          <input
            type="date"
            className="input-field w-auto"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label className="field-label">
          Filter to
          <input
            type="date"
            className="input-field w-auto"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
      </div>

      <div className="kpi-grid">
        <section className="kpi">
          <div className="kpi-top">
            <span>Total posts planned</span>
          </div>
          <div className="kpi-value">{state.posts.length}</div>
          <div className="kpi-bottom">
            <span>{state.posts.filter((p) => p.status === "Scheduled").length} scheduled</span>
          </div>
        </section>
        <section className="kpi">
          <div className="kpi-top">
            <span>Measured impressions</span>
          </div>
          <div className="kpi-value">
            {summary.data.length ? summary.impressions.toLocaleString() : "—"}
          </div>
          <div className="kpi-bottom">
            <span>{summary.data.length} measured posts</span>
          </div>
        </section>
        <section className="kpi">
          <div className="kpi-top">
            <span>Engagement rate</span>
          </div>
          <div className="kpi-value">
            {summary.data.length ? `${summary.rate.toFixed(2)}%` : "—"}
          </div>
          <div className="kpi-bottom">
            <span>{summary.interactions.toLocaleString()} interactions</span>
          </div>
        </section>
        <section className="kpi">
          <div className="kpi-top">
            <span>Platforms tracked</span>
          </div>
          <div className="kpi-value">
            {new Set(state.posts.map((p) => p.platform)).size} / {platforms.length}
          </div>
          <div className="kpi-bottom">
            <span>Across local queue</span>
          </div>
        </section>
      </div>

      <div className="composer-split">
        <Panel title="Monthly editorial review">
          <div className="panel-body space-y-4">
            <label className="field-label">
              Follower change summary
              <input
                className="input-field"
                placeholder="e.g. +1,420 across Instagram & YouTube"
                value={followerChange}
                onChange={(e) => setWsField("followerChange", e.target.value)}
              />
            </label>
            <label className="field-label">
              One thing to try next month
              <textarea
                className="input-field"
                placeholder="Hypothesis or content experiment for next cycle..."
                value={nextExperiment}
                onChange={(e) => setWsField("nextExperiment", e.target.value)}
              />
            </label>
            <label className="field-label">
              Executive summary notes
              <textarea
                className="input-field"
                placeholder="Key wins, bottlenecks, and audience takeaways..."
                value={reportNotes}
                onChange={(e) => setWsField("reportNotes", e.target.value)}
              />
            </label>
          </div>
        </Panel>

        <Panel title="Top-performing content">
          <div className="panel-body">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Post</th>
                    <th>Platform</th>
                    <th>Pillar</th>
                    <th>Impressions</th>
                    <th>Rate</th>
                    <th>Clicks</th>
                  </tr>
                </thead>
                <tbody>
                  {topPosts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center text-muted-foreground">
                        Add post measurements in Analytics to populate top-performing posts.
                      </td>
                    </tr>
                  ) : (
                    topPosts.map((r) => {
                      const post = state.posts.find((p) => p.id === text(r["postId"]));
                      return (
                        <tr key={r.id}>
                          <td>
                            <strong>{post?.title ?? "Missing post"}</strong>
                          </td>
                          <td>
                            <div className="flex items-center gap-2">
                              <SocialIcon platform={post?.platform ?? "Instagram"} small />
                              {post?.platform ?? "—"}
                            </div>
                          </td>
                          <td>{text(r["pillar"])}</td>
                          <td>{Number(r["impressions"] || 0).toLocaleString()}</td>
                          <td>
                            {formatRate(
                              Number(r["interactions"] || 0),
                              Number(r["impressions"] || 0),
                            )}
                          </td>
                          <td>{Number(r["clicks"] || 0).toLocaleString()}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </Panel>
      </div>
    </>
  );
}
