import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import socialApi from "../../api/socialApi";
import { useAuth } from "../../context/AuthContext";
import Button from "../../components/ui/Button";

const statusPills = {
  draft: "bg-gray-100 text-gray-700",
  review: "bg-purple-100 text-purple-800",
  approved: "bg-emerald-100 text-emerald-800",
  scheduled: "bg-amber-100 text-amber-800",
  processing: "bg-blue-100 text-blue-800",
  published: "bg-blue-100 text-blue-800",
  failed: "bg-red-100 text-red-800",
};

const normalizeList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.results)) return payload.data.results;
  return [];
};

const SocialWorkflow = () => {
  const [posts, setPosts] = useState([]);
  const [workspaces, setWorkspaces] = useState([]);
  const [members, setMembers] = useState([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [status, setStatus] = useState("review");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState({});
  const [bulkScheduleAt, setBulkScheduleAt] = useState("");
  const [currentMember, setCurrentMember] = useState(null);
  const [queueStartAt, setQueueStartAt] = useState("");
  const [queueInterval, setQueueInterval] = useState(60);
  const [queueHint, setQueueHint] = useState("");
  const [queueLoading, setQueueLoading] = useState(false);
  const { user } = useAuth();
  const workspacesList = Array.isArray(workspaces) ? workspaces : [];
  const membersList = Array.isArray(members) ? members : [];

  const filtered = useMemo(() => {
    if (!query.trim()) return posts;
    const q = query.toLowerCase();
    return posts.filter((p) =>
      [p.title, p.caption, p.status].join(" ").toLowerCase().includes(q)
    );
  }, [posts, query]);

  useEffect(() => {
    const init = async () => {
      try {
        const wsRes = await socialApi.getWorkspaces();
        const wsList = normalizeList(wsRes.data);
        setWorkspaces(wsList);
        if (wsList.length) {
          setWorkspaceId(wsList[0].id);
        }
      } catch (err) {
        setError("Failed to load workspaces.");
      }
    };
    init();
  }, []);

  useEffect(() => {
    if (!workspaceId) return;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const [postsRes, membersRes] = await Promise.all([
          socialApi.getPosts({ workspace: workspaceId, status }),
          socialApi.getWorkspaceMembers(workspaceId),
        ]);
        const postsList = normalizeList(postsRes.data);
        const membersList = normalizeList(membersRes.data);
        setPosts(postsList);
        setMembers(membersList);
        const me = membersList.find((m) => String(m.user) === String(user?.user_id));
        setCurrentMember(me || null);
      } catch (err) {
        setError("Failed to load workflow items.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [workspaceId, status, user?.user_id]);

  const can = (perm) => {
    if (!currentMember) return false;
    const role = (currentMember.role || "").toLowerCase();
    const perms = currentMember.custom_role_permissions || {};
    if (perms[perm]) return true;
    if (perm === "review") return ["admin", "editor", "creator", "reviewer", "publisher"].includes(role);
    if (perm === "approve") return ["admin", "approver", "publisher"].includes(role);
    if (perm === "publish") return ["admin", "publisher"].includes(role);
    return false;
  };

  const updateStatus = async (postId, nextStatus) => {
    setSavingId(postId);
    try {
      await socialApi.updatePost(postId, { status: nextStatus });
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, status: nextStatus } : p)));
    } catch (err) {
      alert("Status update failed.");
    } finally {
      setSavingId(null);
    }
  };

  const updateAssignee = async (postId, assignedTo) => {
    setSavingId(postId);
    try {
      await socialApi.updatePost(postId, { assigned_to: assignedTo || null });
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, assigned_to: assignedTo } : p)));
    } catch (err) {
      alert("Assignment failed.");
    } finally {
      setSavingId(null);
    }
  };

  const toggleSelected = (postId) => {
    setSelected((prev) => ({ ...prev, [postId]: !prev[postId] }));
  };

  const selectAll = (checked) => {
    if (!checked) {
      setSelected({});
      return;
    }
    const next = {};
    filtered.forEach((p) => {
      next[p.id] = true;
    });
    setSelected(next);
  };

  const bulkUpdateStatus = async (nextStatus) => {
    const ids = Object.keys(selected).filter((id) => selected[id]);
    if (!ids.length) return;
    if (!window.confirm(`Set ${ids.length} post(s) to ${nextStatus}?`)) return;
    setSavingId("bulk");
    try {
      for (const id of ids) {
        await socialApi.updatePost(id, { status: nextStatus });
      }
      setPosts((prev) =>
        prev.map((p) =>
          ids.includes(String(p.id)) ? { ...p, status: nextStatus } : p
        )
      );
      setSelected({});
    } catch (err) {
      alert("Bulk update failed.");
    } finally {
      setSavingId(null);
    }
  };

  const bulkScheduleSelected = async () => {
    const ids = Object.keys(selected).filter((id) => selected[id]);
    if (!ids.length) return;
    if (!bulkScheduleAt) {
      alert("Pick a schedule time first.");
      return;
    }
    if (!window.confirm(`Schedule ${ids.length} post(s)?`)) return;
    setSavingId("bulk");
    try {
      for (const id of ids) {
        await socialApi.updatePost(id, { status: "scheduled", scheduled_at: bulkScheduleAt });
      }
      setPosts((prev) =>
        prev.map((p) =>
          ids.includes(String(p.id)) ? { ...p, status: "scheduled", scheduled_at: bulkScheduleAt } : p
        )
      );
      setSelected({});
    } catch (err) {
      alert("Bulk schedule failed.");
    } finally {
      setSavingId(null);
    }
  };

  const bulkPublishSelected = async () => {
    const ids = Object.keys(selected).filter((id) => selected[id]);
    if (!ids.length) return;
    if (!window.confirm(`Publish ${ids.length} post(s) now?`)) return;
    setSavingId("bulk");
    try {
      for (const id of ids) {
        await socialApi.publishNow(id);
      }
      setSelected({});
    } catch (err) {
      alert("Bulk publish failed.");
    } finally {
      setSavingId(null);
    }
  };

  const handleQueueSchedule = async () => {
    const ids = Object.keys(selected).filter((id) => selected[id]);
    if (!ids.length) {
      setQueueHint("Select posts before queueing.");
      return;
    }
    const start = queueStartAt || queueNextSlot;
    if (!start) {
      setQueueHint("Queue start time is required.");
      return;
    }
    setQueueLoading(true);
    try {
      await socialApi.bulkSchedulePosts({
        post_ids: ids,
        start_time: new Date(start).toISOString(),
        interval_minutes: queueInterval || 60,
        timezone: selectedWorkspace?.timezone || "UTC",
      });
      setQueueHint(`Queued ${ids.length} posts starting ${new Date(start).toLocaleString()}`);
      setSelected({});
    } catch (err) {
      alert("Queue scheduling failed.");
    } finally {
      setQueueLoading(false);
    }
  };

  const computeSla = (post) => {
    if (!post.sla_due_at) return { label: "No SLA", overdue: false, className: "bg-gray-100 text-gray-600" };
    const due = new Date(post.sla_due_at);
    const now = new Date();
    const diffHours = (due - now) / (1000 * 60 * 60);
    if (diffHours < 0) {
      return { label: `Overdue ${Math.abs(Math.round(diffHours))}h`, overdue: true, className: "bg-red-100 text-red-700" };
    }
    if (diffHours < 24) {
      return { label: `Due ${Math.round(diffHours)}h`, overdue: false, className: "bg-amber-100 text-amber-700" };
    }
    return { label: `Due ${Math.round(diffHours / 24)}d`, overdue: false, className: "bg-emerald-100 text-emerald-700" };
  };

  const escalatePost = async (post) => {
    const manager = membersList.find((m) => ["manager", "approver"].includes(String(m.role).toLowerCase()));
    const nextLevel = (post.escalation_level || 0) + 1;
    const payload = {
      escalation_level: nextLevel,
      assigned_to: manager ? manager.id : post.assigned_to,
      last_activity_at: new Date().toISOString(),
    };
    setSavingId(post.id);
    try {
      await socialApi.updatePost(post.id, payload);
      setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, ...payload } : p)));
    } catch (err) {
      alert("Escalation failed.");
    } finally {
      setSavingId(null);
    }
  };

  const slaSummary = useMemo(() => {
    let overdue = 0;
    let dueSoon = 0;
    let onTime = 0;
    let escalated = 0;
    filtered.forEach((p) => {
      const sla = computeSla(p);
      if (p.escalation_level && p.escalation_level > 0) escalated += 1;
      if (sla.overdue) overdue += 1;
      else if (sla.label.startsWith("Due") && sla.label.includes("h")) dueSoon += 1;
      else if (!sla.overdue && sla.label !== "No SLA") onTime += 1;
    });
    return { overdue, dueSoon, onTime, escalated };
  }, [filtered]);

  const selectedWorkspace = workspacesList.find((ws) => String(ws.id) === String(workspaceId));
  const queueNextSlot = useMemo(() => {
    if (queueStartAt) return queueStartAt;
    const now = new Date();
    now.setMinutes(Math.ceil(now.getMinutes() / 15) * 15);
    now.setSeconds(0, 0);
    return now.toISOString().slice(0, 16);
  }, [queueStartAt]);
  const queueStats = useMemo(() => {
    const totals = { draft: 0, review: 0, approved: 0, scheduled: 0 };
    filtered.forEach((post) => {
      const slot = totals[post.status];
      if (slot !== undefined) totals[post.status] += 1;
    });
    return totals;
  }, [filtered]);
  const tasksByMember = useMemo(() => {
    const map = {};
    filtered.forEach((post) => {
      const assignee = post.assigned_to || "unassigned";
      map[assignee] = (map[assignee] || 0) + 1;
    });
    const entries = Object.entries(map).map(([key, count]) => {
      const member = membersList.find((m) => String(m.id) === key);
      return { name: member?.user_email || `Member ${key}`, count };
    });
    return entries.sort((a, b) => b.count - a.count).slice(0, 5);
  }, [filtered, membersList]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black text-gray-900 uppercase tracking-tighter">Workflow</h1>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-1">
          Review, approve, and schedule posts
        </p>
      </div>

      <div className="flex flex-col md:flex-row gap-3" data-tour="social-workflow-filter">
        <select
          value={workspaceId}
          onChange={(e) => setWorkspaceId(e.target.value)}
          className="px-4 py-2 rounded-xl border border-gray-200 text-sm"
        >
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
          <option value="draft">Draft</option>
          <option value="review">Review</option>
          <option value="approved">Approved</option>
          <option value="scheduled">Scheduled</option>
          <option value="processing">Processing</option>
          <option value="published">Published</option>
          <option value="failed">Failed</option>
        </select>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search posts..."
          className="flex-1 px-4 py-2 rounded-xl border border-gray-200 text-sm"
        />
      </div>

      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
        {loading && <div className="p-6 text-sm text-gray-500">Loading...</div>}
        {error && <div className="p-6 text-sm text-red-600">{error}</div>}
        {!loading && !error && filtered.length === 0 && (
          <div className="p-6 text-sm text-gray-500">No posts found.</div>
        )}

        {!loading && !error && filtered.length > 0 && (
          <div className="divide-y divide-gray-100">
            <div className="p-4 flex flex-wrap items-center gap-3 bg-white border-b border-gray-100">
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">SLA Summary</div>
              <span className="px-2 py-1 rounded-lg text-[10px] font-black uppercase bg-emerald-50 text-emerald-700">
                On-time: {slaSummary.onTime}
              </span>
              <span className="px-2 py-1 rounded-lg text-[10px] font-black uppercase bg-amber-50 text-amber-700">
                Due Soon: {slaSummary.dueSoon}
              </span>
              <span className="px-2 py-1 rounded-lg text-[10px] font-black uppercase bg-red-50 text-red-700">
                Overdue: {slaSummary.overdue}
              </span>
              <span className="px-2 py-1 rounded-lg text-[10px] font-black uppercase bg-purple-50 text-purple-700">
                Escalated: {slaSummary.escalated}
              </span>
            </div>
            <div className="p-4 flex items-center justify-between bg-gray-50" data-tour="social-workflow-bulk">
              <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-gray-500">
                <input
                  type="checkbox"
                  onChange={(e) => selectAll(e.target.checked)}
                  checked={filtered.length > 0 && filtered.every((p) => selected[p.id])}
                />
                Select All
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="datetime-local"
                  value={bulkScheduleAt}
                  onChange={(e) => setBulkScheduleAt(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-gray-200 text-[10px]"
                />
                <button
                  onClick={() => bulkUpdateStatus("review")}
                  disabled={savingId === "bulk" || !can("review")}
                  className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase bg-purple-600 text-white disabled:opacity-60"
                >
                  Move to Review
                </button>
                <button
                  onClick={() => bulkUpdateStatus("approved")}
                  disabled={savingId === "bulk" || !can("approve")}
                  className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase bg-emerald-600 text-white disabled:opacity-60"
                >
                  Approve Selected
                </button>
                <button
                  onClick={bulkScheduleSelected}
                  disabled={savingId === "bulk" || !can("publish")}
                  className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase bg-amber-600 text-white disabled:opacity-60"
                >
                  Schedule Selected
                </button>
                <button
                  onClick={bulkPublishSelected}
                  disabled={savingId === "bulk" || !can("publish")}
                  className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase bg-blue-600 text-white disabled:opacity-60"
                >
                  Publish Selected
                </button>
                <button
                  onClick={() => bulkUpdateStatus("draft")}
                  disabled={savingId === "bulk"}
                  className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase bg-gray-700 text-white disabled:opacity-60"
                >
                  Rework Selected
                </button>
              </div>
            </div>
            {filtered.map((post) => (
              <div key={post.id} className="p-4 flex flex-col md:flex-row md:items-center gap-4">
                <input
                  type="checkbox"
                  checked={!!selected[post.id]}
                  onChange={() => toggleSelected(post.id)}
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-black text-gray-900 truncate">
                    {post.title || "Untitled Post"}
                  </div>
                  <div className="text-[11px] text-gray-500 line-clamp-1">
                    {post.caption || "--"}
                  </div>
                </div>

                <Link
                  to={`/dashboard/social/posts/${post.id}`}
                  className="text-[10px] font-black uppercase tracking-widest text-blue-600"
                >
                  Open Editor
                </Link>

                <div className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${statusPills[post.status] || "bg-gray-100 text-gray-700"}`}>
                  {post.status}
                </div>

                <div className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase ${computeSla(post).className}`}>
                  {computeSla(post).label}
                </div>

                {post.escalation_level ? (
                  <div className="text-[10px] font-black uppercase text-purple-700">
                    Escalated L{post.escalation_level}
                  </div>
                ) : null}

                <select
                  value={post.assigned_to || ""}
                  onChange={(e) => updateAssignee(post.id, e.target.value)}
                  className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  disabled={savingId === post.id}
                >
                  <option value="">Unassigned</option>
                  {membersList.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.user_email || `Member #${m.id}`} ({m.role})
                    </option>
                  ))}
                </select>

                <div className="flex gap-2">
                  <button
                    onClick={() => updateStatus(post.id, "review")}
                    className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase bg-purple-50 text-purple-700"
                    disabled={savingId === post.id || !can("review")}
                  >
                    Review
                  </button>
                  <button
                    onClick={() => updateStatus(post.id, "approved")}
                    className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase bg-emerald-50 text-emerald-700"
                    disabled={savingId === post.id || !can("approve")}
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => updateStatus(post.id, "draft")}
                    className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase bg-gray-50 text-gray-700"
                    disabled={savingId === post.id}
                  >
                    Rework
                  </button>
                  <button
                    onClick={() => escalatePost(post)}
                    className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase bg-purple-50 text-purple-700"
                    disabled={savingId === post.id || !can("approve")}
                  >
                    Escalate
                  </button>
                </div>
              </div>
            ))}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4 px-4 py-6">
              <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Queue Scheduler</p>
                    <p className="text-[11px] text-gray-500">Roll selected posts into the next batch.</p>
                  </div>
                  <span className="text-[10px] font-black uppercase text-gray-400">
                    {queueStats.review || 0} awaiting queue
                  </span>
                </div>
                <label className="text-[10px] font-black uppercase text-gray-400">Start time</label>
                <input
                  type="datetime-local"
                  value={queueNextSlot}
                  onChange={(e) => setQueueStartAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                />
                <label className="text-[10px] font-black uppercase text-gray-400">Interval mins</label>
                <input
                  type="number"
                  min={5}
                  value={queueInterval}
                  onChange={(e) => setQueueInterval(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                />
                <Button
                  className="w-full"
                  onClick={handleQueueSchedule}
                  isLoading={queueLoading}
                  disabled={queueLoading}
                >
                  Queue selected posts
                </Button>
                {queueHint && <div className="text-[10px] text-gray-500">{queueHint}</div>}
              </div>
              <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Task board</p>
                  <p className="text-[11px] text-gray-500">Workload per collaborator</p>
                </div>
                <div className="space-y-3">
                  {tasksByMember.length === 0 && (
                    <div className="text-[11px] text-gray-500">No assignments yet.</div>
                  )}
                  {tasksByMember.map((member) => (
                    <div key={member.name} className="flex items-center justify-between text-sm">
                      <span className="font-black text-gray-900">{member.name}</span>
                      <span className="text-[10px] text-gray-500">{member.count} task(s)</span>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-dashed border-gray-200 p-3 text-[10px] text-gray-500">
                  Active workspace: {selectedWorkspace?.name || 'Global'}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SocialWorkflow;
