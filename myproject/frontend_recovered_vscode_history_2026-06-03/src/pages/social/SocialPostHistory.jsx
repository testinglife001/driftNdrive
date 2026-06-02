import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import PageContainer from "../../components/layout/PageContainer";
import Button from "../../components/ui/Button";
import socialApi from "../../api/socialApi";
import { toast } from "react-hot-toast";

const STATUS_LABELS = {
  draft: { text: "Draft", color: "bg-gray-50 text-gray-600" },
  review: { text: "In review", color: "bg-amber-50 text-amber-700" },
  approved: { text: "Approved", color: "bg-emerald-50 text-emerald-700" },
  scheduled: { text: "Scheduled", color: "bg-blue-50 text-blue-700" },
  processing: { text: "Processing", color: "bg-sky-50 text-sky-700" },
  published: { text: "Published", color: "bg-emerald-50 text-emerald-700" },
  failed: { text: "Failed", color: "bg-red-50 text-red-700" },
};

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "draft", label: "Draft" },
  { value: "review", label: "Review" },
  { value: "approved", label: "Approved" },
  { value: "scheduled", label: "Scheduled" },
  { value: "processing", label: "Processing" },
  { value: "published", label: "Published" },
  { value: "failed", label: "Failed" },
];

export default function SocialPostHistory() {
  const [posts, setPosts] = useState([]);
  const [selectedPostId, setSelectedPostId] = useState("");
  const [revisions, setRevisions] = useState([]);
  const [variations, setVariations] = useState([]);
  const [workspaces, setWorkspaces] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [workspaceRollups, setWorkspaceRollups] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [loadingRevisions, setLoadingRevisions] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [workspaceFilter, setWorkspaceFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [formState, setFormState] = useState({
    title: "",
    caption: "",
    workspace: "",
    account: "",
  });
  const navigate = useNavigate();
  const location = useLocation();

  const normalizeList = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.results)) return payload.results;
    return [];
  };

  const selectedPost = useMemo(
    () => posts.find((post) => String(post.id) === String(selectedPostId)),
    [posts, selectedPostId]
  );

  const filteredPosts = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();
    return posts.filter((post) => {
      if (statusFilter && post.status !== statusFilter) return false;
      if (workspaceFilter) {
        const workspaceId = post.workspace?.id || post.workspace;
        if (String(workspaceId) !== String(workspaceFilter)) return false;
      }
      if (!normalizedSearch) return true;
      const text = [
        post.title,
        post.caption,
        post.status,
        post.account_name,
        post.workspace_name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return text.includes(normalizedSearch);
    });
  }, [posts, statusFilter, workspaceFilter, searchTerm]);

  const historyByWorkspace = useMemo(() => {
    if (!workspaceRollups.length) {
      const map = new Map();
      filteredPosts.forEach((post) => {
        const wsId = post.workspace?.id || post.workspace || "unknown";
        const wsName = post.workspace_name || post.workspace?.name || `Workspace ${wsId}`;
        const bucket = map.get(wsId) || { id: wsId, name: wsName, total: 0 };
        bucket.total += 1;
        map.set(wsId, bucket);
      });
      return Array.from(map.values());
    }
    return workspaceRollups.map((item) => {
      const total = Object.values(item.counts || {}).reduce((sum, val) => sum + (val || 0), 0);
      return { id: item.workspace?.id, name: item.workspace?.name, total };
    });
  }, [filteredPosts, workspaceRollups]);

  const draftByWorkspace = useMemo(() => {
    if (!workspaceRollups.length) {
      const map = new Map();
      posts
        .filter((post) => post.status === "draft")
        .forEach((post) => {
          const wsId = post.workspace?.id || post.workspace || "unknown";
          const wsName = post.workspace_name || post.workspace?.name || `Workspace ${wsId}`;
          const bucket = map.get(wsId) || { id: wsId, name: wsName, posts: [] };
          bucket.posts.push(post);
          map.set(wsId, bucket);
        });
      return Array.from(map.values()).map((item) => ({
        id: item.id,
        name: item.name,
        posts: item.posts.slice(0, 3),
        draftCount: item.posts.length,
      }));
    }
    return workspaceRollups.map((item) => ({
      id: item.workspace?.id,
      name: item.workspace?.name,
      posts: Array.isArray(item.draft_preview) ? item.draft_preview : [],
      draftCount: item.counts?.draft || 0,
    }));
  }, [posts, workspaceRollups]);

  const recentPosts = useMemo(
    () => filteredPosts.slice(0, 6),
    [filteredPosts]
  );

  useEffect(() => {
    fetchPosts();
    fetchWorkspaces();
    fetchAccounts();
    fetchRollups();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const workspace = params.get("workspace");
    if (workspace) {
      setWorkspaceFilter(workspace);
    }
  }, [location.search]);

  useEffect(() => {
    if (selectedPostId) {
      loadRevisions(selectedPostId);
    }
  }, [selectedPostId]);

  useEffect(() => {
    if (!filteredPosts.length) return;
    if (
      !selectedPostId ||
      !filteredPosts.some((post) => String(post.id) === String(selectedPostId))
    ) {
      setSelectedPostId(filteredPosts[0].id);
    }
  }, [filteredPosts, selectedPostId]);

  const fetchPosts = async () => {
    setLoadingPosts(true);
    try {
      const res = await socialApi.getPosts({ ordering: "-created_at", limit: 16 });
      const list = normalizeList(res.data);
      setPosts(list);
      if (!selectedPostId && list.length) {
        setSelectedPostId(list[0].id);
      }
    } catch (error) {
      console.error("Failed to fetch posts:", error);
    } finally {
      setLoadingPosts(false);
    }
  };

  const fetchWorkspaces = async () => {
    try {
      const res = await socialApi.getWorkspaces();
      setWorkspaces(normalizeList(res.data));
    } catch (error) {
      console.error("Workspace lookup failed:", error);
      setWorkspaces([]);
    }
  };

  const fetchAccounts = async () => {
    try {
      const res = await socialApi.getAccounts();
      setAccounts(normalizeList(res.data));
    } catch (error) {
      console.error("Accounts lookup failed:", error);
      setAccounts([]);
    }
  };

  const fetchRollups = async () => {
    try {
      const res = await socialApi.getWorkspaceRollups();
      setWorkspaceRollups(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error("Workspace rollups failed:", error);
      setWorkspaceRollups([]);
    }
  };

  const loadRevisions = async (postId) => {
    setLoadingRevisions(true);
    try {
      const res = await socialApi.getPostRevisions({ post: postId, ordering: "-created_at", limit: 5 });
      setRevisions(normalizeList(res.data));
    } catch (error) {
      console.error("Failed to load revisions:", error);
      setRevisions([]);
    } finally {
      setLoadingRevisions(false);
    }
  };

  const handleCreatePost = async () => {
    if (!formState.title.trim() || !formState.caption.trim() || !formState.workspace || !formState.account) {
      toast.error("Title, caption, workspace, and account are required.");
      return;
    }
    setCreating(true);
    try {
      await socialApi.createPost({
        title: formState.title,
        caption: formState.caption,
        workspace: formState.workspace,
        account: formState.account,
        status: "draft",
      });
      toast.success("Draft created. Spintax preview will refresh below.");
      fetchPosts();
      handlePreviewSpintax();
    } catch (error) {
      console.error("Create post failed:", error);
      toast.error("Unable to create post.");
    } finally {
      setCreating(false);
    }
  };

  const handlePreviewSpintax = async () => {
    if (!formState.caption.trim()) {
      toast.error("Add a caption with spintax placeholders first.");
      return;
    }
    setPreviewLoading(true);
    try {
      const res = await socialApi.generateVariationsPreview({
        text: formState.caption,
        count: 5,
      });
      setVariations(Array.isArray(res.data?.variations) ? res.data.variations : []);
    } catch (error) {
      console.error("Preview failed:", error);
      toast.error("Failed to preview variations.");
      setVariations([]);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleCopyPostToForm = (post) => {
    const workspaceId = post.workspace?.id || post.workspace;
    const accountId = post.account?.id || post.account || post.account_id;
    setFormState({
      title: post.title || "",
      caption: post.caption || "",
      workspace: workspaceId || "",
      account: accountId || "",
    });
    toast.success("Post details loaded into the form.");
  };

  const handleUseVariation = (variant) => {
    setFormState((prev) => ({ ...prev, caption: variant }));
    toast.success("Variation copied into the caption field.");
  };

  const handleEditPost = (postId) => {
    navigate(`/dashboard/social/posts/${postId}`);
  };

  const workspacesList = Array.isArray(workspaces) ? workspaces : [];
  const accountsList = Array.isArray(accounts) ? accounts : [];

  return (
    <PageContainer
      title="Post History"
      subtitle="Review previous publications, keep a timeline, and preview spintax variations for new drafts."
      actions={
        <div className="flex items-center gap-2">
          <Link to="/dashboard/social/posts">
            <Button variant="secondary" className="uppercase tracking-widest">
              Back to Post Manager
            </Button>
          </Link>
          <Button onClick={handlePreviewSpintax} isLoading={previewLoading}>
            Preview Spintax
          </Button>
        </div>
      }
    >
      <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">History By Workspace</p>
            <h2 className="text-base font-black text-gray-900">Timeline rollups</h2>
          </div>
          <span className="text-[11px] font-bold text-gray-500">
            {filteredPosts.length} entries
          </span>
        </div>
        {historyByWorkspace.length === 0 && (
          <div className="text-sm text-gray-500">No history yet.</div>
        )}
        {historyByWorkspace.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {historyByWorkspace.map((ws) => (
              <button
                key={ws.id}
                onClick={() => setWorkspaceFilter(String(ws.id))}
                className={`px-3 py-2 rounded-xl border text-[10px] font-black uppercase tracking-widest ${
                  String(workspaceFilter) === String(ws.id)
                    ? "border-blue-300 bg-blue-50 text-blue-700"
                    : "border-gray-100 bg-white text-gray-600"
                }`}
              >
                  {ws.name} · {ws.total}
              </button>
            ))}
            {workspaceFilter && (
              <button
                onClick={() => setWorkspaceFilter("")}
                className="px-3 py-2 rounded-xl border border-gray-100 text-[10px] font-black uppercase tracking-widest text-gray-500"
              >
                Clear Filter
              </button>
            )}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Drafts By Workspace</p>
            <h2 className="text-base font-black text-gray-900">Draft rollups</h2>
          </div>
          <span className="text-[11px] font-bold text-gray-500">
            {draftByWorkspace.reduce((sum, ws) => sum + (ws.draftCount || 0), 0)} drafts
          </span>
        </div>
        {draftByWorkspace.length === 0 && (
          <div className="text-sm text-gray-500">No drafts yet.</div>
        )}
        {draftByWorkspace.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {draftByWorkspace.map((ws) => (
              <div key={ws.id} className="rounded-xl border border-gray-100 p-4">
                <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                  {ws.name}
                </div>
                <div className="text-2xl font-black text-gray-900">{ws.draftCount}</div>
                <div className="mt-3 space-y-2">
                  {ws.posts.slice(0, 3).map((post) => (
                    <div key={post.id} className="flex items-center justify-between text-xs text-gray-600">
                      <span className="truncate">{post.title || "Untitled draft"}</span>
                      <button
                        className="text-[10px] font-black uppercase text-blue-600"
                        onClick={() => handleEditPost(post.id)}
                      >
                        Open
                      </button>
                    </div>
                  ))}
                  {ws.draftCount > 3 && (
                    <div className="text-[10px] text-gray-400">
                      +{ws.draftCount - 3} more drafts
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-6">
        <section className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Previous Posts</p>
              <h2 className="text-xl font-black text-gray-900">Recent timeline</h2>
            </div>
            {!loadingPosts && (
              <span className="text-[10px] text-gray-500">
                {recentPosts.length} entries
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <select
              className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
              value={workspaceFilter}
              onChange={(event) => setWorkspaceFilter(event.target.value)}
            >
              <option value="">All workspaces</option>
              {workspacesList.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>
            <input
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search titles, captions, accounts..."
              className="px-3 py-2 rounded-xl border border-gray-200 text-xs flex-1 min-w-[160px]"
            />
          </div>
          {loadingPosts && <div className="text-sm text-gray-500">Loading posts...</div>}
          {!loadingPosts && recentPosts.length === 0 && (
            <div className="text-sm text-gray-500">No posts to display yet.</div>
          )}
          <div className="space-y-3">
            {recentPosts.map((post) => (
              <div
                key={post.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedPostId(post.id)}
                className={`w-full rounded-xl border px-4 py-3 text-left transition cursor-pointer ${
                  selectedPostId === post.id ? "border-blue-300 bg-blue-50" : "border-gray-100 bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="text-sm font-black text-gray-900">{post.title || "Untitled post"}</div>
                  <span
                    className={`px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-[0.3em] ${
                      STATUS_LABELS[post.status]?.color || "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {STATUS_LABELS[post.status]?.text || post.status || "draft"}
                  </span>
                </div>
                <div className="text-[10px] text-gray-500 mt-1 line-clamp-2">{post.caption}</div>
                <div className="text-[10px] text-gray-400 mt-1 flex items-center gap-2">
                  <span>Workspace {post.workspace_name || post.workspace}</span>
                  <span>·</span>
                  <span>{new Date(post.created_at).toLocaleString()}</span>
                </div>
                <div className="mt-2 text-[10px] text-blue-600 uppercase tracking-[0.2em] font-black">
                  View details →
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={(event) => {
                      event.stopPropagation();
                      handleCopyPostToForm(post);
                    }}
                  >
                    Load into draft
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(event) => {
                      event.stopPropagation();
                      handleEditPost(post.id);
                    }}
                  >
                    Edit post
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>

          <section className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Post history</p>
              <h2 className="text-xl font-black text-gray-900">Revisions</h2>
            </div>
            {selectedPost && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-gray-500">
                  Selected: {selectedPost.title || "Untitled post"}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleCopyPostToForm(selectedPost)}
                  >
                    Copy to form
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleEditPost(selectedPost.id)}
                  >
                    Edit selected
                  </Button>
                </div>
              </div>
            )}
            {!selectedPost && (
              <div className="text-sm text-gray-500">Select a post to see its history.</div>
            )}
          {selectedPost && loadingRevisions && (
            <div className="text-sm text-gray-500">Loading revisions...</div>
          )}
          {selectedPost && !loadingRevisions && revisions.length === 0 && (
            <div className="text-sm text-gray-500">No revisions logged for this post.</div>
          )}
          <div className="space-y-3 max-h-[420px] overflow-y-auto">
            {selectedPost && revisions.map((rev) => (
              <div key={rev.id} className="rounded-xl border border-gray-100 bg-gray-50 p-3">
                <div className="text-[11px] font-black text-gray-500 uppercase">
                  {rev.change_type} · {new Date(rev.created_at).toLocaleString()}
                </div>
                <pre className="mt-2 text-[10px] text-gray-700 whitespace-pre-wrap">
                  {JSON.stringify(rev.snapshot || {}, null, 2)}
                </pre>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-gray-100 bg-white p-6 space-y-5">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Create new post + Spintax preview</p>
          <h2 className="text-xl font-black text-gray-900">Generate sample variations</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Title</label>
              <input
                value={formState.title}
                onChange={(event) => setFormState((prev) => ({ ...prev, title: event.target.value }))}
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
                placeholder="Enter a concise title"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Caption (spintax)</label>
              <textarea
                value={formState.caption}
                onChange={(event) => setFormState((prev) => ({ ...prev, caption: event.target.value }))}
                rows={4}
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
                placeholder="Use {options|variants} here"
              />
              <div className="text-[10px] text-gray-400 mt-1">
                Add spintax blocks to preview multiple variations. Try braces with pipes, e.g. {"{fast|speedy} sale"}.
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <select
                value={formState.workspace}
                onChange={(event) => setFormState((prev) => ({ ...prev, workspace: event.target.value }))}
                className="rounded-xl border border-gray-200 px-3 py-2 text-sm"
              >
                <option value="">Workspace</option>
                {workspacesList.map((workspace) => (
                  <option key={workspace.id} value={workspace.id}>
                    {workspace.name}
                  </option>
                ))}
              </select>
              <select
                value={formState.account}
                onChange={(event) => setFormState((prev) => ({ ...prev, account: event.target.value }))}
                className="rounded-xl border border-gray-200 px-3 py-2 text-sm"
              >
                <option value="">Target account</option>
                {accountsList.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.username} ({account.platform_name})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Button onClick={handlePreviewSpintax} isLoading={previewLoading}>
                Refresh preview
              </Button>
              <Button variant="secondary" onClick={handleCreatePost} isLoading={creating}>
                Save as draft
              </Button>
            </div>
            <div className="text-[10px] text-gray-500">
              Previewed variations are generated server-side so you can copy them to new drafts quickly.
            </div>
            <div className="space-y-2">
              {variations.length === 0 && (
                <div className="text-sm text-gray-500">No variations yet. Generate to see five samples.</div>
              )}
              {variations.map((variant, index) => (
              <div key={`${variant}-${index}`} className="rounded-xl border border-gray-100 bg-gray-50 p-3 text-sm">
                <div className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">
                  Sample {index + 1}
                </div>
                <p className="text-gray-900 mt-1">{variant}</p>
                <div className="mt-2 flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => handleUseVariation(variant)}>
                    Copy to caption
                  </Button>
                </div>
              </div>
            ))}
          </div>
          </div>
        </div>
      </section>
    </PageContainer>
  );
}
