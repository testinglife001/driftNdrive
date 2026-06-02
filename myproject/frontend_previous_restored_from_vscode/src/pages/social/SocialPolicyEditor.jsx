import React, { useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import PageContainer from "../../components/layout/PageContainer";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import socialApi from "../../api/socialApi";
import { toast } from "react-hot-toast";

const DEFAULT_CONFIG = { max_retries: 3, base_delay_sec: 120 };

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const normalizePolicy = (config = {}) => {
  const defaultSection = config.default || DEFAULT_CONFIG;
  const platforms = Object.keys(config || {})
    .filter((key) => key !== "default")
    .map((platform) => ({
      platform,
      max_retries: config[platform]?.max_retries ?? DEFAULT_CONFIG.max_retries,
      base_delay_sec: config[platform]?.base_delay_sec ?? DEFAULT_CONFIG.base_delay_sec,
    }));
  return {
    default: {
      max_retries: defaultSection.max_retries ?? DEFAULT_CONFIG.max_retries,
      base_delay_sec: defaultSection.base_delay_sec ?? DEFAULT_CONFIG.base_delay_sec,
    },
    platforms,
  };
};

const buildPayloadFromForm = (state) => {
  const payload = {
    default: {
      max_retries: clamp(Math.round(state.default.max_retries ?? DEFAULT_CONFIG.max_retries), 0, 20),
      base_delay_sec: clamp(Math.round(state.default.base_delay_sec ?? DEFAULT_CONFIG.base_delay_sec), 10, 3600),
    },
  };
  state.platforms.forEach((entry) => {
    const key = (entry.platform || "").trim().toLowerCase();
    if (!key) return;
    payload[key] = {
      max_retries: clamp(Math.round(entry.max_retries ?? DEFAULT_CONFIG.max_retries), 0, 20),
      base_delay_sec: clamp(Math.round(entry.base_delay_sec ?? DEFAULT_CONFIG.base_delay_sec), 10, 3600),
    };
  });
  return payload;
};

const buildPolicyDiff = (prev = {}, next = {}) => {
  const keys = new Set([...(Object.keys(prev || {})), ...(Object.keys(next || {}))]);
  const diff = [];
  keys.forEach((platform) => {
    const prevCfg = prev[platform] || {};
    const nextCfg = next[platform] || {};
    [
      { field: "max_retries", label: "Max retries" },
      { field: "base_delay_sec", label: "Backoff (s)" },
    ].forEach(({ field, label }) => {
      const prevVal = prevCfg[field];
      const nextVal = nextCfg[field];
      if (prevVal !== nextVal) {
        diff.push({
          platform: platform === "default" ? "Default" : platform,
          field: label,
          prev: prevVal,
          next: nextVal,
        });
      }
    });
  });
  return diff;
};

const SocialPolicyEditor = () => {
  const [workspaces, setWorkspaces] = useState([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [policyState, setPolicyState] = useState(normalizePolicy());
  const [initialPolicy, setInitialPolicy] = useState(null);
  const [revisions, setRevisions] = useState([]);
  const [platformOptions, setPlatformOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [policyError, setPolicyError] = useState("");

  const loadWorkspaces = async () => {
    try {
      const res = await socialApi.getWorkspaces();
      setWorkspaces(res.data?.results || res.data || []);
    } catch (err) {
      console.error("Unable to load workspaces", err);
    }
  };

  const loadPlatformOptions = async () => {
    try {
      const res = await socialApi.getPlatforms();
      setPlatformOptions(res.data || []);
    } catch (err) {
      console.error("Unable to load platform options", err);
    }
  };

  const fetchPolicy = async () => {
    setLoading(true);
    setPolicyError("");
    try {
      const params = workspaceId ? { workspace: workspaceId } : {};
      const res = await socialApi.getRetryPolicy(params);
      setPolicyState(normalizePolicy(res.data));
      setInitialPolicy(res.data);
      await fetchRevisions();
    } catch (err) {
      console.error("Policy load failed", err);
      setPolicyError("Unable to load the current policy for this scope.");
    } finally {
      setLoading(false);
    }
  };

  const fetchRevisions = async () => {
    try {
      const params = workspaceId ? { workspace: workspaceId } : {};
      const res = await socialApi.getRetryPolicyRevisions(params);
      setRevisions(res.data || []);
    } catch (err) {
      console.error("Revisions load failed", err);
    }
  };

  useEffect(() => {
    loadWorkspaces();
    loadPlatformOptions();
  }, []);

  useEffect(() => {
    fetchPolicy();
  }, [workspaceId]);

  const handleDefaultChange = (field, value) => {
    setPolicyState((prev) => ({
      ...prev,
      default: {
        ...prev.default,
        [field]: value,
      },
    }));
  };

  const handlePlatformChange = (index, field, value) => {
    setPolicyState((prev) => {
      const platforms = [...prev.platforms];
      platforms[index] = {
        ...platforms[index],
        [field]: value,
      };
      return {
        ...prev,
        platforms,
      };
    });
  };

  const addPlatformOverride = () => {
    setPolicyState((prev) => ({
      ...prev,
      platforms: [
        ...prev.platforms,
        { platform: "", max_retries: DEFAULT_CONFIG.max_retries, base_delay_sec: DEFAULT_CONFIG.base_delay_sec },
      ],
    }));
  };

  const removePlatformOverride = (index) => {
    setPolicyState((prev) => ({
      ...prev,
      platforms: prev.platforms.filter((_, idx) => idx !== index),
    }));
  };

  const diffRows = useMemo(() => {
    if (!initialPolicy) return [];
    const next = buildPayloadFromForm(policyState);
    return buildPolicyDiff(initialPolicy, next);
  }, [initialPolicy, policyState]);

  const policyPayload = useMemo(() => buildPayloadFromForm(policyState), [policyState]);

  const handleSavePolicy = async () => {
    if (!policyPayload.default) return;
    setSaving(true);
    try {
      const body = { policy: policyPayload, workspace: workspaceId || null };
      const params = workspaceId ? { workspace: workspaceId } : {};
      const res = await socialApi.updateRetryPolicy(body, params);
      const normalized = normalizePolicy(res.data);
      setPolicyState(normalized);
      setInitialPolicy(res.data);
      await fetchRevisions();
      toast.success("Policy saved.");
    } catch (err) {
      console.error("Policy save failed", err);
      toast.error("Failed to save policy.");
    } finally {
      setSaving(false);
    }
  };

  const loadRevision = (rev) => {
    setPolicyState(normalizePolicy(rev.new_config));
    setInitialPolicy(rev.new_config);
    toast(`Loaded snapshot from ${new Date(rev.created_at).toLocaleString()}`);
  };

  const hasChanges = diffRows.length > 0;

  return (
    <PageContainer title="Policy Editor" subtitle="Workspace-scoped retry + workflow guardrails">
      <div className="space-y-6">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Policy scope</p>
              <p className="text-sm text-gray-600">Choose the workspace or keep the global policy.</p>
            </div>
            <Select value={workspaceId} onChange={(event) => setWorkspaceId(event.target.value)}>
              <option value="">Global (staff-only)</option>
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </Select>
          </div>
          {policyError && <div className="text-sm text-red-600">{policyError}</div>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Default max retries</label>
              <Input
                type="number"
                min={0}
                max={20}
                value={policyState.default.max_retries}
                onChange={(e) => handleDefaultChange("max_retries", Number(e.target.value))}
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Default backoff (seconds)</label>
              <Input
                type="number"
                min={10}
                max={3600}
                value={policyState.default.base_delay_sec}
                onChange={(e) => handleDefaultChange("base_delay_sec", Number(e.target.value))}
                className="mt-1"
              />
            </div>
          </div>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="text-xs text-blue-600 font-black uppercase tracking-[0.4em]">
              {hasChanges ? "Changes ready to save" : "No changes detected"}
            </div>
            <Button onClick={handleSavePolicy} disabled={!hasChanges || saving || loading} isLoading={saving}>
              Save policy
            </Button>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Platform overrides</p>
              <p className="text-[11px] text-gray-500">Add explicit policy for channels such as facebook or youtube.</p>
            </div>
            <Button variant="secondary" size="sm" onClick={addPlatformOverride} className="gap-2">
              <Plus size={14} /> Add override
            </Button>
          </div>
          {platformOptions.length > 0 && (
            <div className="text-[10px] text-gray-500 border border-dashed border-gray-200 rounded-xl p-3">
              Suggested platforms: {platformOptions.map((p) => p.code).join(", ")}.
            </div>
          )}
          <div className="space-y-4">
            {policyState.platforms.map((entry, idx) => (
              <div key={`${entry.platform}-${idx}`} className="rounded-xl border border-gray-100 p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs font-black tracking-[0.3em] uppercase text-gray-400">Override #{idx + 1}</div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removePlatformOverride(idx)}
                    className="text-red-500"
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Platform key</label>
                    <Input
                      value={entry.platform}
                      onChange={(e) => handlePlatformChange(idx, "platform", e.target.value)}
                      placeholder="facebook"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Max retries</label>
                    <Input
                      type="number"
                      min={0}
                      max={20}
                      value={entry.max_retries}
                      onChange={(e) => handlePlatformChange(idx, "max_retries", Number(e.target.value))}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Backoff (seconds)</label>
                    <Input
                      type="number"
                      min={10}
                      max={3600}
                      value={entry.base_delay_sec}
                      onChange={(e) => handlePlatformChange(idx, "base_delay_sec", Number(e.target.value))}
                      className="mt-1"
                    />
                  </div>
                </div>
              </div>
            ))}
            {!policyState.platforms.length && (
              <div className="rounded-xl border border-dashed border-gray-200 p-4 text-sm text-gray-500">
                Add a platform override to set stricter retry policies per channel.
              </div>
            )}
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Policy diff</p>
                <p className="text-[11px] text-gray-500">Comparing current inputs to the last saved configuration.</p>
              </div>
              <div className="text-xs font-black uppercase tracking-[0.35em] text-gray-400">{diffRows.length} change(s)</div>
            </div>
            <div className="space-y-3">
              {diffRows.length === 0 && <div className="text-sm text-gray-500">No uncovered changes.</div>}
              {diffRows.map((row, index) => (
                <div key={`${row.platform}-${row.field}-${index}`} className="flex items-center gap-3 text-sm">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-[0.3em] bg-gray-100 text-gray-700">
                    {row.platform}
                  </span>
                  <span className="text-[10px] uppercase tracking-[0.2em] text-gray-500">{row.field}</span>
                  <span className="font-black text-gray-900">{row.prev ?? "\u2014"}</span>
                  <span className="text-[10px] text-emerald-600">? {row.next}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-4">
            <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Policy revisions</p>
                  <p className="text-[11px] text-gray-500">Recent snapshots stored with actor metadata.</p>
                </div>
                <span className="text-xs text-gray-400">{revisions.length}</span>
              </div>
              <div className="space-y-3 max-h-72 overflow-y-auto">
                {revisions.length === 0 && <div className="text-sm text-gray-500">No revisions yet.</div>}
                {revisions.map((rev) => (
                  <div key={rev.id} className="rounded-xl border border-gray-100 p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-gray-500">
                      <span>{rev.actor_name || "System"}</span>
                      <span>{new Date(rev.created_at).toLocaleString()}</span>
                    </div>
                    <div className="text-[12px] font-black text-gray-900">{Object.keys(rev.new_config).length} fields</div>
                    <Button variant="secondary" size="sm" onClick={() => loadRevision(rev)}>
                      Load snapshot
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
};

export default SocialPolicyEditor;
