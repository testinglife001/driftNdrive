import React, { useEffect, useMemo, useState } from "react";
import socialApi from "../../api/socialApi";

const STATUS_OPTIONS = ["queued", "success", "failed", "retry_scheduled"];

const normalizeList = (payload) => payload?.results || payload || [];

export default function SocialPublishLogs() {
  const [logs, setLogs] = useState([]);
  const [workspaces, setWorkspaces] = useState([]);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [nextUrl, setNextUrl] = useState(null);
  const [prevUrl, setPrevUrl] = useState(null);

  const [workspaceId, setWorkspaceId] = useState("");
  const [postId, setPostId] = useState("");
  const [status, setStatus] = useState("");
  const [platform, setPlatform] = useState("");
  const [queueState, setQueueState] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const loadWorkspaces = async () => {
    const res = await socialApi.getWorkspaces();
    setWorkspaces(normalizeList(res.data));
  };

  const loadPosts = async (workspace) => {
    const params = workspace ? { workspace, ordering: "next_retry_at" } : { ordering: "next_retry_at" };
    const res = await socialApi.getPosts(params);
    setPosts(normalizeList(res.data));
  };

  const buildParams = () => {
    const params = {};
    if (workspaceId) params.workspace = workspaceId;
    if (postId) params.post = postId;
    if (status) params.status = status;
    if (platform) params.platform = platform;
    if (dateFrom) params.date_from = dateFrom;
    if (dateTo) params.date_to = dateTo;
    return params;
  };

  const loadLogs = async (customParams) => {
    setLoading(true);
    setError("");
    try {
      const res = await socialApi.getPublishAttemptLogs(customParams || buildParams());
      const payload = res.data || {};
      setLogs(normalizeList(payload));
      setNextUrl(payload.next || null);
      setPrevUrl(payload.previous || null);
    } catch (err) {
      console.error("Failed to load publish logs:", err);
      setError("Failed to load publish logs.");
      setLogs([]);
      setNextUrl(null);
      setPrevUrl(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        await loadWorkspaces();
        await loadPosts("");
      } catch (err) {
        console.error("Failed to load filters:", err);
      }
    };
    init();
  }, []);

  useEffect(() => {
    setPostId("");
    loadPosts(workspaceId).catch((err) => {
      console.error("Failed to load posts:", err);
      setPosts([]);
    });
  }, [workspaceId]);

  useEffect(() => {
    loadLogs();
  }, [workspaceId, postId, status, platform, dateFrom, dateTo]);

  const platformOptions = useMemo(() => {
    const values = new Set(logs.map((log) => log.platform).filter(Boolean));
    return Array.from(values).sort();
  }, [logs]);

  const postMap = useMemo(() => {
    const map = new Map();
    posts.forEach((p) => {
      map.set(String(p.id), {
        title: p.title || `Post #${p.id}`,
        queue_state: p.queue_state || "idle",
        next_retry_at: p.next_retry_at || null,
      });
    });
    return map;
  }, [posts]);

  const queueStateOptions = useMemo(() => {
    const values = new Set(posts.map((p) => p.queue_state).filter(Boolean));
    return Array.from(values).sort();
  }, [posts]);

  const filteredLogs = useMemo(() => {
    if (!queueState) return logs;
    return logs.filter((log) => {
      const postMeta = postMap.get(String(log.post));
      return postMeta?.queue_state === queueState;
    });
  }, [logs, postMap, queueState]);

  const goToPage = async (url) => {
    if (!url) return;
    setLoading(true);
    setError("");
    try {
      const queryString = url.includes("?") ? url.split("?")[1] : "";
      const params = new URLSearchParams(queryString);
      const pageParams = {};
      params.forEach((value, key) => {
        pageParams[key] = value;
      });
      const res = await socialApi.getPublishAttemptLogs(pageParams);
      const payload = res.data || {};
      setLogs(normalizeList(payload));
      setNextUrl(payload.next || null);
      setPrevUrl(payload.previous || null);
    } catch (err) {
      console.error("Failed to load log page:", err);
      setError("Failed to load log page.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black text-gray-900 uppercase tracking-tighter">Publish Logs</h1>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-1">
          Publish attempt stream with workspace/post/status/platform/date filters
        </p>
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-4">
        <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-7">
          <select value={workspaceId} onChange={(e) => setWorkspaceId(e.target.value)} className="px-3 py-2 rounded-xl border border-gray-200 text-sm">
            <option value="">All workspaces</option>
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>{ws.name || `Workspace ${ws.id}`}</option>
            ))}
          </select>
          <select value={postId} onChange={(e) => setPostId(e.target.value)} className="px-3 py-2 rounded-xl border border-gray-200 text-sm">
            <option value="">All posts</option>
            {posts.map((post) => (
              <option key={post.id} value={post.id}>{post.title || `Post #${post.id}`}</option>
            ))}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2 rounded-xl border border-gray-200 text-sm">
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
          <select value={platform} onChange={(e) => setPlatform(e.target.value)} className="px-3 py-2 rounded-xl border border-gray-200 text-sm">
            <option value="">All platforms</option>
            {platformOptions.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
          <select value={queueState} onChange={(e) => setQueueState(e.target.value)} className="px-3 py-2 rounded-xl border border-gray-200 text-sm">
            <option value="">All queue states</option>
            {queueStateOptions.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="px-3 py-2 rounded-xl border border-gray-200 text-sm" />
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="px-3 py-2 rounded-xl border border-gray-200 text-sm" />
        </div>
      </div>

      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
        {loading && <div className="p-6 text-sm text-gray-500">Loading logs...</div>}
        {!loading && error && <div className="p-6 text-sm text-red-600">{error}</div>}
        {!loading && !error && filteredLogs.length === 0 && <div className="p-6 text-sm text-gray-500">No logs found.</div>}
        {!loading && !error && filteredLogs.length > 0 && (
          <div className="divide-y divide-gray-100">
            {filteredLogs.map((log) => (
              <div key={log.id} className="p-4 space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-500">
                  <span>{log.created_at || "-"}</span>
                  <span className="rounded-full border border-gray-200 px-2 py-0.5 uppercase">{log.platform || "unknown"}</span>
                  <span className="rounded-full border border-gray-200 px-2 py-0.5">{log.status || "-"}</span>
                  <span>Attempt #{log.attempt_no ?? "-"}</span>
                  <span>Retry {log.retry_count ?? 0}</span>
                </div>
                <div className="text-sm font-black text-gray-900">{postMap.get(String(log.post))?.title || `Post #${log.post}`}</div>
                <div className="text-[11px] text-gray-500">
                  Queue: {postMap.get(String(log.post))?.queue_state || "idle"}
                  {postMap.get(String(log.post))?.next_retry_at ? ` · Next retry: ${new Date(postMap.get(String(log.post)).next_retry_at).toLocaleString()}` : ""}
                </div>
                <div className="text-[12px] text-gray-700">{log.event_type || "-"} · {log.message || "No message"}</div>
                {(log.error_type || log.error_code) && (
                  <div className="text-[11px] text-amber-700">Error: {log.error_type || "-"} {log.error_code ? `(${log.error_code})` : ""}</div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          className="px-3 py-2 rounded-lg border border-gray-300 text-sm disabled:opacity-50"
          disabled={!prevUrl || loading}
          onClick={() => goToPage(prevUrl)}
        >
          Previous
        </button>
        <button
          type="button"
          className="px-3 py-2 rounded-lg border border-gray-300 text-sm disabled:opacity-50"
          disabled={!nextUrl || loading}
          onClick={() => goToPage(nextUrl)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
