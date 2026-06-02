import React, { useEffect, useMemo, useState } from "react";
import socialApi from "../../api/socialApi";
import SocialPostCard from "../../components/social/posts/SocialPostCard";
import Button from "../../components/ui/Button";
import { Link } from "react-router-dom";
import { canPublishFromPost, validateBulkTransition } from "./guardrails";

const STATUS_ORDER = [
  { key: "draft", label: "Drafts" },
  { key: "review", label: "In Review" },
  { key: "approved", label: "Approved" },
  { key: "scheduled", label: "Scheduled" },
  { key: "published", label: "Published" },
  { key: "failed", label: "Errors" },
];

export default function SocialPostManager() {
  const [posts, setPosts] = useState([]);
  const [workspaces, setWorkspaces] = useState([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [status, setStatus] = useState("draft");
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState("");

  const extractError = (err, fallback = "Action failed.") =>
    err?.response?.data?.detail ||
    err?.response?.data?.message ||
    (typeof err?.response?.data === "string" ? err.response.data : null) ||
    fallback;

  const normalizeList = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.results)) return payload.results;
    return [];
  };

  const load = async () => {
    setLoading(true);
    try {
      const [postRes, wsRes] = await Promise.all([
        socialApi.getPosts({ workspace: workspaceId || undefined, status: status || undefined }),
        socialApi.getWorkspaces(),
      ]);
      setPosts(normalizeList(postRes.data));
      const ws = normalizeList(wsRes.data);
      setWorkspaces(ws);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [workspaceId, status]);

  const statusCounts = useMemo(() => {
    return posts.reduce((acc, post) => {
      acc[post.status] = (acc[post.status] || 0) + 1;
      return acc;
    }, {});
  }, [posts]);

  const draftsByWorkspace = useMemo(() => {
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
    return Array.from(map.values());
  }, [posts]);

  const handleStatusChange = async (postId, nextStatus) => {
    if (!postId) return;
    setLoading(true);
    try {
      await socialApi.updatePost(postId, { status: nextStatus });
      setActionError("");
    } catch (err) {
      setActionError(extractError(err, "Unable to update post status."));
    } finally {
      load();
    }
  };

  const handleRequestReview = (postId) => handleStatusChange(postId, "review");
  const handleApprove = (postId) => handleStatusChange(postId, "approved");

  const handleBulkTransition = async (fromStatus, toStatus) => {
    const { targets, invalid, locked } = validateBulkTransition(posts, fromStatus, toStatus);
    if (!targets.length) return;
    if (invalid.length) {
      setActionError(`Bulk transition blocked: ${invalid.length} post(s) cannot move ${fromStatus} -> ${toStatus}.`);
      return;
    }
    if (locked.length) {
      setActionError(`Bulk transition blocked: ${locked.length} post(s) are processing-locked.`);
      return;
    }
    setLoading(true);
    try {
      await Promise.all(targets.map((post) => socialApi.updatePost(post.id, { status: toStatus })));
      setActionError("");
    } catch (err) {
      setActionError(extractError(err, "Bulk transition failed."));
    } finally {
      load();
    }
  };

  const handleDelete = async (id) => {
    try {
      await socialApi.deletePost(id);
      setActionError("");
      load();
    } catch (err) {
      setActionError(extractError(err, "Delete failed."));
    }
  };

  const handlePublish = async (id) => {
    const post = posts.find((p) => p.id === id);
    const permission = canPublishFromPost(post);
    if (!permission.allowed) {
      setActionError(permission.reason);
      return;
    }
    try {
      await socialApi.publishNow(id);
      setActionError("");
      load();
    } catch (err) {
      setActionError(extractError(err, "Publish failed."));
    }
  };

  const workspacesList = Array.isArray(workspaces) ? workspaces : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-gray-900 uppercase tracking-tighter">Post Manager</h1>
          <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-1">
            Manage drafts, reviews, and scheduled posts
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/dashboard/social/posts/new">
            <Button>New Post</Button>
          </Link>
          <Link to="/dashboard/social/post-history">
            <Button variant="secondary">History & Spintax</Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <select
          value={workspaceId}
          onChange={(e) => setWorkspaceId(e.target.value)}
          className="px-4 py-2 rounded-xl border border-gray-200 text-sm"
        >
          <option value="">All Workspaces</option>
          {workspacesList.map((ws) => (
            <option key={ws.id} value={ws.id}>
              {ws.name}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-4 py-2 rounded-xl border border-gray-200 text-sm"
        >
          <option value="">All Status</option>
          <option value="draft">Draft</option>
          <option value="review">Review</option>
          <option value="approved">Approved</option>
          <option value="scheduled">Scheduled</option>
          <option value="processing">Processing</option>
          <option value="published">Published</option>
          <option value="failed">Failed</option>
        </select>
      </div>
      {actionError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </div>
      )}

      <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Workflow SLAs</p>
            <h2 className="text-base font-black text-gray-900">Review → Approval → Publish</h2>
          </div>
          <span className="text-[11px] font-bold text-blue-600">
            {posts.length} posts tracked
          </span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {STATUS_ORDER.map((item) => (
            <div key={item.key} className="rounded-xl border border-gray-100 p-3">
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">{item.label}</div>
              <div className="text-2xl font-black text-gray-900">{statusCounts[item.key] || 0}</div>
              {item.key === "draft" && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-3 w-full"
                  onClick={() => handleBulkTransition("draft", "review")}
                  disabled={!statusCounts.draft}
                >
                  Submit to Review
                </Button>
              )}
              {item.key === "review" && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-3 w-full"
                  onClick={() => handleBulkTransition("review", "approved")}
                  disabled={!statusCounts.review}
                >
                  Approve All
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Drafts By Workspace</p>
            <h2 className="text-base font-black text-gray-900">Draft rollups</h2>
          </div>
          <span className="text-[11px] font-bold text-gray-500">
            {draftsByWorkspace.reduce((sum, ws) => sum + ws.posts.length, 0)} drafts
          </span>
        </div>
        {draftsByWorkspace.length === 0 && (
          <div className="text-sm text-gray-500">No drafts yet.</div>
        )}
        {draftsByWorkspace.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {draftsByWorkspace.map((ws) => (
              <div key={ws.id} className="rounded-xl border border-gray-100 p-4">
                <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                  {ws.name}
                </div>
                <div className="text-2xl font-black text-gray-900">{ws.posts.length}</div>
                <div className="mt-3 space-y-2">
                  {ws.posts.slice(0, 3).map((post) => (
                    <div key={post.id} className="flex items-center justify-between text-xs text-gray-600">
                      <span className="truncate">{post.title || "Untitled draft"}</span>
                      <button
                        className="text-[10px] font-black uppercase text-blue-600"
                        onClick={() => (window.location.href = `/dashboard/social/posts/${post.id}`)}
                      >
                        Open
                      </button>
                    </div>
                  ))}
                  {ws.posts.length > 3 && (
                    <div className="text-[10px] text-gray-400">
                      +{ws.posts.length - 3} more drafts
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="p-6 text-sm text-gray-500">Loading...</div>
      ) : posts.length === 0 ? (
        <div className="p-6 text-sm text-gray-500">No posts found.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map((post) => (
            <SocialPostCard
              key={post.id}
              post={post}
              onEdit={(p) => (window.location.href = `/dashboard/social/posts/${p.id}`)}
              onPreview={(p) => (window.location.href = `/dashboard/social/posts/${p.id}/preview`)}
              onDelete={handleDelete}
              onPublish={handlePublish}
              onRequestReview={handleRequestReview}
              onApprove={handleApprove}
            />
          ))}
        </div>
      )}
    </div>
  );
}
