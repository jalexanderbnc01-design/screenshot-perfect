import { useState, type ChangeEvent } from "react";
import {
  Plus,
  Upload,
  LayoutGrid,
  List,
  Image as ImageIcon,
  Pencil,
  Trash2,
  Info,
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
import { uid, text, type Row } from "./model";
import { PageHeading, Panel, Empty } from "./ui";

async function extractMediaMeta(file: File): Promise<{
  dimensions?: string;
  duration?: number;
  thumbnail?: string;
}> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const isVideo = file.type.startsWith("video/");
    const el = document.createElement(isVideo ? "video" : "img");
    const done = (res: { dimensions?: string; duration?: number; thumbnail?: string }) => {
      URL.revokeObjectURL(url);
      resolve(res);
    };
    const timer = setTimeout(() => done({}), 5000);

    const capture = () => {
      clearTimeout(timer);
      try {
        const w = isVideo
          ? (el as HTMLVideoElement).videoWidth
          : (el as HTMLImageElement).naturalWidth;
        const h = isVideo
          ? (el as HTMLVideoElement).videoHeight
          : (el as HTMLImageElement).naturalHeight;
        if (!w || !h) {
          done({});
          return;
        }
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round((200 * w) / Math.max(w, h)));
        canvas.height = Math.max(1, Math.round((200 * h) / Math.max(w, h)));
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(el, 0, 0, canvas.width, canvas.height);
        const duration =
          isVideo && Number.isFinite((el as HTMLVideoElement).duration)
            ? Math.round((el as HTMLVideoElement).duration)
            : undefined;
        const result: { dimensions?: string; duration?: number; thumbnail?: string } = {
          dimensions: `${w} × ${h}`,
          thumbnail: canvas.toDataURL("image/jpeg", 0.65),
        };
        if (duration !== undefined) result.duration = duration;
        done(result);
      } catch {
        done({});
      }
    };

    el.onerror = () => {
      clearTimeout(timer);
      done({});
    };

    if (isVideo) {
      const video = el as HTMLVideoElement;
      video.muted = true;
      video.preload = "auto";
      video.onloadeddata = capture;
      video.src = url;
    } else {
      const img = el as HTMLImageElement;
      img.onload = capture;
      img.src = url;
    }
  });
}

