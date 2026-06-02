import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Clock } from "lucide-react";
import socialApi from "../../api/socialApi";

const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const timeSlots = ["09:00", "12:00", "15:00", "18:00"];

const SocialPublishCalendar = () => {
  const [current, setCurrent] = useState(new Date());
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [draggingId, setDraggingId] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [modalPost, setModalPost] = useState(null);
  const [modalDate, setModalDate] = useState(null);
  const [modalTime, setModalTime] = useState("09:00");
  const [saving, setSaving] = useState(false);
  const [workspaces, setWorkspaces] = useState([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [platforms, setPlatforms] = useState([]);
  const [platformCode, setPlatformCode] = useState("");
  const [slotConfig, setSlotConfig] = useState({
    defaultSlots: timeSlots,
    platformSlots: {},
    platformGlobalSlots: {},
  });
  const [campaigns, setCampaigns] = useState([]);
  const [bulkPosts, setBulkPosts] = useState([]);
  const [bulkSelected, setBulkSelected] = useState([]);
  const [bulkStart, setBulkStart] = useState("");
  const [bulkInterval, setBulkInterval] = useState(60);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [queueHint, setQueueHint] = useState("");
  const [queueing, setQueueing] = useState(false);
  const selectedWorkspace = workspaces.find((w) => String(w.id) === String(workspaceId));

  const year = current.getFullYear();
  const month = current.getMonth();

  useEffect(() => {
    const init = async () => {
      try {
        const [wsRes, platformRes, campRes] = await Promise.all([
          socialApi.getWorkspaces(),
          socialApi.getPlatforms(),
          socialApi.getCampaigns(),
        ]);
        setWorkspaces(wsRes.data || []);
        if (wsRes.data?.length) setWorkspaceId(wsRes.data[0].id);
        setPlatforms(platformRes.data || []);
        setCampaigns(campRes.data.results || campRes.data || []);
      } catch (err) {
        // ignore
      }
    };
    init();
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await socialApi.getPosts({ status: "scheduled", workspace: workspaceId || undefined });
        setPosts(res.data.results || res.data || []);
        const bulkRes = await socialApi.getPosts({ workspace: workspaceId || undefined });
        const list = bulkRes.data.results || bulkRes.data || [];
        setBulkPosts(list.filter((p) => ["draft", "review", "approved"].includes(p.status)));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [workspaceId, platformCode]);

  useEffect(() => {
    const load = async () => {
      if (!workspaceId) return;
      try {
        const res = await socialApi.getWorkspaceCredentials({ workspace: workspaceId });
        const creds = (res.data.results || res.data || [])[0];
        setSlotConfig((prev) => ({
          ...prev,
          defaultSlots: (creds?.default_time_slots && creds.default_time_slots.length) ? creds.default_time_slots : timeSlots,
          platformSlots: creds?.platform_time_slots || {},
        }));
      } catch (err) {
        // ignore
      }
    };
    load();
  }, [workspaceId, platformCode]);

  useEffect(() => {
    const map = {};
    platforms.forEach((p) => {
      if (p.code && p.time_slots?.length) map[p.code] = p.time_slots;
    });
    setSlotConfig((prev) => ({ ...prev, platformGlobalSlots: map }));
  }, [platforms, platformCode]);

  const grid = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const start = new Date(firstDay);
    start.setDate(start.getDate() - start.getDay());

    const cells = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      cells.push(d);
    }
    return cells;
  }, [year, month]);

  const filteredPosts = useMemo(() => {
    if (!platformCode) return posts;
    return posts.filter((p) => p.account_details?.platform_code === platformCode);
  }, [posts, platformCode]);

  const postsByDate = useMemo(() => {
    const map = {};
    filteredPosts.forEach((p) => {
      if (!p.scheduled_at) return;
      const key = new Date(p.scheduled_at).toISOString().slice(0, 10);
      map[key] = map[key] || [];
      map[key].push(p);
    });
    return map;
  }, [filteredPosts]);

const activeSlots = useMemo(() => {
    if (platformCode) {
      return (
        slotConfig.platformSlots[platformCode] ||
        slotConfig.platformGlobalSlots[platformCode] ||
        slotConfig.defaultSlots ||
        timeSlots
      );
    }
    return slotConfig.defaultSlots || timeSlots;
  }, [platformCode, slotConfig]);

  const computeNextSlotTime = useCallback(() => {
    if (!activeSlots.length) return null;
    const now = new Date();
    const upcomingSlot = activeSlots.find((slot) => {
      const [hour, minute] = slot.split(":").map((v) => Number(v));
      if (hour > now.getHours()) return true;
      if (hour === now.getHours() && minute > now.getMinutes()) return true;
      return false;
    });
    const baseDate = upcomingSlot ? now : new Date(now.getTime() + 24 * 60 * 60 * 1000);
    return buildRescheduledAt(baseDate, upcomingSlot || activeSlots[0]);
  }, [activeSlots]);

  const nextSlotDisplay = useMemo(() => {
    const slot = computeNextSlotTime();
    return slot ? new Date(slot).toLocaleString() : "No slot configured";
  }, [computeNextSlotTime]);

  const scheduledCount = useMemo(() => posts.filter((p) => p.status === "scheduled").length, [posts]);
  const reviewQueueCount = useMemo(() => posts.filter((p) => ["review", "approved"].includes(p.status)).length, [posts]);
  const failedCount = useMemo(() => posts.filter((p) => p.status === "failed").length, [posts]);
  const totalTracked = posts.length;
  const slaOnTime = totalTracked ? Math.min(100, Math.round((scheduledCount / Math.max(1, totalTracked)) * 100)) : 100;

  const campaignMap = useMemo(() => {
    const map = {};
    campaigns.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [campaigns]);

  const allowedSlotsForPost = (post) => {
    if (post.time_slots_override && post.time_slots_override.length) {
      return post.time_slots_override;
    }
    const campSlots = [];
    (post.campaign_ids || []).forEach((cid) => {
      const c = campaignMap[cid];
      if (!c) return;
      if (c.time_slots?.length) campSlots.push(...c.time_slots);
      if (platformCode && c.platform_time_slots?.[platformCode]) {
        campSlots.push(...c.platform_time_slots[platformCode]);
      }
    });
    if (campSlots.length) return campSlots;
    return activeSlots || [];
  };

  const buildRescheduledAt = (newDate, timeStr) => {
    const [hh, mm] = (timeStr || "09:00").split(":").map((v) => parseInt(v, 10));
    const next = new Date(
      newDate.getFullYear(),
      newDate.getMonth(),
      newDate.getDate(),
      hh || 0,
      mm || 0,
      0,
      0
    );
    return next.toISOString();
  };

  const handleDrop = async (day, evt, slotTime = null) => {
    evt.preventDefault();
    const postId = evt.dataTransfer.getData("text/post-id");
    if (!postId) return;
    const post = posts.find((p) => String(p.id) === String(postId));
    if (!post) return;
    if (slotTime) {
      const allowed = allowedSlotsForPost(post);
      if (allowed.length && !allowed.includes(slotTime)) {
        alert("This time is not allowed for the post.");
        return;
      }
      try {
        const scheduled_at = buildRescheduledAt(day, slotTime);
        await socialApi.updatePost(post.id, { scheduled_at });
        setPosts((prev) =>
          prev.map((p) => (p.id === post.id ? { ...p, scheduled_at } : p))
        );
      } catch (err) {
        alert("Reschedule failed.");
      } finally {
        setDraggingId(null);
      }
      return;
    }
    const base = post.scheduled_at ? new Date(post.scheduled_at) : new Date();
    const baseTime = `${String(base.getHours()).padStart(2, "0")}:${String(base.getMinutes()).padStart(2, "0")}`;
    setModalPost(post);
    setModalDate(day);
    setModalTime(baseTime);
    setShowModal(true);
    setDraggingId(null);
  };

  const handleConfirmReschedule = async () => {
    if (!modalPost || !modalDate) return;
    const allowed = allowedSlotsForPost(modalPost);
    if (allowed.length && !allowed.includes(modalTime)) {
      alert("This time is not allowed for the post.");
      return;
    }
    setSaving(true);
    try {
      const scheduled_at = buildRescheduledAt(modalDate, modalTime);
      await socialApi.updatePost(modalPost.id, { scheduled_at });
      setPosts((prev) =>
        prev.map((p) => (p.id === modalPost.id ? { ...p, scheduled_at } : p))
      );
      setShowModal(false);
      setModalPost(null);
    } catch (err) {
      alert("Reschedule failed.");
    } finally {
      setSaving(false);
    }
  };

  const goMonth = (delta) => {
    const next = new Date(current);
    next.setMonth(next.getMonth() + delta);
    setCurrent(next);
  };

  const toggleBulkSelect = (id) => {
    setBulkSelected((prev) =>
      prev.includes(id) ? prev.filter((pid) => pid !== id) : [...prev, id]
    );
  };

  const handleBulkSchedule = async (startTimeOverride, options = {}) => {
    const startTime = startTimeOverride || bulkStart;
    const selectedIds = [...bulkSelected];
    if (!selectedIds.length || !startTime) {
      setQueueHint("Select posts and a start time.");
      return;
    }
    setBulkSaving(true);
    try {
      await socialApi.bulkSchedulePosts({
        post_ids: selectedIds,
        start_time: startTime,
        interval_minutes: bulkInterval,
        timezone: selectedWorkspace?.timezone || "UTC",
      });
      setBulkSelected([]);
      if (!options.keepStart) setBulkStart("");
      const baseMessage =
        options.message ||
        `Scheduled ${selectedIds.length} posts from ${new Date(startTime).toLocaleString()}`;
      setQueueHint(baseMessage);
    } catch (err) {
      alert("Bulk scheduling failed.");
    } finally {
      setBulkSaving(false);
    }
  };

  const handleQueueSchedule = async () => {
    if (!bulkSelected.length) {
      setQueueHint("Select posts before enqueueing.");
      return;
    }
    const nextSlot = computeNextSlotTime();
    if (!nextSlot) {
      setQueueHint("No active slot configured for this workspace.");
      return;
    }
    const message = `Queued ${bulkSelected.length} post(s) at ${new Date(nextSlot).toLocaleString()}`;
    setQueueing(true);
    await handleBulkSchedule(nextSlot, { message, keepStart: false });
    setQueueing(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-gray-900 uppercase tracking-tighter">Publish Calendar</h1>
          <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-1">
            Scheduled posts overview
          </p>
        </div>
        <div className="flex gap-2">
          <button className="px-3 py-1.5 rounded-xl bg-gray-100 text-xs" onClick={() => goMonth(-1)}>
            Prev
          </button>
          <button className="px-3 py-1.5 rounded-xl bg-gray-100 text-xs" onClick={() => goMonth(1)}>
            Next
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <select
          value={workspaceId}
          onChange={(e) => setWorkspaceId(e.target.value)}
          className="px-4 py-2 rounded-xl border border-gray-200 text-sm"
        >
          {workspaces.map((ws) => (
            <option key={ws.id} value={ws.id}>
              {ws.name}
            </option>
          ))}
        </select>
        <select
          value={platformCode}
          onChange={(e) => setPlatformCode(e.target.value)}
          className="px-4 py-2 rounded-xl border border-gray-200 text-sm"
        >
          <option value="">All Platforms</option>
          {platforms.map((p) => (
            <option key={p.id} value={p.code}>
              {p.username}
            </option>
          ))}
        </select>
        <div className="text-[10px] font-black uppercase tracking-widest text-gray-400 flex items-center">
          Slots: {activeSlots.join(", ")}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-gray-100 bg-gradient-to-br from-white to-blue-50 p-4">
          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-500">SLA on-time</div>
          <div className="text-3xl font-black text-blue-900 mt-2">{slaOnTime}%</div>
          <div className="mt-3 h-2 w-full rounded-full bg-blue-100">
            <div className="h-2 rounded-full bg-blue-600" style={{ width: `${slaOnTime}%` }} />
          </div>
          <div className="text-[11px] text-blue-600 mt-2">Failed posts: {failedCount}</div>
        </div>
        <div className="rounded-2xl border border-gray-100 bg-white p-4">
          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Scheduled</div>
          <div className="text-2xl font-black text-gray-900 mt-2">{scheduledCount}</div>
          <div className="text-[11px] text-gray-500 mt-1">Posts scheduled on calendar</div>
        </div>
        <div className="rounded-2xl border border-gray-100 bg-white p-4">
          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Review queue</div>
          <div className="text-2xl font-black text-gray-900 mt-2">{reviewQueueCount}</div>
          <div className="text-[11px] text-gray-500 mt-1">Awaiting approval or legal checks</div>
        </div>
        <div className="rounded-2xl border border-gray-100 bg-white p-4">
          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Next slot</div>
          <div className="text-[11px] text-gray-500 mt-2">{nextSlotDisplay}</div>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
        <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Bulk Schedule</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="datetime-local"
            value={bulkStart}
            onChange={(e) => setBulkStart(e.target.value)}
            className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
          />
          <input
            type="number"
            value={bulkInterval}
            onChange={(e) => setBulkInterval(Number(e.target.value))}
            className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
            placeholder="Interval minutes"
            min={5}
          />
          <button
            className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm"
            onClick={handleBulkSchedule}
            disabled={bulkSaving}
          >
            {bulkSaving ? "Scheduling..." : "Schedule Selected"}
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
          {bulkPosts.map((p) => (
            <label key={p.id} className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={bulkSelected.includes(p.id)}
                onChange={() => toggleBulkSelect(p.id)}
              />
              <span className="font-semibold">{p.title || "Untitled"}</span>
              <span className="text-[10px] text-gray-400 uppercase">{p.status}</span>
            </label>
          ))}
          {bulkPosts.length === 0 && (
            <div className="text-sm text-gray-500">No draft/review/approved posts to schedule.</div>
          )}
        </div>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pt-4 border-t border-dashed border-gray-200">
          <Button
            variant="ghost"
            size="sm"
            className="gap-2"
            onClick={handleQueueSchedule}
            disabled={!bulkSelected.length || !activeSlots.length || queueing || bulkSaving}
            isLoading={queueing || bulkSaving}
          >
            <Clock size={14} />
            Queue next slot
          </Button>
          <div className="text-xs text-gray-500">
            {queueHint || (activeSlots.length ? `Next available slot: ${activeSlots[0]}` : "Configure time slots first")}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="p-6 text-sm text-gray-500">Loading...</div>
      ) : (
        <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden" data-tour="social-publish-calendar">
          <div className="grid grid-cols-7 bg-gray-50 text-[10px] font-black uppercase tracking-widest text-gray-400">
            {days.map((d) => (
              <div key={d} className="p-3">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-px bg-gray-100">
            {grid.map((d) => {
              const key = d.toISOString().slice(0, 10);
              const inMonth = d.getMonth() === month;
              const items = postsByDate[key] || [];
              return (
                <div
                  key={key}
                  className={`min-h-[120px] p-2 bg-white ${inMonth ? "" : "opacity-40"}`}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleDrop(d, e)}
                >
                  <div className="text-[10px] font-black text-gray-500">{d.getDate()}</div>
                  <div className="mt-2 space-y-1">
                    {items.slice(0, 3).map((p) => (
                      <div
                        key={p.id}
                        className={`text-[10px] px-2 py-1 rounded bg-amber-50 text-amber-700 ${
                          draggingId === p.id ? "opacity-40" : ""
                        }`}
                        draggable
                        onDragStart={(e) => {
                          setDraggingId(p.id);
                          setDropTarget(d);
                          e.dataTransfer.setData("text/post-id", String(p.id));
                        }}
                        onDragEnd={() => setDraggingId(null)}
                        title="Drag to reschedule"
                      >
                        {p.title || "Untitled"}
                      </div>
                    ))}
                    {items.length > 3 && (
                      <div className="text-[10px] text-gray-400">+{items.length - 3} more</div>
                    )}
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-1">
                    {activeSlots.map((t) => (
                      <div
                        key={t}
                        className="text-[9px] px-1.5 py-1 rounded border border-dashed border-gray-200 text-gray-500 text-center"
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => handleDrop(d, e, t)}
                        title={`Drop to schedule at ${t}`}
                      >
                        {t}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showModal && modalPost && modalDate && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md">
            <h3 className="text-lg font-black text-gray-900">Reschedule Post</h3>
            <p className="text-xs text-gray-500 mt-1">
              {modalPost.title || "Untitled"}
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Date</label>
                <input
                  type="date"
                  value={modalDate.toISOString().slice(0, 10)}
                  onChange={(e) => setModalDate(new Date(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                />
              </div>
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Time</label>
                <input
                  type="time"
                  value={modalTime}
                  onChange={(e) => setModalTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                className="px-4 py-2 rounded-xl bg-gray-100 text-sm"
                onClick={() => setShowModal(false)}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm"
                onClick={handleConfirmReschedule}
                disabled={saving}
              >
                {saving ? "Saving..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SocialPublishCalendar;
