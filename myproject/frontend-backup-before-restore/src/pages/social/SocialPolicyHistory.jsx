import React, { useEffect, useMemo, useState } from "react";
import socialApi from "../../api/socialApi";
import Button from "../../components/ui/Button";

const POLICY_FIELDS = ["max_retries", "base_delay_sec"];

const buildDiff = (prev = {}, next = {}) => {
  const platforms = new Set([...Object.keys(prev || {}), ...Object.keys(next || {})]);
  const changes = [];
  platforms.forEach((platform) => {
    const prevCfg = prev?.[platform] || {};
    const nextCfg = next?.[platform] || {};
    POLICY_FIELDS.forEach((field) => {
      const from = prevCfg?.[field];
      const to = nextCfg?.[field];
      if (from !== to) {
        changes.push({ platform, field, from, to });
      }
    });
  });
  return changes;
};

export default function SocialPolicyHistory() {
  const [workspaces, setWorkspaces] = useState([]);
  const [selectedWorkspace, setSelectedWorkspace] = useState("");
  const [revisions, setRevisions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [restoring, setRestoring] = useState(null);
  const [activeRevisionId, setActiveRevisionId] = useState(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const workspaceRes = await socialApi.getWorkspaces();
        setWorkspaces(workspaceRes.data.results || workspaceRes.data || []);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    const loadRevisions = async () => {
      setLoading(true);
      setError("");
      try {
        const params = selectedWorkspace ? { workspace: selectedWorkspace } : undefined;
        const res = await socialApi.getRetryPolicyRevisions(params);
        setRevisions(res.data || []);
      } catch (err) {
        setError(err?.response?.data?.detail || "Failed to load policy history.");
        setRevisions([]);
      } finally {
        setLoading(false);
      }
    };
    loadRevisions();
  }, [selectedWorkspace]);

  const restoreRevision = async (revision) => {
    setRestoring(revision?.id || "current");
    setError("");
    try {
      const params = selectedWorkspace ? { workspace: selectedWorkspace } : undefined;
      const payload = { ...(revision?.previous_config || {}) };
      if (!payload.default) {
        payload.default = { max_retries: 3, base_delay_sec: 120 };
      }
      await socialApi.updateRetryPolicy({ policy: payload, workspace: selectedWorkspace || null }, params);
      const res = await socialApi.getRetryPolicyRevisions(params);
      setRevisions(res.data || []);
    } catch (err) {
      setError(err?.response?.data?.detail || "Failed to restore policy.");
    } finally {
      setRestoring(null);
    }
  };

  const revisionDiffs = useMemo(
    () =>
      revisions.map((rev) => ({
        ...rev,
        diffs: buildDiff(rev.previous_config, rev.new_config),
      })),
    [revisions]
  );

  useEffect(() => {
    if (!revisionDiffs.length) {
      setActiveRevisionId(null);
      return;
    }
    if (!activeRevisionId || !revisionDiffs.some((rev) => rev.id === activeRevisionId)) {
      setActiveRevisionId(revisionDiffs[0].id);
    }
  }, [revisionDiffs, activeRevisionId]);

  const activeRevision = revisionDiffs.find((rev) => rev.id === activeRevisionId) || revisionDiffs[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-gray-900 uppercase tracking-tighter">Policy History</h1>
          <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-1">
            Retry policy revisions and diffs
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-600">
          <span className="font-semibold">Workspace:</span>
          <select
            value={selectedWorkspace}
            onChange={(e) => setSelectedWorkspace(e.target.value)}
            className="rounded-lg border border-gray-200 px-2 py-1 text-xs"
          >
            <option value="">Global policy</option>
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name || `Workspace ${ws.id}`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <div className="text-sm text-red-600">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-3 overflow-hidden">
          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Revisions</div>
          <div className="space-y-3 max-h-[480px] overflow-y-auto">
            {loading && <p className="text-sm text-gray-500">Loading...</p>}
            {!loading && revisionDiffs.length === 0 && (
              <p className="text-sm text-gray-500">No revisions yet.</p>
            )}
            {!loading &&
              revisionDiffs.map((rev) => {
                const isActive = rev.id === activeRevisionId;
                const diffCount = rev.diffs.length;
                return (
                  <button
                    key={rev.id}
                    type="button"
                    onClick={() => setActiveRevisionId(rev.id)}
                    className={`w-full rounded-2xl border px-4 py-3 text-left transition-all ${
                      isActive
                        ? "border-blue-300 bg-blue-50 text-gray-900"
                        : "border-gray-100 bg-white text-gray-700 hover:border-blue-200"
                    }`}
                  >
                    <div className="flex items-center justify-between text-sm font-black uppercase tracking-[0.3em]">
                      <span>{rev.actor_name || "System"}</span>
                      <span>{new Date(rev.created_at).toISOString().split("T")[0]}</span>
                    </div>
                    <p className="text-[10px] text-gray-500 mt-2 truncate">{rev.summary || "Policy configuration change"}</p>
                    <div className="mt-2 text-[10px] font-black text-gray-500">{diffCount} change(s)</div>
                  </button>
                );
              })}
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-black text-gray-900">
                {activeRevision?.actor_name || "System"} · {formatDisplayDate(activeRevision?.created_at)}
              </div>
              <p className="text-[11px] text-gray-500">
                {activeRevision?.message || "Tracked policy snapshot"}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => restoreRevision(activeRevision)}
              disabled={restoring === activeRevision?.id}
            >
              {restoring === activeRevision?.id ? "Restoring..." : "Restore Policy"}
            </Button>
          </div>

          <div className="space-y-2">
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Diff Summary</p>
            {!activeRevision?.diffs.length && (
              <div className="text-xs text-gray-500">No configuration changes detected.</div>
            )}
            {activeRevision?.diffs.length > 0 && (
              <div className="space-y-2 text-xs text-gray-600">
                {activeRevision.diffs.map((diff) => (
                  <div key={`${diff.platform}-${diff.field}`} className="grid grid-cols-4 gap-2 text-[11px]">
                    <span className="font-black text-gray-900">{diff.platform}</span>
                    <span className="text-gray-500">{diff.field}</span>
                    <span className="text-red-600">− {diff.from ?? "-"}</span>
                    <span className="text-emerald-600 font-black">+ {diff.to ?? "-"}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Raw Configuration</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <pre className="rounded-xl border border-gray-100 bg-gray-50 p-3 text-[10px] overflow-auto">
                {JSON.stringify(activeRevision?.previous_config || {}, null, 2)}
              </pre>
              <pre className="rounded-xl border border-gray-100 bg-gray-50 p-3 text-[10px] overflow-auto">
                {JSON.stringify(activeRevision?.new_config || {}, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const formatDisplayDate = (value) => {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toISOString().replace("T", " ").split(".")[0];
};
