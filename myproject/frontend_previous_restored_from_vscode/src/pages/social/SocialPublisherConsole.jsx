import React, { useEffect, useMemo, useState } from "react";
import socialApi from "../../api/socialApi";
import accountsApi from "../../api/accountsApi";
import Button from "../../components/ui/Button";
import { canQueueRetryOrPublish } from "./guardrails";

const statusStyles = {
  scheduled: "bg-amber-50 text-amber-700",
  processing: "bg-blue-50 text-blue-700",
  failed: "bg-red-50 text-red-700",
  published: "bg-emerald-50 text-emerald-700",
};
const queueStateStyles = {
  idle: "bg-gray-100 text-gray-700",
  queued: "bg-indigo-50 text-indigo-700",
  processing: "bg-blue-50 text-blue-700",
  retrying: "bg-amber-50 text-amber-700",
  failed: "bg-red-50 text-red-700",
  published: "bg-emerald-50 text-emerald-700",
  dead_letter: "bg-rose-100 text-rose-700",
};

export default function SocialPublisherConsole() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("queue");
  const [paused, setPaused] = useState(false);
  const [retryPolicies, setRetryPolicies] = useState([]);
  const [policyDraft, setPolicyDraft] = useState({});
  const [policyEditing, setPolicyEditing] = useState(false);
  const [policySaving, setPolicySaving] = useState(false);
  const [policyError, setPolicyError] = useState("");
  const [newPlatformKey, setNewPlatformKey] = useState("");
  const [workspaces, setWorkspaces] = useState([]);
  const [selectedWorkspace, setSelectedWorkspace] = useState("");
  const [policyRevisions, setPolicyRevisions] = useState([]);
  const [globalPolicy, setGlobalPolicy] = useState({});
  const [effectivePolicy, setEffectivePolicy] = useState({});
  const [actionError, setActionError] = useState("");
  const [attemptLogs, setAttemptLogs] = useState([]);
  const [opsSummary, setOpsSummary] = useState(null);
  const [dryRunAction, setDryRunAction] = useState("publish_now");
  const [dryRunIds, setDryRunIds] = useState("");
  const [dryRunResult, setDryRunResult] = useState(null);
  const [dryRunLoading, setDryRunLoading] = useState(false);
  const [queueMonitor, setQueueMonitor] = useState(null);
  const [backfillLoading, setBackfillLoading] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [securityStatus, setSecurityStatus] = useState(null);
  const [securityAlerts, setSecurityAlerts] = useState(null);
  const [incidentLoading, setIncidentLoading] = useState(false);
  const [reauthPassword, setReauthPassword] = useState("");
  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);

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

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setActionError("");
      try {
        const [postsRes, workspaceRes] = await Promise.all([
          socialApi.getPosts(),
          socialApi.getWorkspaces(),
        ]);
        setPosts(normalizeList(postsRes.data));
        setWorkspaces(normalizeList(workspaceRes.data));
        const logsRes = await socialApi.getPublishAttemptLogs();
        setAttemptLogs(normalizeList(logsRes.data).slice(0, 50));
        const summaryRes = await socialApi.getAdminOpsSummary();
        setOpsSummary(summaryRes.data || null);
        const monitorRes = await socialApi.getQueueJobMonitor();
        setQueueMonitor(monitorRes.data || null);
      } catch (err) {
        setActionError(extractError(err, "Failed to load publisher console data."));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    const loadPolicy = async () => {
      try {
        const params = selectedWorkspace ? { workspace: selectedWorkspace } : undefined;
        const [policyRes, globalRes, revisionsRes] = await Promise.all([
          socialApi.getRetryPolicy(params),
          socialApi.getRetryPolicy(),
          socialApi.getRetryPolicyRevisions(params),
        ]);
        const policy = policyRes.data || {};
        const global = globalRes.data || {};
        setPolicyDraft(policy);
        setEffectivePolicy(policy);
        setGlobalPolicy(global);
        const list = Object.entries(policy).map(([platform, cfg]) => ({
          platform,
          max: cfg.max_retries,
          baseDelay: `${cfg.base_delay_sec}s`,
        }));
        setRetryPolicies(list);
        setPolicyRevisions(normalizeList(revisionsRes.data));
      } catch {
        setPolicyDraft({});
        setRetryPolicies([]);
        setPolicyRevisions([]);
        setGlobalPolicy({});
        setEffectivePolicy({});
      }
    };
    loadPolicy();
  }, [selectedWorkspace]);

  useEffect(() => {
    const loadSecurity = async () => {
      if (!selectedWorkspace) {
        setSecurityStatus(null);
        setSecurityAlerts(null);
        return;
      }
      try {
        const [res, alertRes] = await Promise.all([
          socialApi.getSecurityStatus({ workspace: selectedWorkspace }),
          socialApi.getSecurityAlerts({ workspace: selectedWorkspace, hours: 24 }),
        ]);
        setSecurityStatus(res.data || null);
        setSecurityAlerts(alertRes.data || null);
      } catch {
        setSecurityStatus(null);
        setSecurityAlerts(null);
      }
    };
    loadSecurity();
  }, [selectedWorkspace]);

  useEffect(() => {
    loadSessions();
  }, []);

  const queuePosts = useMemo(() => {
    return posts.filter((p) => ["queued", "processing", "retrying", "failed", "dead_letter"].includes(p.queue_state));
  }, [posts]);

  const filtered = useMemo(() => {
    if (filter === "queue") return queuePosts;
    return posts.filter((p) => p.queue_state === filter || p.status === filter);
  }, [filter, queuePosts, posts]);

  const updatePost = async (id, payload) => {
    try {
      await socialApi.updatePost(id, payload);
      setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, ...payload } : p)));
    } catch (err) {
      setActionError(extractError(err, "Failed to update post."));
      throw err;
    }
  };

  const retryPublish = async (post) => {
    setActionError("");
    const permission = canQueueRetryOrPublish(post);
    if (!permission.allowed) {
      setActionError(permission.reason);
      return;
    }
    try {
      if (post.status === "failed") {
        await socialApi.retryPublish(post.id, authHeaders());
        await updatePost(post.id, { status: "processing", queue_state: "processing" });
      } else if (post.status === "scheduled" || post.status === "approved") {
        await socialApi.publishNow(post.id, authHeaders());
        await updatePost(post.id, { status: "processing", queue_state: "processing" });
      }
    } catch (err) {
      setActionError(extractError(err, "Unable to queue publish/retry."));
    }
  };

  const forceRetry = async (post) => {
    setActionError("");
    try {
      await socialApi.forceRetry(post.id, authHeaders());
      await updatePost(post.id, { status: "processing", queue_state: "retrying" });
    } catch (err) {
      setActionError(extractError(err, "Unable to force retry."));
    }
  };

  const setPriority = (post, value) => {
    updatePost(post.id, { priority: value });
  };

  const handlePolicyChange = (platform, field, value) => {
    const numeric = Number.parseInt(value, 10);
    setPolicyDraft((prev) => ({
      ...prev,
      [platform]: {
        ...prev[platform],
        [field]: Number.isNaN(numeric) ? "" : numeric,
      },
    }));
  };

  const addPolicyPlatform = () => {
    const key = newPlatformKey.trim().toLowerCase();
    if (!key || policyDraft[key]) return;
    setPolicyDraft((prev) => ({
      ...prev,
      [key]: {
        max_retries: 3,
        base_delay_sec: 120,
      },
    }));
    setNewPlatformKey("");
  };

  const savePolicy = async () => {
    setPolicySaving(true);
    setPolicyError("");
    const payload = { ...policyDraft };
    if (!payload.default) {
      payload.default = { max_retries: 3, base_delay_sec: 120 };
    }
    try {
      const params = selectedWorkspace ? { workspace: selectedWorkspace } : undefined;
      const res = await socialApi.updateRetryPolicy({ policy: payload, workspace: selectedWorkspace || null }, params);
      const policy = res.data || {};
      setPolicyDraft(policy);
      setEffectivePolicy(policy);
      const list = Object.entries(policy).map(([platform, cfg]) => ({
        platform,
        max: cfg.max_retries,
        baseDelay: `${cfg.base_delay_sec}s`,
      }));
      setRetryPolicies(list);
      const revisionsRes = await socialApi.getRetryPolicyRevisions(params);
      setPolicyRevisions(normalizeList(revisionsRes.data));
      setPolicyEditing(false);
    } catch (err) {
      setPolicyError(err?.response?.data?.detail || "Failed to save retry policy.");
    } finally {
      setPolicySaving(false);
    }
  };

  const getOverrides = () => {
    const overrides = [];
    Object.entries(effectivePolicy || {}).forEach(([platform, cfg]) => {
      const globalCfg = globalPolicy?.[platform];
      if (!globalCfg) {
        overrides.push({ platform, cfg, type: "new" });
        return;
      }
      if (cfg?.max_retries !== globalCfg?.max_retries || cfg?.base_delay_sec !== globalCfg?.base_delay_sec) {
        overrides.push({ platform, cfg, type: "override", global: globalCfg });
      }
    });
    return overrides;
  };

  const restoreRevision = async (revision) => {
    const params = selectedWorkspace ? { workspace: selectedWorkspace } : undefined;
    const fallbackDefault = globalPolicy?.default || { max_retries: 3, base_delay_sec: 120 };
    const payload = { ...(revision?.previous_config || {}) };
    if (!payload.default) payload.default = fallbackDefault;
    try {
      const res = await socialApi.updateRetryPolicy({ policy: payload, workspace: selectedWorkspace || null }, params);
      const policy = res.data || {};
      setPolicyDraft(policy);
      setEffectivePolicy(policy);
      const list = Object.entries(policy).map(([platform, cfg]) => ({
        platform,
        max: cfg.max_retries,
        baseDelay: `${cfg.base_delay_sec}s`,
      }));
      setRetryPolicies(list);
      const revisionsRes = await socialApi.getRetryPolicyRevisions(params);
      setPolicyRevisions(normalizeList(revisionsRes.data));
    } catch (err) {
      setPolicyError(err?.response?.data?.detail || "Failed to restore policy.");
    }
  };

  const workspacesList = Array.isArray(workspaces) ? workspaces : [];
  const postsList = Array.isArray(posts) ? posts : [];

  const parseDryRunIds = () =>
    (dryRunIds || "")
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean)
      .map((v) => Number.parseInt(v, 10))
      .filter((v) => !Number.isNaN(v));

  const runDryRun = async () => {
    setDryRunLoading(true);
    setActionError("");
    try {
      const ids = parseDryRunIds();
      if (!ids.length) {
        setActionError("Enter at least one post id for dry run.");
        setDryRunResult(null);
        return;
      }
      const res = await socialApi.bulkDryRunPosts({
        action: dryRunAction,
        post_ids: ids,
      });
      setDryRunResult(res.data || null);
    } catch (err) {
      setActionError(extractError(err, "Dry-run failed."));
      setDryRunResult(null);
    } finally {
      setDryRunLoading(false);
    }
  };

  const executeDryRunEligible = async () => {
    const eligible = dryRunResult?.can_execute_post_ids || [];
    if (!eligible.length) {
      setActionError("No eligible posts to execute.");
      return;
    }
    try {
      if (dryRunAction === "retry_publish") {
        await socialApi.requeueFailed({ post_ids: eligible, workspace: selectedWorkspace || undefined }, authHeaders());
      } else {
        await Promise.all(eligible.map((id) => socialApi.publishNow(id, authHeaders())));
      }
      setActionError("");
      const postsRes = await socialApi.getPosts();
      setPosts(normalizeList(postsRes.data));
      const summaryRes = await socialApi.getAdminOpsSummary();
      setOpsSummary(summaryRes.data || null);
    } catch (err) {
      setActionError(extractError(err, "Execution failed."));
    }
  };

  const runBackfillMissed = async () => {
    setBackfillLoading(true);
    setActionError("");
    try {
      const res = await socialApi.backfillMissedPosts({ limit: 100, workspace: selectedWorkspace || undefined }, authHeaders());
      const count = res?.data?.count || 0;
      const postsRes = await socialApi.getPosts();
      setPosts(normalizeList(postsRes.data));
      const summaryRes = await socialApi.getAdminOpsSummary();
      setOpsSummary(summaryRes.data || null);
      const monitorRes = await socialApi.getQueueJobMonitor();
      setQueueMonitor(monitorRes.data || null);
      if (!count) {
        setActionError("No missed scheduled posts found.");
      }
    } catch (err) {
      setActionError(extractError(err, "Backfill failed."));
    } finally {
      setBackfillLoading(false);
    }
  };

  const authHeaders = () => {
    const code = (twoFactorCode || "").trim();
    if (!code) return {};
    return { headers: { "X-Social-2FA-Code": code } };
  };

  const verify2FA = async () => {
    if (!selectedWorkspace) {
      setActionError("Select a workspace first.");
      return;
    }
    try {
      await socialApi.verifyTwoFactor({ workspace: selectedWorkspace, code: twoFactorCode });
      setActionError("");
      const [secRes, alertRes] = await Promise.all([
        socialApi.getSecurityStatus({ workspace: selectedWorkspace }),
        socialApi.getSecurityAlerts({ workspace: selectedWorkspace, hours: 24 }),
      ]);
      setSecurityStatus(secRes.data || null);
      setSecurityAlerts(alertRes.data || null);
    } catch (err) {
      setActionError(extractError(err, "2FA verification failed."));
    }
  };

  const runReauth = async () => {
    if (!reauthPassword.trim()) {
      setActionError("Enter account password for re-auth.");
      return;
    }
    try {
      await accountsApi.reauthSession({
        password: reauthPassword,
        workspace: selectedWorkspace || undefined,
        ttl_minutes: 15,
      });
      setActionError("");
      setReauthPassword("");
      const secRes = await socialApi.getSecurityStatus({ workspace: selectedWorkspace });
      setSecurityStatus(secRes.data || null);
    } catch (err) {
      setActionError(extractError(err, "Re-auth failed."));
    }
  };

  const loadSessions = async () => {
    setSessionsLoading(true);
    try {
      const res = await accountsApi.getSessions();
      const rows = res?.data?.results || [];
      setSessions(Array.isArray(rows) ? rows : []);
    } catch {
      setSessions([]);
    } finally {
      setSessionsLoading(false);
    }
  };

  const revokeSession = async (jti) => {
    try {
      await accountsApi.revokeSession(jti);
      await loadSessions();
    } catch (err) {
      setActionError(extractError(err, "Failed to revoke session."));
    }
  };

  const revokeAllSessions = async () => {
    try {
      await accountsApi.revokeAllSessions();
      await loadSessions();
    } catch (err) {
      setActionError(extractError(err, "Failed to revoke all sessions."));
    }
  };

  const runIncident = async (actionName) => {
    if (!selectedWorkspace) {
      setActionError("Select a workspace first.");
      return;
    }
    setIncidentLoading(true);
    setActionError("");
    try {
      await socialApi.runIncidentAction({
        workspace: selectedWorkspace,
        action: actionName,
        reason: "Triggered from Publisher Console",
        minutes: 60,
      });
      const [secRes, alertRes] = await Promise.all([
        socialApi.getSecurityStatus({ workspace: selectedWorkspace }),
        socialApi.getSecurityAlerts({ workspace: selectedWorkspace, hours: 24 }),
      ]);
      setSecurityStatus(secRes.data || null);
      setSecurityAlerts(alertRes.data || null);
    } catch (err) {
      setActionError(extractError(err, "Incident action failed."));
    } finally {
      setIncidentLoading(false);
    }
  };

  const exportIncident = async () => {
    if (!selectedWorkspace) {
      setActionError("Select a workspace first.");
      return;
    }
    try {
      const res = await socialApi.getIncidentExport({ workspace: selectedWorkspace });
      const blob = new Blob([JSON.stringify(res.data || {}, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `incident-export-workspace-${selectedWorkspace}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(extractError(err, "Incident export failed."));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4" data-tour="social-publisher">
        <div>
          <h1 className="text-3xl font-black text-gray-900 uppercase tracking-tighter">Publisher Console</h1>
          <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-1">
            Live queue, failures, and scheduling controls
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setPaused((v) => !v)}>
            {paused ? "Resume Queue" : "Pause Queue"}
          </Button>
          <Button variant="secondary">Export Log</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-gray-100 bg-white p-4">
          <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Queue</div>
          <div className="text-2xl font-black text-gray-900 mt-2">{queuePosts.length}</div>
        </div>
        <div className="rounded-2xl border border-gray-100 bg-white p-4">
          <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Processing</div>
          <div className="text-2xl font-black text-gray-900 mt-2">
            {postsList.filter((p) => p.queue_state === "processing").length}
          </div>
        </div>
        <div className="rounded-2xl border border-gray-100 bg-white p-4">
          <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Failed</div>
          <div className="text-2xl font-black text-gray-900 mt-2">
            {postsList.filter((p) => ["failed", "dead_letter"].includes(p.queue_state)).length}
          </div>
        </div>
        <div className="rounded-2xl border border-gray-100 bg-white p-4">
          <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Published</div>
          <div className="text-2xl font-black text-gray-900 mt-2">
            {postsList.filter((p) => p.queue_state === "published" || p.status === "published").length}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-4">
        <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Publisher Control Center</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
          <div className="rounded-xl border border-gray-100 p-3">
            <div className="text-[10px] uppercase font-black text-gray-400">Failed Jobs</div>
            <div className="text-sm text-gray-700 mt-1">Failed: {opsSummary?.failed_jobs?.failed ?? 0}</div>
            <div className="text-sm text-gray-700">Dead Letter: {opsSummary?.failed_jobs?.dead_letter ?? 0}</div>
            <div className="text-sm text-gray-700">Retrying: {opsSummary?.failed_jobs?.retrying ?? 0}</div>
          </div>
          <div className="rounded-xl border border-gray-100 p-3">
            <div className="text-[10px] uppercase font-black text-gray-400">SLA Breaches</div>
            <div className="text-sm text-gray-700 mt-1">Stuck 30m: {opsSummary?.sla_breaches?.stuck_processing_30m ?? 0}</div>
            <div className="text-sm text-gray-700">Review &gt;24h: {opsSummary?.sla_breaches?.review_pending_24h ?? 0}</div>
            <div className="text-sm text-gray-700">Past-Due Scheduled: {opsSummary?.sla_breaches?.scheduled_past_due ?? 0}</div>
          </div>
          <div className="rounded-xl border border-gray-100 p-3">
            <div className="text-[10px] uppercase font-black text-gray-400">Connector Health</div>
            <div className="space-y-1 mt-1">
              {(opsSummary?.connector_health || []).length === 0 && (
                <div className="text-sm text-gray-500">No connector metrics.</div>
              )}
              {(opsSummary?.connector_health || []).map((item) => (
                <div key={item.platform} className="text-xs text-gray-700">
                  {item.platform}: score {item.health_score} (f24h {item.failed_24h}, dead {item.dead_letter})
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-3 rounded-xl border border-gray-100 p-3">
          <div className="text-[10px] uppercase font-black text-gray-400">Queue Monitor</div>
          <div className="mt-2 grid grid-cols-2 md:grid-cols-4 gap-2 text-xs text-gray-700">
            <div>Processing &gt;30m: {queueMonitor?.processing_over_30m ?? 0}</div>
            <div>Retrying Ready: {queueMonitor?.retrying_ready_now ?? 0}</div>
            <div>Scheduled Missed: {queueMonitor?.scheduled_missed ?? 0}</div>
            <div>Dead Letter: {queueMonitor?.dead_letter_total ?? 0}</div>
          </div>
          <div className="mt-3">
            <Button variant="secondary" size="sm" onClick={runBackfillMissed} disabled={backfillLoading}>
              {backfillLoading ? "Backfilling..." : "Backfill Missed Scheduled"}
            </Button>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-4">
        <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Bulk Dry-Run</div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mt-3">
          <select
            value={dryRunAction}
            onChange={(e) => setDryRunAction(e.target.value)}
            className="rounded-xl border border-gray-200 px-3 py-2 text-sm"
          >
            <option value="publish_now">Publish Now</option>
            <option value="retry_publish">Retry Failed</option>
          </select>
          <input
            type="text"
            value={dryRunIds}
            onChange={(e) => setDryRunIds(e.target.value)}
            placeholder="Post IDs: 12,13,14"
            className="rounded-xl border border-gray-200 px-3 py-2 text-sm md:col-span-2"
          />
          <Button variant="secondary" onClick={runDryRun} disabled={dryRunLoading}>
            {dryRunLoading ? "Simulating..." : "Run Dry-Run"}
          </Button>
        </div>
        {dryRunResult && (
          <div className="mt-3 space-y-2 text-xs">
            <div className="text-gray-700">
              Requested: {dryRunResult.requested_count} | In Scope: {dryRunResult.in_scope_count} | Eligible: {(dryRunResult.can_execute_post_ids || []).length}
            </div>
            {(dryRunResult.blocked || []).length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-amber-800">
                Conflicts: {(dryRunResult.blocked || []).length} blocked post(s).
              </div>
            )}
            <div className="max-h-40 overflow-auto space-y-1">
              {(dryRunResult.rows || []).map((row) => (
                <div key={row.post_id} className="rounded border border-gray-100 p-2">
                  <span className="font-semibold">#{row.post_id}</span> {row.title || "Untitled"} - {row.allowed ? "eligible" : `blocked (${(row.reasons || []).join(", ")})`}
                </div>
              ))}
            </div>
            <Button variant="primary" onClick={executeDryRunEligible}>
              Execute Eligible
            </Button>
          </div>
        )}
      </div>
      {actionError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </div>
      )}

      <div className="rounded-2xl border border-gray-100 bg-white p-4">
        <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Security Gate</div>
        <div className="mt-2 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div className="text-xs text-gray-600">
            <div>IP Allowed: {securityStatus ? (securityStatus.ip_allowed ? "Yes" : "No") : "-"}</div>
            <div>2FA Required: {securityStatus ? (securityStatus.requires_2fa ? "Yes" : "No") : "-"}</div>
            <div>2FA Valid: {securityStatus ? (securityStatus.two_factor_valid ? "Yes" : "No") : "-"}</div>
          </div>
          <input
            type="text"
            value={twoFactorCode}
            onChange={(e) => setTwoFactorCode(e.target.value)}
            placeholder="Enter workspace 2FA code"
            className="rounded-xl border border-gray-200 px-3 py-2 text-sm"
          />
          <Button variant="secondary" onClick={verify2FA}>
            Verify 2FA
          </Button>
        </div>
        <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <input
            type="password"
            value={reauthPassword}
            onChange={(e) => setReauthPassword(e.target.value)}
            placeholder="Account password for recent re-auth"
            className="rounded-xl border border-gray-200 px-3 py-2 text-sm md:col-span-2"
          />
          <Button variant="secondary" onClick={runReauth}>
            Re-authenticate
          </Button>
        </div>
        {securityAlerts && (
          <div className="mt-3 rounded-xl border border-gray-100 p-3">
            <div className="text-[10px] uppercase font-black text-gray-400">Security Alerts (24h)</div>
            <div className="mt-2 text-xs text-gray-700">
              Suspicious events: {securityAlerts.suspicious_events || 0} | IP blocks: {securityAlerts.ip_blocks || 0} | 2FA failed: {securityAlerts.twofa_failed || 0}
            </div>
            {(securityAlerts.alerts || []).length > 0 && (
              <div className="mt-2 space-y-1">
                {(securityAlerts.alerts || []).map((a) => (
                  <div key={a.code} className="text-xs text-amber-700">
                    {a.severity}: {a.message} ({a.count})
                  </div>
                ))}
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => runIncident("lock_workspace")} disabled={incidentLoading}>
                Lock Workspace
              </Button>
              <Button size="sm" variant="secondary" onClick={() => runIncident("unlock_workspace")} disabled={incidentLoading}>
                Unlock Workspace
              </Button>
              <Button size="sm" variant="secondary" onClick={() => runIncident("revoke_social_tokens")} disabled={incidentLoading}>
                Revoke Social Tokens
              </Button>
              <Button size="sm" variant="secondary" onClick={() => runIncident("clear_2fa_sessions")} disabled={incidentLoading}>
                Clear 2FA Sessions
              </Button>
              <Button size="sm" variant="secondary" onClick={exportIncident} disabled={incidentLoading}>
                Export Incident
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-4">
        <div className="flex items-center justify-between">
          <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Session Governance</div>
          <Button variant="secondary" size="sm" onClick={revokeAllSessions}>
            Revoke All Sessions
          </Button>
        </div>
        {sessionsLoading && <div className="text-sm text-gray-500 mt-3">Loading sessions...</div>}
        {!sessionsLoading && sessions.length === 0 && <div className="text-sm text-gray-500 mt-3">No active sessions.</div>}
        {!sessionsLoading && sessions.length > 0 && (
          <div className="mt-3 space-y-2 max-h-56 overflow-auto">
            {sessions.map((s) => (
              <div key={s.jti} className="rounded-lg border border-gray-100 p-2 text-xs flex items-center justify-between gap-2">
                <div>
                  <div className="text-gray-700">Created: {s.created_at ? new Date(s.created_at).toLocaleString() : "-"}</div>
                  <div className="text-gray-500">Expires: {s.expires_at ? new Date(s.expires_at).toLocaleString() : "-"}</div>
                  <div className="text-gray-400">{s.is_current ? "Current session" : s.jti}</div>
                </div>
                {!s.is_current && (
                  <Button size="sm" variant="secondary" onClick={() => revokeSession(s.jti)}>
                    Revoke
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Retry Policy</div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setPolicyEditing((v) => !v)}>
              {policyEditing ? "Close Editor" : "Edit Policy"}
            </Button>
            {policyEditing && (
              <Button variant="primary" size="sm" onClick={savePolicy} disabled={policySaving}>
                {policySaving ? "Saving..." : "Save Policy"}
              </Button>
            )}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-gray-600">
          <span className="font-semibold">Scope:</span>
          <select
            value={selectedWorkspace}
            onChange={(e) => setSelectedWorkspace(e.target.value)}
            className="rounded-lg border border-gray-200 px-2 py-1 text-xs"
          >
            <option value="">Global policy</option>
            {workspacesList.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name || `Workspace ${ws.id}`}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-3">
          {retryPolicies.map((p) => (
            <div key={p.platform} className="rounded-xl border border-gray-100 p-3">
              <div className="text-[10px] font-black uppercase text-gray-500">{p.platform}</div>
              <div className="text-[11px] text-gray-700">Max retries: {p.max}</div>
              <div className="text-[11px] text-gray-700">Base delay: {p.baseDelay}</div>
            </div>
          ))}
        </div>
        {selectedWorkspace && (
          <div className="mt-4 space-y-2">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Workspace Overrides</div>
            {getOverrides().length === 0 && (
              <div className="text-xs text-gray-500">No overrides. Using global defaults.</div>
            )}
            {getOverrides().length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {getOverrides().map((item) => (
                  <div key={item.platform} className="rounded-xl border border-gray-100 p-3 text-xs">
                    <div className="font-semibold uppercase text-gray-600">{item.platform}</div>
                    <div className="text-[11px] text-gray-600">
                      Max retries: {item.cfg.max_retries} (global {item.global?.max_retries ?? "n/a"})
                    </div>
                    <div className="text-[11px] text-gray-600">
                      Base delay: {item.cfg.base_delay_sec}s (global {item.global?.base_delay_sec ?? "n/a"}s)
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {policyEditing && (
          <div className="mt-4 space-y-3">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Policy Editor</div>
            {policyError && <div className="text-xs text-red-600">{policyError}</div>}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {Object.entries(policyDraft || {}).map(([platform, cfg]) => (
                <div key={platform} className="rounded-xl border border-gray-100 p-3 space-y-2">
                  <div className="text-[11px] font-black uppercase text-gray-600">{platform}</div>
                  <div className="flex items-center justify-between text-xs text-gray-600">
                    <span>Max retries</span>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      value={cfg?.max_retries ?? ""}
                      onChange={(e) => handlePolicyChange(platform, "max_retries", e.target.value)}
                      className="w-20 rounded-lg border border-gray-200 px-2 py-1 text-xs"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-gray-600">
                    <span>Base delay (sec)</span>
                    <input
                      type="number"
                      min="10"
                      max="3600"
                      value={cfg?.base_delay_sec ?? ""}
                      onChange={(e) => handlePolicyChange(platform, "base_delay_sec", e.target.value)}
                      className="w-20 rounded-lg border border-gray-200 px-2 py-1 text-xs"
                    />
                  </div>
                </div>
              ))}
              <div className="rounded-xl border border-dashed border-gray-200 p-3 space-y-2">
                <div className="text-[11px] font-black uppercase text-gray-600">Add Platform</div>
                <input
                  type="text"
                  value={newPlatformKey}
                  onChange={(e) => setNewPlatformKey(e.target.value)}
                  placeholder="e.g. linkedin"
                  className="w-full rounded-lg border border-gray-200 px-2 py-1 text-xs"
                />
                <Button variant="secondary" size="sm" onClick={addPolicyPlatform}>
                  Add
                </Button>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Audit History</div>
              {policyRevisions.length === 0 && (
                <div className="text-xs text-gray-500">No policy updates yet.</div>
              )}
              {policyRevisions.length > 0 && (
                <div className="space-y-2">
                  {policyRevisions.map((rev) => (
                    <div key={rev.id} className="rounded-lg border border-gray-100 p-3 text-xs text-gray-600">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold text-gray-700">
                          {rev.actor_name || "System"} updated policy
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="text-[10px] text-gray-400">{rev.created_at}</div>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => restoreRevision(rev)}
                            disabled={!rev.previous_config || Object.keys(rev.previous_config || {}).length === 0}
                          >
                            Restore Previous
                          </Button>
                        </div>
                      </div>
                      <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2">
                        <div>
                          <div className="text-[10px] uppercase font-bold text-gray-400">Previous</div>
                          <pre className="mt-1 rounded-lg bg-gray-50 p-2 text-[10px] overflow-auto">
                            {JSON.stringify(rev.previous_config || {}, null, 2)}
                          </pre>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase font-bold text-gray-400">New</div>
                          <pre className="mt-1 rounded-lg bg-gray-50 p-2 text-[10px] overflow-auto">
                            {JSON.stringify(rev.new_config || {}, null, 2)}
                          </pre>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { key: "queue", label: "Queue" },
          { key: "queued", label: "Queued" },
          { key: "processing", label: "Processing" },
          { key: "retrying", label: "Retrying" },
          { key: "failed", label: "Failed" },
          { key: "dead_letter", label: "Dead Letter" },
          { key: "published", label: "Published" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase ${
              filter === tab.key ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
        {loading && <div className="p-6 text-sm text-gray-500">Loading...</div>}
        {!loading && filtered.length === 0 && (
          <div className="p-6 text-sm text-gray-500">No items found.</div>
        )}
        {!loading && filtered.length > 0 && (
          <div className="divide-y divide-gray-100">
            {filtered.map((post) => (
              <div key={post.id} className="p-4 flex flex-col md:flex-row md:items-center gap-4 justify-between">
                <div className="space-y-1">
                  <div className="text-sm font-black text-gray-900">{post.title || "Untitled"}</div>
                  <div className="text-[11px] text-gray-500 line-clamp-1">{post.caption}</div>
                  <div className="text-[10px] text-gray-400">
                    {post.account_name || "Account"} · {post.platform_name || "Platform"}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase ${statusStyles[post.status] || "bg-gray-100 text-gray-600"}`}>
                    {post.status}
                  </span>
                  <span className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase ${queueStateStyles[post.queue_state] || "bg-gray-100 text-gray-600"}`}>
                    {post.queue_state || "idle"}
                  </span>
                  {post.retry_count != null && (
                    <span className="px-2 py-1 rounded-lg text-[10px] font-black uppercase bg-gray-100 text-gray-600">
                      Retry {post.retry_count}
                    </span>
                  )}
                  {post.platform_name && (
                    <span className="px-2 py-1 rounded-lg text-[10px] font-black uppercase bg-blue-50 text-blue-700">
                      {post.platform_name}
                    </span>
                  )}
                  {(post.status === "processing" && post.publish_lock_token) && (
                    <span className="px-2 py-1 rounded-lg text-[10px] font-black uppercase bg-yellow-100 text-yellow-700">
                      Locked
                    </span>
                  )}
                  {post.next_retry_at && (
                    <span className="px-2 py-1 rounded-lg text-[10px] font-black uppercase bg-orange-50 text-orange-700">
                      Next Retry: {new Date(post.next_retry_at).toLocaleString()}
                    </span>
                  )}
                  <select
                    value={post.priority || "normal"}
                    onChange={(e) => setPriority(post, e.target.value)}
                    className="px-2 py-1 rounded-lg border border-gray-200 text-[10px]"
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                  </select>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => retryPublish(post)}
                    disabled={
                      !canQueueRetryOrPublish(post).allowed
                    }
                  >
                    {post.status === "failed" ? "Retry" : "Publish Now"}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => forceRetry(post)}
                    disabled={post.status === "processing" && !!post.publish_lock_token}
                  >
                    Force Retry
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-4">
        <div className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-3">Publish Attempt Logs</div>
        {attemptLogs.length === 0 ? (
          <div className="text-sm text-gray-500">No logs yet.</div>
        ) : (
          <div className="space-y-2 max-h-64 overflow-auto">
            {attemptLogs.slice(0, 20).map((log) => (
              <div key={log.id} className="rounded-lg border border-gray-100 p-2 text-xs flex items-center justify-between gap-2">
                <div className="truncate">
                  <span className="font-semibold text-gray-700">{log.event_type}</span> - {log.message}
                </div>
                <div className="text-gray-400 whitespace-nowrap">{new Date(log.created_at).toLocaleString()}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