export function AssetsWorkspace() {
  const { state, update, getRows, setRows } = useWorkspace();
  const assets = getRows("assets");

  const [view, setView] = useState<"Grid" | "List">("Grid");
  const [typeFilter, setTypeFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const [linkedPostIds, setLinkedPostIds] = useState<string[]>([]);

  const filtered = assets.filter(
    (r) =>
      (!typeFilter || text(r["type"]).includes(typeFilter)) &&
      (!projectFilter ||
        [r["project"], r["name"], r["tags"]]
          .map(text)
          .join(" ")
          .toLowerCase()
          .includes(projectFilter.toLowerCase())),
  );

  const registerFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    let added = 0;
    let duplicates = 0;
    const next = [...assets];

    for (const f of files) {
      let hash = "";
      try {
        const buf = await f.arrayBuffer();
        const digest = await crypto.subtle.digest("SHA-256", buf);
        hash = Array.from(new Uint8Array(digest), (x) =>
          x.toString(16).padStart(2, "0"),
        ).join("");
      } catch {
        // Fallback to name + size dedupe if WebCrypto unavailable
      }
      if (
        next.some(
          (a) =>
            (hash && text(a["hash"]) === hash) ||
            (text(a["name"]) === f.name && Number(a["size"]) === f.size),
        )
      ) {
        duplicates++;
        continue;
      }
      const meta = await extractMediaMeta(f);
      next.push({
        id: uid(),
        name: f.name,
        size: f.size,
        type: f.type,
        path: f.webkitRelativePath || "",
        project: "",
        tags: "",
        status: "Draft",
        hash,
        ...meta,
      });
      added++;
    }
    setRows("assets", next);
    e.target.value = "";
    toast.success(`${added} assets registered · ${duplicates} duplicates skipped.`);
  };

  const openEdit = (asset?: Row) => {
    if (asset) {
      setEditing({ ...asset });
      setLinkedPostIds(
        state.posts.filter((p) => p.assetIds.includes(asset.id)).map((p) => p.id),
      );
    } else {
      setEditing({
        id: "",
        name: "",
        path: "",
        type: "",
        dimensions: "",
        duration: "",
        project: "",
        tags: "",
        status: "Draft",
        source: "",
        license: "",
        attribution: "",
        required: false,
      });
      setLinkedPostIds([]);
    }
  };

  const saveAsset = () => {
    if (!editing) return;
    const name = text(editing["name"]).trim();
    if (!name) {
      toast.error("Enter an asset filename or title.");
      return;
    }
    const id = editing.id || uid();
    const record: Row = { ...editing, id, name };

    update((s) => {
      const currentLinked = Array.isArray(s.workspace["linked7"])
        ? {}
        : ((s.workspace["linked7"] as Record<string, unknown>) ?? {});
      const nextAssets = editing.id
        ? assets.map((a) => (a.id === id ? record : a))
        : [...assets, record];
      return {
        ...s,
        posts: s.posts.map((p) => {
          const filteredIds = p.assetIds.filter((x) => x !== id);
          return linkedPostIds.includes(p.id)
            ? { ...p, assetIds: [...filteredIds, id] }
            : { ...p, assetIds: filteredIds };
        }),
        workspace: {
          ...s.workspace,
          linked7: {
            ...currentLinked,
            assets: nextAssets,
          },
        },
      };
    });
    setEditing(null);
    toast.success("Asset saved locally.");
  };

  const deleteAsset = (id: string) => {
    update((s) => {
      const currentLinked = (s.workspace["linked7"] as Record<string, unknown>) ?? {};
      return {
        ...s,
        posts: s.posts.map((p) => ({
          ...p,
          assetIds: p.assetIds.filter((x) => x !== id),
        })),
        workspace: {
          ...s.workspace,
          linked7: {
            ...currentLinked,
            assets: assets.filter((a) => a.id !== id),
          },
        },
      };
    });
    toast.success("Asset removed.");
  };

  return (
    <>
      <PageHeading
        title="Assets & Media"
        subtitle="Organize renders, screenshots, videos, licensing, and linked post references."
        actions={
          <>
            <label className="cursor-pointer">
              <Button variant="outline" size="sm" asChild>
                <span>
                  <Upload />
                  Register files
                </span>
              </Button>
              <input
                hidden
                type="file"
                multiple
                accept="image/*,video/*"
                onChange={(e) => void registerFiles(e)}
              />
            </label>
            <Button size="sm" onClick={() => openEdit()}>
              <Plus />
              Manual asset
            </Button>
          </>
        }
      />

      <div className="notice">
        <Info size={14} />
        <span>
          Thumbnails and metadata persist locally. Originals are not uploaded or stored in browser
          storage.
        </span>
      </div>

      <div className="workspace-toolbar">
        <div className="flex gap-2 flex-wrap flex-1">
          <select
            className="input-field w-auto"
            aria-label="Filter media type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="">All media</option>
            <option value="image">Images</option>
            <option value="video">Videos</option>
          </select>
          <input
            className="input-field max-w-[260px]"
            placeholder="Filter project, name, or tag…"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
          />
        </div>
        <div className="segmented">
          <Button
            variant="ghost"
            size="sm"
            className={view === "Grid" ? "active" : ""}
            onClick={() => setView("Grid")}
          >
            <LayoutGrid size={13} />
            Grid
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className={view === "List" ? "active" : ""}
            onClick={() => setView("List")}
          >
            <List size={13} />
            List
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Panel title={`Asset library (${filtered.length})`}>
          <Empty
            label="No media assets registered yet."
            action={
              <Button size="sm" onClick={() => openEdit()}>
                <Plus />
                Add asset metadata
              </Button>
            }
          />
        </Panel>
      ) : view === "Grid" ? (
        <div className="asset-grid">
          {filtered.map((r) => {
            const thumb = text(r["thumbnail"]);
            const linkedCount = state.posts.filter((p) => p.assetIds.includes(r.id)).length;
            return (
              <article className="asset-item" key={r.id}>
                <div className="asset-image">
                  {/^data:image\/jpeg;base64,/.test(thumb) ? (
                    <img src={thumb} alt={text(r["name"])} />
                  ) : (
                    <ImageIcon size={28} className="text-muted-foreground" />
                  )}
                </div>
                <div className="asset-details">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="truncate">{text(r["name"])}</h3>
                    <span className="badge-status">{text(r["status"]) || "Draft"}</span>
                  </div>
                  <p>
                    {text(r["project"]) || "No project"} ·{" "}
                    {text(r["dimensions"]) || text(r["type"]) || "Unknown"}
                  </p>
                  <p>
                    {linkedCount} linked post{linkedCount === 1 ? "" : "s"}
                    {r["required"] ? " · Attribution required" : ""}
                  </p>
                  <div className="flex gap-2 mt-3">
                    <Button variant="outline" size="sm" onClick={() => openEdit(r)}>
                      Details
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Remove asset"
                      onClick={() => deleteAsset(r.id)}
                    >
                      <Trash2 size={13} />
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Panel title={`Asset library (${filtered.length})`}>
          <div className="panel-body">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Filename</th>
                    <th>Project</th>
                    <th>Type</th>
                    <th>Dimensions</th>
                    <th>Status</th>
                    <th>Linked posts</th>
                    <th>License</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{text(r["name"])}</strong>
                      </td>
                      <td>{text(r["project"]) || "—"}</td>
                      <td>{text(r["type"]) || "—"}</td>
                      <td>{text(r["dimensions"]) || "—"}</td>
                      <td>
                        <span className="badge-status">{text(r["status"]) || "Draft"}</span>
                      </td>
                      <td>{state.posts.filter((p) => p.assetIds.includes(r.id)).length}</td>
                      <td>{text(r["license"]) || "—"}</td>
                      <td>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Edit asset"
                            onClick={() => openEdit(r)}
                          >
                            <Pencil size={13} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Delete asset"
                            onClick={() => deleteAsset(r.id)}
                          >
                            <Trash2 size={13} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Panel>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[85vh] overflow-auto">
          <DialogTitle>{editing?.id ? "Asset details" : "Register asset"}</DialogTitle>
          <DialogDescription>Edit metadata, licensing, and linked posts.</DialogDescription>
          {editing && (
            <div className="space-y-3">
              <div className="form-grid">
                <label className="field-label">
                  Filename
                  <input
                    className="input-field"
                    value={text(editing["name"])}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  Lifecycle
                  <select
                    className="input-field"
                    value={text(editing["status"]) || "Draft"}
                    onChange={(e) => setEditing({ ...editing, status: e.target.value })}
                  >
                    <option>Draft</option>
                    <option>Approved</option>
                    <option>Retired</option>
                  </select>
                </label>
                <label className="field-label">
                  Project
                  <input
                    className="input-field"
                    value={text(editing["project"])}
                    onChange={(e) => setEditing({ ...editing, project: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  Tags
                  <input
                    className="input-field"
                    value={text(editing["tags"])}
                    onChange={(e) => setEditing({ ...editing, tags: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  Media type
                  <input
                    className="input-field"
                    value={text(editing["type"])}
                    onChange={(e) => setEditing({ ...editing, type: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  Dimensions
                  <input
                    className="input-field"
                    value={text(editing["dimensions"])}
                    onChange={(e) => setEditing({ ...editing, dimensions: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  Source folder / relative path
                  <input
                    className="input-field"
                    value={text(editing["path"])}
                    onChange={(e) => setEditing({ ...editing, path: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  License
                  <input
                    className="input-field"
                    value={text(editing["license"])}
                    onChange={(e) => setEditing({ ...editing, license: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  Source URL / creator
                  <input
                    className="input-field"
                    value={text(editing["source"])}
                    onChange={(e) => setEditing({ ...editing, source: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  Attribution text
                  <input
                    className="input-field"
                    value={text(editing["attribution"])}
                    onChange={(e) => setEditing({ ...editing, attribution: e.target.value })}
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 text-[11px]">
                <input
                  type="checkbox"
                  checked={Boolean(editing["required"])}
                  onChange={(e) => setEditing({ ...editing, required: e.target.checked })}
                />
                Attribution required
              </label>

              <div className="field-label">
                Used in posts
                <div className="max-h-32 overflow-auto border rounded p-2 space-y-1">
                  {state.posts.map((p) => (
                    <label key={p.id} className="flex items-center gap-2 text-[11px] font-normal">
                      <input
                        type="checkbox"
                        checked={linkedPostIds.includes(p.id)}
                        onChange={(e) =>
                          setLinkedPostIds((cur) =>
                            e.target.checked ? [...cur, p.id] : cur.filter((x) => x !== p.id),
                          )
                        }
                      />
                      {p.title} ({p.platform})
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button onClick={saveAsset}>Save asset</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
