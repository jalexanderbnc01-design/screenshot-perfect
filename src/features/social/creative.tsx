import { useState, type ChangeEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Sparkles,
  Info,
  Plus,
  Download,
  Upload,
  Eye,
  Pencil,
  Trash2,
  Save,
  Copy,
  Kanban,
  Table as TableIcon,
  FileText,
  Send,
  ArrowRight,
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
import { platforms, uid, object, text, download } from "./model";
import { executeIntegration } from "./integrations";
import { PageHeading, Panel, SocialIcon, Empty } from "./ui";

// ---------------- AI Assistant ----------------

export function AIAssistantWorkspace() {
  const { update } = useWorkspace();
  const navigate = useNavigate();
  const [source, setSource] = useState("");
  const [output, setOutput] = useState("");
  const [targetPlatform, setTargetPlatform] = useState("X");
  const [mode, setMode] = useState<
    "Caption" | "Ideas" | "Thread" | "Hooks" | "Adapt" | "Article" | "Campaign"
  >("Caption");

  const runLocalTool = (
    selectedMode: "Caption" | "Ideas" | "Thread" | "Hooks" | "Adapt" | "Article" | "Campaign",
  ) => {
    setMode(selectedMode);
    const trimmed = source.trim();
    if (!trimmed) {
      toast.error("Enter source notes or a project update first.");
      return;
    }
    if (selectedMode === "Thread") {
      setOutput(
        `1/3 ${trimmed}\n\n2/3 Design & engineering process: [add technical detail]\n\n3/3 Next milestone: [add takeaway or CTA]`,
      );
    } else if (selectedMode === "Hooks") {
      setOutput(
        `Option A: What changed in this iteration?\nOption B: Behind the design — ${trimmed}\nOption C: Three details we refined while building ${trimmed.slice(0, 48)}`,
      );
    } else if (selectedMode === "Ideas") {
      setOutput(
        `1. Behind-the-scenes breakdown: ${trimmed}\n2. Before / after comparison carousel\n3. 30-second studio walkthrough clip\n4. Open community question on trade-offs`,
      );
    } else if (selectedMode === "Adapt") {
      const limit =
        targetPlatform === "X"
          ? "280 chars"
          : targetPlatform === "Instagram"
            ? "2,200 chars"
            : "standard post";
      setOutput(
        `[${targetPlatform} draft · ${limit}]\n\n${trimmed}\n\n#Design #XELIME`,
      );
    } else if (selectedMode === "Article") {
      setOutput(
        `# ${trimmed.slice(0, 70)}\n\n## Context\n${trimmed}\n\n## Key decisions\n- [Decision 1]\n- [Decision 2]\n\n## What comes next\n[Next step]`,
      );
    } else if (selectedMode === "Campaign") {
      setOutput(
        `Campaign Brief: ${trimmed.slice(0, 60)}\nGoal: Audience education & project updates\nCadence: 3 posts / week across Instagram, YouTube, X\nPillars: Design, Process, Release`,
      );
    } else {
      setOutput(`${trimmed}\n\nFrom concept to creation — built at XELIME Studio. #Design #XELIME`);
    }
  };

  const saveAsDraft = () => {
    const clean = output.trim();
    if (!clean) {
      toast.error("Generate or write output content first.");
      return;
    }
    const id = uid();
    update((s) => ({
      ...s,
      posts: [
        ...s.posts,
        {
          id,
          title: clean.slice(0, 80),
          caption: clean,
          platform: targetPlatform,
          status: "Drafts",
          date: null,
          tags: ["AI Draft"],
          assetIds: [],
          accountId: null,
        },
      ],
    }));
    toast.success("Saved as local draft.");
    void navigate({ to: "/publish", search: { post: id } });
  };

  const charCount = Array.from(output).length;
  const wordCount = output.trim() ? output.trim().split(/\s+/).length : 0;
  const hashtagCount = (output.match(/#[a-zA-Z0-9_]+/g) ?? []).length;

  return (
    <>
      <PageHeading
        title="AI Assistant"
        subtitle="Brainstorming, caption drafting, platform adaptation, and campaign outlines."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              void executeIntegration("AI Gateway", "Model completion").then((r) =>
                toast.error(r.message),
              )
            }
          >
            <Sparkles size={13} />
            AI service · not connected
          </Button>
        }
      />

      <div className="notice">
        <Info size={14} />
        <span>
          <strong>AI not connected</strong> — Tools below run deterministic local text structuring
          and formatting in your browser without external model calls.
        </span>
      </div>

      <div className="composer-split">
        <Panel title="Prompt & source material">
          <div className="panel-body space-y-4">
            <label className="field-label">
              Target platform
              <select
                className="input-field"
                value={targetPlatform}
                onChange={(e) => setTargetPlatform(e.target.value)}
              >
                {platforms.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <label className="field-label">
              Project update, notes, or idea
              <textarea
                className="input-field min-h-[170px]"
                placeholder="Describe what you're building, testing, or releasing..."
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["Caption", "First draft"],
                  ["Ideas", "Brainstorm ideas"],
                  ["Adapt", "Adapt for platform"],
                  ["Thread", "Thread"],
                  ["Hooks", "Hooks"],
                  ["Article", "Article outline"],
                  ["Campaign", "Campaign plan"],
                ] as const
              ).map(([m, label]) => (
                <Button
                  key={m}
                  variant={mode === m ? "default" : "outline"}
                  size="sm"
                  onClick={() => runLocalTool(m)}
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>
        </Panel>

        <Panel title="Editable draft & content analysis">
          <div className="panel-body space-y-4">
            <label className="field-label">
              Output editor
              <textarea
                className="input-field min-h-[220px]"
                placeholder="Structured draft appears here..."
                value={output}
                onChange={(e) => setOutput(e.target.value)}
              />
            </label>

            <div className="grid grid-cols-3 gap-3 p-3 rounded bg-secondary text-[11px]">
              <div>
                <span className="text-muted-foreground block text-[10px]">Characters</span>
                <strong>
                  {charCount}
                  {targetPlatform === "X" ? " / 280" : ""}
                </strong>
              </div>
              <div>
                <span className="text-muted-foreground block text-[10px]">Words</span>
                <strong>{wordCount}</strong>
              </div>
              <div>
                <span className="text-muted-foreground block text-[10px]">Hashtags</span>
                <strong>{hashtagCount}</strong>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button onClick={saveAsDraft}>
                <Save />
                Save as social draft
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  if (!output) return;
                  void navigator.clipboard?.writeText(output);
                  toast.success("Copied to clipboard.");
                }}
              >
                <Copy />
                Copy text
              </Button>
            </div>
          </div>
        </Panel>
      </div>
    </>
  );
}

// ---------------- Blog Manager ----------------

interface BlogArticle {
  id: string;
  slug: string;
  title: string;
  date: string;
  tags: string[];
  summary: string;
  body: string[];
  status: "Draft" | "Scheduled" | "Published";
  updatedAt?: string;
}

const BLOG_SITE_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="Project journal"><title>__BLOG_TITLE__</title><style>body{font:16px/1.7 system-ui;color:#24242a;max-width:760px;margin:48px auto;padding:0 20px}header{border-bottom:1px solid #ddd}a{color:#c45118}header a{color:inherit;text-decoration:none}input{width:100%;padding:12px;box-sizing:border-box;margin:20px 0}article{border-bottom:1px solid #eee;padding:12px 0}small{color:#777}p{white-space:pre-wrap}</style></head><body><header><h1><a href="#/" id="brand">__BLOG_TITLE__</a></h1></header><main id="app">Loading…</main><script>const app=document.getElementById('app'),brand=document.getElementById('brand').textContent;let posts=[];function el(t,s){let n=document.createElement(t);n.textContent=s;return n}function link(t,h){let n=el('a',t);n.href=h;return n}function route(){let m=location.hash.match(/^#\\/post\\/(.+)$/);app.replaceChildren();if(m){let p=posts.find(x=>x.slug===m[1]);app.append(link('← All articles','#/'));if(!p){app.append(el('p','Article not found'));return}document.title=p.title+' · '+brand;document.querySelector('meta[name=description]').content=p.summary;app.append(el('h1',p.title),el('small',p.date+' · '+p.tags.join(' / ')),...p.body.map(t=>el('p',t)));return}document.title=brand;document.querySelector('meta[name=description]').content='Project journal';let input=document.createElement('input');input.type='search';input.placeholder='Search articles or tags';let list=document.createElement('div');function draw(){list.replaceChildren();let q=input.value.toLowerCase();for(let p of posts.filter(x=>[x.title,...x.tags].join(' ').toLowerCase().includes(q))){let a=document.createElement('article'),h=document.createElement('h2');h.append(link(p.title,'#/post/'+encodeURIComponent(p.slug)));a.append(h,el('small',p.date+' · '+p.tags.join(' / ')),el('p',p.summary));list.append(a)}if(!list.children.length)list.append(el('p','No articles found.'))}input.oninput=draw;app.append(input,list);draw()}fetch('posts.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(p=>{posts=p.sort((a,b)=>b.date.localeCompare(a.date));window.addEventListener('hashchange',route);route()}).catch(()=>app.textContent='Cannot load posts.json. Serve both files from the same folder using a local or hosted web server.');</script></body></html>\n`;

const slugify = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export function BlogWorkspace() {
  const { state, update } = useWorkspace();
  const rawBlog = object(state.workspace["blog8"]);
  const articles: BlogArticle[] = Array.isArray(rawBlog["articles"])
    ? (rawBlog["articles"] as BlogArticle[])
    : [];
  const blogTitle = text(rawBlog["title"]) || "XELIME Journal";
  const baseUrl = text(rawBlog["baseUrl"]);

  const [tab, setTab] = useState<"Articles" | "Editor" | "Preview" | "Export" | "Blog Settings">(
    "Articles",
  );
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [editingId, setEditingId] = useState("");

  const [formTitle, setFormTitle] = useState("");
  const [formSlug, setFormSlug] = useState("");
  const [formDate, setFormDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formStatus, setFormStatus] = useState<BlogArticle["status"]>("Draft");
  const [formTags, setFormTags] = useState("");
  const [formSummary, setFormSummary] = useState("");
  const [formBody, setFormBody] = useState("");

  const [settingsTitle, setSettingsTitle] = useState(blogTitle);
  const [settingsUrl, setSettingsUrl] = useState(baseUrl);

  const saveBlogState = (next: {
    articles?: BlogArticle[];
    title?: string;
    baseUrl?: string;
  }) => {
    update((s) => ({
      ...s,
      workspace: {
        ...s.workspace,
        blog8: {
          articles,
          title: blogTitle,
          baseUrl,
          ...next,
        },
      },
    }));
  };

  const openEditor = (article?: BlogArticle) => {
    if (article) {
      setEditingId(article.id);
      setFormTitle(article.title);
      setFormSlug(article.slug);
      setFormDate(article.date);
      setFormStatus(article.status);
      setFormTags(article.tags.join(", "));
      setFormSummary(article.summary);
      setFormBody(article.body.join("\n\n"));
    } else {
      setEditingId("");
      setFormTitle("");
      setFormSlug("");
      setFormDate(new Date().toISOString().slice(0, 10));
      setFormStatus("Draft");
      setFormTags("");
      setFormSummary("");
      setFormBody("");
    }
    setTab("Editor");
  };

  const saveArticle = () => {
    const slug = slugify(formSlug || formTitle);
    if (!slug || !formTitle.trim() || !formBody.trim() || !formDate) {
      toast.error("Title, slug, date, and body are required.");
      return;
    }
    if (articles.some((a) => a.slug === slug && a.id !== editingId)) {
      toast.error("An article with that slug already exists.");
      return;
    }
    const id = editingId || uid();
    const record: BlogArticle = {
      id,
      slug,
      title: formTitle.trim(),
      date: formDate,
      tags: formTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      summary: formSummary.trim(),
      body: formBody
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean),
      status: formStatus,
      updatedAt: new Date().toISOString(),
    };
    const next = editingId
      ? articles.map((a) => (a.id === id ? record : a))
      : [...articles, record];
    saveBlogState({ articles: next });
    setEditingId(id);
    toast.success("Article saved locally.");
  };

  const articleUrl = (a: BlogArticle) => {
    if (!baseUrl) return "";
    try {
      const u = new URL(baseUrl);
      if (!["http:", "https:"].includes(u.protocol)) return "";
      u.hash = `/post/${a.slug}`;
      return u.href;
    } catch {
      return "";
    }
  };

  const createSocialDraft = (a: BlogArticle) => {
    const url = articleUrl(a);
    if (!url) {
      toast.error("Set a valid public blog URL in Blog Settings first.");
      return;
    }
    if (a.status !== "Published") {
      toast.error("Mark article Published locally before creating a promotion.");
      return;
    }
    if (state.posts.some((p) => p["blogId"] === a.id && p.status === "Drafts")) {
      toast.error("A linked social draft already exists.");
      return;
    }
    update((s) => ({
      ...s,
      posts: [
        ...s.posts,
        {
          id: uid(),
          blogId: a.id,
          title: a.title,
          caption: `${a.title}\n${a.summary}\n${url}`,
          platform: "X",
          status: "Drafts",
          date: null,
          tags: a.tags,
          assetIds: [],
          accountId: null,
        },
      ],
    }));
    toast.success("Linked social draft created.");
  };

  const publishedPublic = articles
    .filter((a) => a.status === "Published")
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((a) => ({
      slug: a.slug,
      title: a.title,
      date: a.date,
      tags: a.tags,
      summary: a.summary,
      body: a.body,
    }));

  const importBlogJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const incoming = JSON.parse(await file.text()) as unknown;
      if (!Array.isArray(incoming)) throw new Error("Expected JSON array");
      const next = [...articles];
      let added = 0;
      for (const item of incoming) {
        const o = object(item);
        const title = text(o["title"]);
        const slug = slugify(text(o["slug"]) || title);
        const date = text(o["date"]);
        if (!title || !slug || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
          throw new Error("Invalid blog article schema");
        }
        if (next.some((x) => x.slug === slug)) continue;
        next.push({
          id: uid(),
          slug,
          title,
          date,
          summary: text(o["summary"]),
          tags: Array.isArray(o["tags"]) ? o["tags"].map(String) : [],
          body: Array.isArray(o["body"]) ? o["body"].map(String) : [text(o["body"])],
          status: "Draft",
        });
        added++;
      }
      saveBlogState({ articles: next });
      setTab("Articles");
      toast.success(`${added} articles imported as drafts.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid blog JSON.");
    }
    e.target.value = "";
  };

  const filtered = articles
    .filter(
      (a) =>
        (statusFilter === "All" || a.status === statusFilter) &&
        [a.title, a.slug, ...a.tags]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) => b.date.localeCompare(a.date));

  const previewArticle = articles.find((a) => a.id === editingId) ?? null;

  return (
    <>
      <PageHeading
        title="Blog Manager"
        subtitle="Write project stories, preview articles, generate social drafts, and export a static journal."
        actions={
          <Button size="sm" onClick={() => openEditor()}>
            <Plus />
            New article
          </Button>
        }
      />

      <div className="kpi-grid">
        <section className="kpi">
          <div className="kpi-top">
            <span>Total articles</span>
          </div>
          <div className="kpi-value">{articles.length}</div>
        </section>
        {(["Draft", "Scheduled", "Published"] as const).map((st) => (
          <section className="kpi" key={st}>
            <div className="kpi-top">
              <span>{st}</span>
            </div>
            <div className="kpi-value">
              {articles.filter((a) => a.status === st).length}
            </div>
          </section>
        ))}
      </div>

      <div className="tabs-line mb-5">
        {(["Articles", "Editor", "Preview", "Export", "Blog Settings"] as const).map((t) => (
          <Button
            key={t}
            variant="ghost"
            className={`tab ${tab === t ? "selected" : ""}`}
            onClick={() => setTab(t)}
          >
            {t}
          </Button>
        ))}
      </div>

      {tab === "Articles" && (
        <Panel title="Articles">
          <div className="panel-body space-y-4">
            <div className="flex flex-wrap gap-2">
              <input
                className="input-field flex-1 min-w-[200px]"
                placeholder="Search articles or tags…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                className="input-field w-auto"
                aria-label="Filter article status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                {["All", "Draft", "Scheduled", "Published"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Article</th>
                    <th>Date</th>
                    <th>Tags</th>
                    <th>Status</th>
                    <th>Social drafts</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center text-muted-foreground">
                        No articles yet.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <strong>{a.title}</strong>
                          <div className="text-[10px] text-muted-foreground">/{a.slug}</div>
                        </td>
                        <td>{a.date}</td>
                        <td>{a.tags.join(", ") || "—"}</td>
                        <td>
                          <span className="badge-status">{a.status}</span>
                        </td>
                        <td>
                          {state.posts.filter((p) => p["blogId"] === a.id).length}
                        </td>
                        <td>
                          <div className="flex gap-1">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditor(a)}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingId(a.id);
                                setTab("Preview");
                              }}
                            >
                              <Eye size={13} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Delete article"
                              onClick={() => {
                                saveBlogState({
                                  articles: articles.filter((x) => x.id !== a.id),
                                });
                                toast.success("Article deleted (linked social drafts retained).");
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

      {tab === "Editor" && (
        <div className="blog-split">
          <Panel title="Article editor">
            <div className="panel-body space-y-4">
              <label className="field-label">
                Title
                <input
                  className="input-field"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                />
              </label>
              <label className="field-label">
                URL slug (automatic if blank)
                <input
                  className="input-field"
                  value={formSlug}
                  onChange={(e) => setFormSlug(e.target.value)}
                />
              </label>
              <div className="form-grid">
                <label className="field-label">
                  Publication date
                  <input
                    type="date"
                    className="input-field"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                  />
                </label>
                <label className="field-label">
                  Editorial status
                  <select
                    className="input-field"
                    value={formStatus}
                    onChange={(e) =>
                      setFormStatus(e.target.value as BlogArticle["status"])
                    }
                  >
                    <option value="Draft">Draft</option>
                    <option value="Scheduled">Scheduled</option>
                    <option value="Published">Published</option>
                  </select>
                </label>
              </div>
              <label className="field-label">
                Tags / pillars
                <input
                  className="input-field"
                  placeholder="Design, Engineering"
                  value={formTags}
                  onChange={(e) => setFormTags(e.target.value)}
                />
              </label>
              <label className="field-label">
                Summary / SEO description
                <textarea
                  className="input-field min-h-[80px]"
                  value={formSummary}
                  onChange={(e) => setFormSummary(e.target.value)}
                />
              </label>
              <label className="field-label">
                Article body (separate paragraphs with a blank line)
                <textarea
                  className="input-field min-h-[240px]"
                  value={formBody}
                  onChange={(e) => setFormBody(e.target.value)}
                />
              </label>
              <div className="flex gap-2">
                <Button onClick={saveArticle}>
                  <Save />
                  Save article
                </Button>
                <Button variant="outline" onClick={() => setTab("Articles")}>
                  Back to articles
                </Button>
              </div>
            </div>
          </Panel>

          <div className="article-preview">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Live preview · {blogTitle}
              </span>
              {previewArticle && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => createSocialDraft(previewArticle)}
                >
                  <Send size={12} />
                  Create social draft
                </Button>
              )}
            </div>
            <h1>{formTitle || "Untitled article"}</h1>
            <small className="text-muted-foreground">
              {formDate} · {formTags || "Untagged"} · {formStatus}
            </small>
            {formSummary && <p className="font-medium">{formSummary}</p>}
            {(formBody || "Start writing paragraphs in the editor to preview here.")
              .split(/\n\s*\n/)
              .map((para, i) => (
                <p key={i}>{para}</p>
              ))}
          </div>
        </div>
      )}

      {tab === "Preview" && (
        <Panel
          title={blogTitle}
          action={
            <Button variant="outline" size="sm" onClick={() => setTab("Articles")}>
              All articles
            </Button>
          }
        >
          <div className="panel-body max-w-[780px] mx-auto space-y-4">
            {previewArticle ? (
              <>
                <h1 className="text-[26px] font-bold">{previewArticle.title}</h1>
                <small className="text-muted-foreground block">
                  {previewArticle.date} · {previewArticle.tags.join(" / ")} ·{" "}
                  {previewArticle.status}
                </small>
                <p className="font-medium">{previewArticle.summary}</p>
                {previewArticle.body.map((para, i) => (
                  <p key={i} className="leading-relaxed">
                    {para}
                  </p>
                ))}
                <div className="flex gap-2 pt-3">
                  <Button variant="outline" onClick={() => openEditor(previewArticle)}>
                    Edit article
                  </Button>
                  <Button onClick={() => createSocialDraft(previewArticle)}>
                    Create social draft
                  </Button>
                </div>
              </>
            ) : publishedPublic.length === 0 ? (
              <Empty label="No published articles yet." />
            ) : (
              publishedPublic.map((p) => {
                const match = articles.find((a) => a.slug === p.slug);
                return (
                  <article key={p.slug} className="py-4 border-b last:border-b-0 space-y-1">
                    <h2 className="text-[16px] font-semibold">{p.title}</h2>
                    <small className="text-muted-foreground">{p.date}</small>
                    <p className="text-muted-foreground">{p.summary}</p>
                    {match && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditingId(match.id)}
                      >
                        Read article <ArrowRight size={12} />
                      </Button>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </Panel>
      )}

      {tab === "Export" && (
        <Panel title="Static website export">
          <div className="panel-body space-y-4">
            <p className="text-[12px] text-muted-foreground leading-relaxed">
              Exports only articles marked <strong>Published</strong>. Place both{" "}
              <code>blog.html</code> and <code>posts.json</code> in the same folder on any static
              host. Export does not deploy a website automatically.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() =>
                  download(
                    "blog.html",
                    BLOG_SITE_HTML.replaceAll("__BLOG_TITLE__", blogTitle),
                    "text/html",
                  )
                }
              >
                <Download />
                Download blog.html
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  download("posts.json", JSON.stringify(publishedPublic, null, 2))
                }
              >
                <Download />
                Download blog posts.json
              </Button>
              <label className="cursor-pointer">
                <Button variant="outline" asChild>
                  <span>
                    <Upload />
                    Import blog JSON
                  </span>
                </Button>
                <input
                  hidden
                  type="file"
                  accept=".json"
                  onChange={(e) => void importBlogJson(e)}
                />
              </label>
            </div>
          </div>
        </Panel>
      )}

      {tab === "Blog Settings" && (
        <Panel title="Blog settings">
          <div className="panel-body space-y-4 max-w-[540px]">
            <label className="field-label">
              Blog title
              <input
                className="input-field"
                value={settingsTitle}
                onChange={(e) => setSettingsTitle(e.target.value)}
              />
            </label>
            <label className="field-label">
              Public URL of blog.html
              <input
                type="url"
                className="input-field"
                placeholder="https://journal.example.com/blog.html"
                value={settingsUrl}
                onChange={(e) => setSettingsUrl(e.target.value)}
              />
            </label>
            <Button
              onClick={() => {
                if (settingsUrl) {
                  try {
                    const u = new URL(settingsUrl);
                    if (!["http:", "https:"].includes(u.protocol)) throw new Error();
                  } catch {
                    toast.error("Enter a valid HTTP(S) URL.");
                    return;
                  }
                }
                saveBlogState({
                  title: settingsTitle.trim() || "XELIME Journal",
                  baseUrl: settingsUrl.trim(),
                });
                toast.success("Blog settings saved locally.");
              }}
            >
              Save settings
            </Button>
          </div>
        </Panel>
      )}
    </>
  );
}

// ---------------- Campaigns ----------------

interface CampaignItem {
  id: string;
  name: string;
  goal: string;
  startDate: string;
  endDate: string;
  postRefs: string;
  status: "Planning" | "Active" | "Completed";
}

function normalizeCampaigns(raw: unknown): CampaignItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item, i) => {
    if (Array.isArray(item)) {
      const st = text(item[5]).toLowerCase();
      const status: CampaignItem["status"] = st.includes("complet") || st.includes("done")
        ? "Completed"
        : st.includes("active") || st.includes("live")
          ? "Active"
          : "Planning";
      return {
        id: `legacy-camp-${i}`,
        name: text(item[0]) || "Untitled campaign",
        goal: text(item[1]),
        startDate: text(item[2]),
        endDate: text(item[3]),
        postRefs: text(item[4]),
        status,
      };
    }
    const o = object(item);
    return {
      id: text(o["id"]) || `camp-${i}`,
      name: text(o["name"]) || "Untitled campaign",
      goal: text(o["goal"]),
      startDate: text(o["startDate"]),
      endDate: text(o["endDate"]),
      postRefs: text(o["postRefs"]),
      status: (text(o["status"]) as CampaignItem["status"]) || "Planning",
    };
  });
}

export function CampaignsWorkspace() {
  const { state, update } = useWorkspace();
  const campaigns = normalizeCampaigns(state.workspace["campaigns"]);

  const [view, setView] = useState<"Table" | "Kanban">("Table");
  const [editing, setEditing] = useState<CampaignItem | null>(null);

  const setCampaigns = (next: CampaignItem[]) =>
    update((s) => ({ ...s, workspace: { ...s.workspace, campaigns: next } }));

  const saveCampaign = () => {
    if (!editing || !editing.name.trim()) {
      toast.error("Enter a campaign name.");
      return;
    }
    const record: CampaignItem = { ...editing, id: editing.id || uid(), name: editing.name.trim() };
    const next = editing.id
      ? campaigns.map((c) => (c.id === editing.id ? record : c))
      : [...campaigns, record];
    setCampaigns(next);
    setEditing(null);
    toast.success("Campaign saved locally.");
  };

  return (
    <>
      <PageHeading
        title="Campaigns"
        subtitle="Group posts around shared goals, timelines, and milestones."
        actions={
          <Button
            size="sm"
            onClick={() =>
              setEditing({
                id: "",
                name: "",
                goal: "",
                startDate: "2026-12-01",
                endDate: "2026-12-31",
                postRefs: "",
                status: "Planning",
              })
            }
          >
            <Plus />
            New campaign
          </Button>
        }
      />

      <div className="workspace-toolbar">
        <span className="demo-label">
          {campaigns.length} campaigns · {state.posts.length} posts in queue
        </span>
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
        </div>
      </div>

      {view === "Table" ? (
        <Panel title="Campaign registry">
          <div className="panel-body">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Campaign</th>
                    <th>Goal</th>
                    <th>Timeline</th>
                    <th>Linked posts / tags</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center text-muted-foreground">
                        No campaigns created yet.
                      </td>
                    </tr>
                  ) : (
                    campaigns.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <strong>{c.name}</strong>
                        </td>
                        <td>{c.goal || "—"}</td>
                        <td>
                          {c.startDate || "—"} → {c.endDate || "—"}
                        </td>
                        <td>{c.postRefs || "—"}</td>
                        <td>
                          <span className="badge-status">{c.status}</span>
                        </td>
                        <td>
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Edit campaign"
                              onClick={() => setEditing({ ...c })}
                            >
                              <Pencil size={13} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Delete campaign"
                              onClick={() => {
                                setCampaigns(campaigns.filter((x) => x.id !== c.id));
                                toast.success("Campaign removed.");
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
      ) : (
        <div className="kanban">
          {(["Planning", "Active", "Completed"] as const).map((col) => {
            const items = campaigns.filter((c) => c.status === col);
            return (
              <div className="kanban-column" key={col}>
                <h3>
                  {col} <span className="count">{items.length}</span>
                </h3>
                {items.map((c) => (
                  <div className="kanban-item" key={c.id}>
                    <strong>{c.name}</strong>
                    <p>{c.goal || "No goal set"}</p>
                    <div className="flex justify-between items-center text-[10px] text-muted-foreground">
                      <span>
                        {c.startDate} → {c.endDate}
                      </span>
                      <Button variant="ghost" size="sm" onClick={() => setEditing({ ...c })}>
                        Edit
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogTitle>{editing?.id ? "Edit campaign" : "New campaign"}</DialogTitle>
          <DialogDescription>Plan campaign goals and timelines locally.</DialogDescription>
          {editing && (
            <div className="space-y-3">
              <label className="field-label">
                Campaign name
                <input
                  className="input-field"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                />
              </label>
              <label className="field-label">
                Goal
                <input
                  className="input-field"
                  value={editing.goal}
                  onChange={(e) => setEditing({ ...editing, goal: e.target.value })}
                />
              </label>
              <div className="form-grid">
                <label className="field-label">
                  Start date
                  <input
                    type="date"
                    className="input-field"
                    value={editing.startDate}
                    onChange={(e) => setEditing({ ...editing, startDate: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  End date
                  <input
                    type="date"
                    className="input-field"
                    value={editing.endDate}
                    onChange={(e) => setEditing({ ...editing, endDate: e.target.value })}
                  />
                </label>
              </div>
              <label className="field-label">
                Status
                <select
                  className="input-field"
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      status: e.target.value as CampaignItem["status"],
                    })
                  }
                >
                  <option value="Planning">Planning</option>
                  <option value="Active">Active</option>
                  <option value="Completed">Completed</option>
                </select>
              </label>
              <label className="field-label">
                Associated posts / tags
                <input
                  className="input-field"
                  value={editing.postRefs}
                  onChange={(e) => setEditing({ ...editing, postRefs: e.target.value })}
                />
              </label>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button onClick={saveCampaign}>Save campaign</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

// ---------------- Templates ----------------

interface TemplateItem {
  id: string;
  name: string;
  category: string;
  platform: string;
  body: string;
}

const defaultTemplates: TemplateItem[] = [
  {
    id: "tpl-1",
    name: "Project update",
    category: "Social",
    platform: "Instagram",
    body: "[Project] — [Progress]. Next: [step]. #Design #XELIME",
  },
  {
    id: "tpl-2",
    name: "Before and after",
    category: "Social",
    platform: "X",
    body: "Before: [state]. After: [result]. Key change: [detail].",
  },
  {
    id: "tpl-3",
    name: "Audience question",
    category: "Thread",
    platform: "LinkedIn",
    body: "What would you change about [topic]? Sharing our notes below.",
  },
];

function normalizeTemplates(raw: unknown): TemplateItem[] {
  if (!Array.isArray(raw)) return defaultTemplates;
  return raw.map((item, i) => {
    if (Array.isArray(item)) {
      return {
        id: `legacy-tpl-${i}`,
        name: text(item[0]) || "Template",
        category: "Social",
        platform: "Instagram",
        body: text(item[1]),
      };
    }
    const o = object(item);
    return {
      id: text(o["id"]) || `tpl-${i}`,
      name: text(o["name"]) || "Template",
      category: text(o["category"]) || "Social",
      platform: text(o["platform"]) || "Instagram",
      body: text(o["body"]),
    };
  });
}

export function TemplatesWorkspace() {
  const { state, update } = useWorkspace();
  const navigate = useNavigate();
  const templates = normalizeTemplates(state.workspace["templates"]);

  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<TemplateItem | null>(null);

  const setTemplates = (next: TemplateItem[]) =>
    update((s) => ({ ...s, workspace: { ...s.workspace, templates: next } }));

  const filtered = templates.filter((t) =>
    [t.name, t.category, t.platform, t.body]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  const applyTemplate = (tpl: TemplateItem) => {
    const id = uid();
    update((s) => ({
      ...s,
      posts: [
        ...s.posts,
        {
          id,
          title: tpl.name,
          caption: tpl.body,
          platform: tpl.platform,
          status: "Drafts",
          date: null,
          tags: [tpl.category],
          assetIds: [],
          accountId: null,
        },
      ],
    }));
    toast.success("Draft created from template.");
    void navigate({ to: "/publish", search: { post: id } });
  };

  const saveTemplate = () => {
    if (!editing || !editing.name.trim() || !editing.body.trim()) {
      toast.error("Enter template name and body.");
      return;
    }
    const record: TemplateItem = {
      ...editing,
      id: editing.id || uid(),
      name: editing.name.trim(),
    };
    const next = editing.id
      ? templates.map((t) => (t.id === editing.id ? record : t))
      : [...templates, record];
    setTemplates(next);
    setEditing(null);
    toast.success("Template saved locally.");
  };

  return (
    <>
      <PageHeading
        title="Templates"
        subtitle="Reusable formats for faster writing across social posts and articles."
        actions={
          <Button
            size="sm"
            onClick={() =>
              setEditing({
                id: "",
                name: "",
                category: "Social",
                platform: "Instagram",
                body: "",
              })
            }
          >
            <Plus />
            New template
          </Button>
        }
      />

      <div className="workspace-toolbar">
        <input
          className="input-field max-w-[320px]"
          placeholder="Search templates…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <Panel title="Template library">
          <Empty label="No templates match your search." />
        </Panel>
      ) : (
        <div className="template-grid">
          {filtered.map((t) => (
            <section className="panel p-4 flex flex-col gap-3" key={t.id}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SocialIcon platform={t.platform} small />
                  <strong className="text-[12px]">{t.name}</strong>
                </div>
                <span className="badge-status">{t.category}</span>
              </div>
              <p className="text-[11px] text-muted-foreground whitespace-pre-wrap flex-1 bg-secondary p-3 rounded">
                {t.body}
              </p>
              <div className="flex items-center justify-between gap-2">
                <Button size="sm" onClick={() => applyTemplate(t)}>
                  <FileText size={13} />
                  Use template
                </Button>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Edit template"
                    onClick={() => setEditing({ ...t })}
                  >
                    <Pencil size={13} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Delete template"
                    onClick={() => {
                      setTemplates(templates.filter((x) => x.id !== t.id));
                      toast.success("Template deleted.");
                    }}
                  >
                    <Trash2 size={13} />
                  </Button>
                </div>
              </div>
            </section>
          ))}
        </div>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogTitle>{editing?.id ? "Edit template" : "New template"}</DialogTitle>
          <DialogDescription>Save reusable copy structures locally.</DialogDescription>
          {editing && (
            <div className="space-y-3">
              <label className="field-label">
                Template name
                <input
                  className="input-field"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                />
              </label>
              <div className="form-grid">
                <label className="field-label">
                  Category
                  <select
                    className="input-field"
                    value={editing.category}
                    onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  >
                    <option>Social</option>
                    <option>Thread</option>
                    <option>Blog</option>
                    <option>Campaign</option>
                  </select>
                </label>
                <label className="field-label">
                  Default platform
                  <select
                    className="input-field"
                    value={editing.platform}
                    onChange={(e) => setEditing({ ...editing, platform: e.target.value })}
                  >
                    {platforms.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="field-label">
                Format / text
                <textarea
                  className="input-field min-h-[140px]"
                  value={editing.body}
                  onChange={(e) => setEditing({ ...editing, body: e.target.value })}
                />
              </label>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button onClick={saveTemplate}>Save template</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

// ---------------- Brand Kit ----------------

export function BrandKitWorkspace() {
  const { state, update } = useWorkspace();

  const brandPrimary = text(state.workspace["brandPrimary"]) || "#17191c";
  const brandAccent = text(state.workspace["brandAccent"]) || "#ff791c";
  const brandSecondary = text(state.workspace["brandSecondary"]) || "#8a65df";
  const brandFont = text(state.workspace["brandFont"]) || "DM Sans";
  const brandLogo = text(state.workspace["brandLogo"]);
  const brandTags = text(state.workspace["brandTags"]) || "#design #xelime";
  const brandTone = text(state.workspace["brandTone"]) || "Direct, technical, no hype";
  const brandBio = text(state.workspace["brandBio"]);

  const setField = (key: string, value: string) =>
    update((s) => ({ ...s, workspace: { ...s.workspace, [key]: value } }));

  return (
    <>
      <PageHeading
        title="Brand Kit"
        subtitle="Keep visual identity, typography, logos, tone of voice, and hashtags consistent."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void navigator.clipboard?.writeText(brandTags);
              toast.success("Default hashtags copied.");
            }}
          >
            <Copy />
            Copy hashtags
          </Button>
        }
      />

      <div className="swatches">
        <div className="p-3 bg-card border rounded-md space-y-2">
          <div className="swatch" style={{ background: brandAccent }} />
          <div className="text-[11px] font-medium">Accent · {brandAccent}</div>
        </div>
        <div className="p-3 bg-card border rounded-md space-y-2">
          <div className="swatch purple" style={{ background: brandSecondary }} />
          <div className="text-[11px] font-medium">Secondary · {brandSecondary}</div>
        </div>
        <div className="p-3 bg-card border rounded-md space-y-2">
          <div className="swatch ink" style={{ background: brandPrimary }} />
          <div className="text-[11px] font-medium">Ink · {brandPrimary}</div>
        </div>
      </div>

      <Panel title="Brand identity">
        <div className="panel-body space-y-4">
          <div className="form-grid">
            <label className="field-label">
              Primary / ink color
              <input
                type="color"
                className="input-field h-11 p-1"
                value={brandPrimary}
                onChange={(e) => setField("brandPrimary", e.target.value)}
              />
            </label>
            <label className="field-label">
              Accent color
              <input
                type="color"
                className="input-field h-11 p-1"
                value={brandAccent}
                onChange={(e) => setField("brandAccent", e.target.value)}
              />
            </label>
            <label className="field-label">
              Secondary highlight color
              <input
                type="color"
                className="input-field h-11 p-1"
                value={brandSecondary}
                onChange={(e) => setField("brandSecondary", e.target.value)}
              />
            </label>
            <label className="field-label">
              Primary font family
              <input
                className="input-field"
                value={brandFont}
                onChange={(e) => setField("brandFont", e.target.value)}
              />
            </label>
            <label className="field-label">
              Logo file path / URL
              <input
                className="input-field"
                placeholder="/brand/xelime-mark.svg"
                value={brandLogo}
                onChange={(e) => setField("brandLogo", e.target.value)}
              />
            </label>
            <label className="field-label">
              Default hashtags
              <input
                className="input-field"
                value={brandTags}
                onChange={(e) => setField("brandTags", e.target.value)}
              />
            </label>
          </div>
          <label className="field-label">
            Tone of voice
            <input
              className="input-field"
              value={brandTone}
              onChange={(e) => setField("brandTone", e.target.value)}
            />
          </label>
          <label className="field-label">
            Short studio biography
            <textarea
              className="input-field min-h-[110px]"
              placeholder="Write your canonical bio used across social profiles..."
              value={brandBio}
              onChange={(e) => setField("brandBio", e.target.value)}
            />
          </label>
        </div>
      </Panel>
    </>
  );
}
