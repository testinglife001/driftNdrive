import React, { useEffect, useMemo, useState } from "react";
import { ShieldCheck, AlertTriangle, Archive, ClipboardList, Globe } from "lucide-react";
import socialApi from "../../api/socialApi";
import Button from "../../components/ui/Button";
import { toast } from "react-hot-toast";

const DEMO_ALERTS = [
  {
    id: "alert-1",
    workspace: "Dhaka Prime Media",
    severity: "critical",
    message: "Facebook token refresh failed during automated publish window.",
    timestamp: "2026-03-20T09:24:00Z",
    workspace_owner: "owner@prime.media",
  },
  {
    id: "alert-2",
    workspace: "Global Mobility",
    severity: "warning",
    message: "Instagram carousel flagged for duplicate alt-text across multiple assets.",
    timestamp: "2026-03-24T15:10:00Z",
    workspace_owner: "compliance@globalmobility.io",
  },
  {
    id: "alert-3",
    workspace: "DriftNDrive Auto",
    severity: "info",
    message: "YouTube short scheduled outside SLA window; queue created.",
    timestamp: "2026-03-25T02:45:00Z",
    workspace_owner: "ops@driftnride.com",
  },
];

const DEMO_RISK = [
  { workspace: "Dhaka Prime Media", type: "Token expiry", score: 86, control: "Automated refresh + alert" },
  { workspace: "Global Mobility", type: "PUBLISHED verifications", score: 72, control: "Policy enforcement checkpoint" },
  { workspace: "DriftNDrive Auto", type: "Content governance", score: 65, control: "AI detection + manual review" },
];

const DEMO_AUDIT = [
  {
    id: "audit-1",
    actor: "reviewer@prime.media",
    action: "Approved banner to Facebook/Instagram",
    target: "Post #842",
    timestamp: "2026-03-25T10:20:00Z",
    severity: "success",
  },
  {
    id: "audit-2",
    actor: "admin@globalmobility.io",
    action: "Updated policy: allowed external link domains",
    target: "Policy v6.2",
    timestamp: "2026-03-24T18:05:00Z",
    severity: "info",
  },
  {
    id: "audit-3",
    actor: "ops@driftnride.com",
    action: "Escalated failed publish retry (YouTube)",
    target: "Post #816",
    timestamp: "2026-03-24T14:01:00Z",
    severity: "warn",
  },
];

const DEMO_POLICIES = [
  {
    id: "policy-6.0",
    name: "Enterprise compliance guardrails",
    author: "Compliance system",
    summary: "Enforce 2FA + approval chain for high-risk platforms.",
    updated_at: "2026-03-26T05:24:00Z",
    diff: "+2FA enforcement\n+Manual review required for new hashtags\n-Deprecated slack notifications",
  },
  {
    id: "policy-5.3",
    name: "Retry & SLA backoff",
    author: "Platform reliability",
    summary: "Retry up to 5 times with exponential backoff per workspace policy.",
    updated_at: "2026-03-22T11:36:00Z",
    diff: "+Backoff jitter\n-Max retries reduced for IG",
  },
];

const GOVERNANCE_MATRIX = [
  { field: "Caption", owner: "Creator", controls: "AI + compliance review before publish" },
  { field: "Media (images/video)", owner: "Media team", controls: "Alt text + duplicate detection" },
  { field: "Links", owner: "Publisher", controls: "Domain allowlist + UTM enforcement" },
  { field: "Scheduling", owner: "Scheduler/Planner", controls: "Timezone-aware queues + SLA alerts" },
];

const severityBadge = {
  critical: "bg-rose-50 text-rose-600 border border-rose-200",
  warning: "bg-amber-50 text-amber-600 border border-amber-200",
  info: "bg-slate-50 text-slate-600 border border-slate-200",
};

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toISOString().replace("T", " ").split(".")[0] + " UTC";
};

const sanitizeSlaHours = (value) => {
  const parsed = Number(value);
  if (Number.isNaN(parsed)) return 1;
  return Math.max(1, parsed);
};

const sanitizeRetries = (value) => {
  const parsed = Number(value);
  if (Number.isNaN(parsed)) return 0;
  return Math.max(0, parsed);
};

export default function SocialComplianceDashboard() {
  const [alerts, setAlerts] = useState(DEMO_ALERTS);
  const [risk, setRisk] = useState(DEMO_RISK);
  const [audit, setAudit] = useState(DEMO_AUDIT);
  const [policies, setPolicies] = useState(DEMO_POLICIES);
  const [loading, setLoading] = useState(true);
  const [automationSettings, setAutomationSettings] = useState([]);
  const [automationLoading, setAutomationLoading] = useState(true);
  const [automationError, setAutomationError] = useState("");
  const [automationSavingId, setAutomationSavingId] = useState(null);
  const [accessSummary, setAccessSummary] = useState(null);
  const [retentionPolicies, setRetentionPolicies] = useState([]);
  const [retentionLoading, setRetentionLoading] = useState(true);
  const [cleanupBusyId, setCleanupBusyId] = useState(null);

  const handleAutomationFieldChange = (id, field, value) => {
    setAutomationSettings((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, [field]: value === "" ? "" : Number(value) } : item
      )
    );
  };

  const handleAutomationToggle = async (setting) => {
    if (!setting) return;
    setAutomationSavingId(setting.id);
    try {
      const payload = { auto_escalate: !setting.auto_escalate };
      const res = await socialApi.updateAutomationSetting(setting.id, payload);
      setAutomationSettings((prev) =>
        prev.map((item) => (item.id === setting.id ? { ...item, ...res.data } : item))
      );
      toast.success("Automation preference updated.");
    } catch (err) {
      console.error("Automation toggle failed", err);
      toast.error("Could not update automation toggle.");
    } finally {
      setAutomationSavingId(null);
    }
  };

  const handleAutomationSave = async (setting) => {
    if (!setting) return;
    setAutomationSavingId(setting.id);
    try {
      const payload = {
        auto_escalate: setting.auto_escalate,
        sla_hours: sanitizeSlaHours(setting.sla_hours),
        retries_before_escalation: sanitizeRetries(setting.retries_before_escalation),
      };
      const res = await socialApi.updateAutomationSetting(setting.id, payload);
      setAutomationSettings((prev) =>
        prev.map((item) => (item.id === setting.id ? { ...item, ...res.data } : item))
      );
      toast.success("Automation settings saved.");
    } catch (err) {
      console.error("Automation save failed", err);
      toast.error("Failed to save automation configuration.");
    } finally {
      setAutomationSavingId(null);
    }
  };

  const automationSummary = useMemo(() => {
    const total = automationSettings.length;
    const auto = automationSettings.filter((item) => item.auto_escalate).length;
    return { total, auto };
  }, [automationSettings]);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        setLoading(true);
        const [alertRes, riskRes, auditRes, policyRes] = await Promise.all([
          socialApi.getComplianceAlerts().catch(() => ({ data: DEMO_ALERTS })),
          socialApi.getRiskScores().catch(() => ({ data: DEMO_RISK })),
          socialApi.getAuditLogs().catch(() => ({ data: DEMO_AUDIT })),
          socialApi.getPolicyHistory().catch(() => ({ data: DEMO_POLICIES })),
        ]);
        if (!mounted) return;
        setAlerts(alertRes.data?.results || alertRes.data || DEMO_ALERTS);
        setRisk(riskRes.data?.results || riskRes.data || DEMO_RISK);
        setAudit(auditRes.data?.results || auditRes.data || DEMO_AUDIT);
        setPolicies(policyRes.data?.results || policyRes.data || DEMO_POLICIES);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    const loadPhase6Compliance = async () => {
      try {
        setRetentionLoading(true);
        const [summaryRes, retentionRes] = await Promise.all([
          socialApi.getComplianceAccessSummary({ days: 30 }).catch(() => ({ data: null })),
          socialApi.getRetentionPolicies().catch(() => ({ data: [] })),
        ]);
        if (!mounted) return;
        setAccessSummary(summaryRes.data || null);
        setRetentionPolicies(retentionRes.data?.results || retentionRes.data || []);
      } finally {
        if (mounted) setRetentionLoading(false);
      }
    };
    loadPhase6Compliance();
    return () => {
      mounted = false;
    };
  }, []);

  const runRetentionDryCleanup = async (policy) => {
    if (!policy?.id) return;
    setCleanupBusyId(policy.id);
    try {
      const res = await socialApi.runRetentionCleanup(policy.id, { dry_run: true });
      const data = res.data || {};
      toast.success(
        `Dry run: audit ${data.audit_logs || 0}, access ${data.access_events || 0}, publish logs ${data.publish_attempt_logs || 0}`
      );
    } catch (err) {
      console.error("Retention dry run failed", err);
      toast.error("Retention dry run failed.");
    } finally {
      setCleanupBusyId(null);
    }
  };

  useEffect(() => {
    let mounted = true;
    const loadAutomation = async () => {
      try {
        setAutomationError("");
        setAutomationLoading(true);
        const res = await socialApi.getAutomationSettings();
        if (!mounted) return;
        setAutomationSettings(res.data?.results || res.data || []);
      } catch (err) {
        console.error("Automation settings load failed", err);
        if (mounted) {
          setAutomationError("Failed to load automation settings.");
          setAutomationSettings([]);
        }
      } finally {
        if (mounted) setAutomationLoading(false);
      }
    };
    loadAutomation();
    return () => {
      mounted = false;
    };
  }, []);

  const alertBySeverity = useMemo(() => {
    return alerts.reduce(
      (acc, alert) => {
        acc[alert.severity] = (acc[alert.severity] || 0) + 1;
        return acc;
      },
      { critical: 0, warning: 0, info: 0 }
    );
  }, [alerts]);

  const highRiskWorkspaces = useMemo(() => {
    return risk
      .filter((item) => item.score > 70)
      .sort((a, b) => b.score - a.score);
  }, [risk]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-black text-gray-900 uppercase tracking-tighter">Enterprise Compliance Dashboard</h1>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-1">
          Risk scoring · Workflow SLAs · Compliance alerts · Audit history
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Risk Scoring</div>
            <ShieldCheck className="h-4 w-4 text-blue-500" />
          </div>
          <div className="space-y-4">
            {risk.map((item) => (
              <div key={item.workspace} className="space-y-1">
                <div className="flex items-center justify-between text-sm font-black text-gray-900">
                  <span>{item.workspace}</span>
                  <span>{item.score}%</span>
                </div>
                <div className="text-[11px] text-gray-500">{item.type}</div>
                <div className="h-2 rounded-full bg-gray-100">
                  <div
                    className="h-2 rounded-full bg-gradient-to-r from-blue-500 to-emerald-400"
                    style={{ width: `${Math.min(item.score, 100)}%` }}
                  />
                </div>
                <div className="text-[10px] text-gray-500">Control: {item.control}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Compliance Alerts</div>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {Object.entries(alertBySeverity).map(([key, value]) => (
              <div key={key} className="rounded-2xl border border-gray-100 bg-slate-50 p-3 text-center">
                <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">{key}</div>
                <div className="text-3xl font-black text-gray-900">{value}</div>
                <div className="text-[9px] text-gray-500">alerts</div>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className={`rounded-2xl border bg-white p-4 text-sm ${severityBadge[alert.severity]}`}
              >
                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-[0.3em]">
                  <span>{alert.workspace}</span>
                  <span>{formatDate(alert.timestamp)}</span>
                </div>
                <div className="mt-2 font-semibold text-gray-900">{alert.message}</div>
                <div className="text-[10px] text-gray-600 mt-1">Owner: {alert.workspace_owner}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Alert Automation & SLA</p>
            <p className="text-sm text-gray-600">Control auto-escalations and SLA windows per workspace.</p>
          </div>
          <div className="text-[12px] font-black text-gray-900">
            {automationSummary.auto}/{automationSummary.total} auto-escalations enabled
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {automationLoading && (
            <div className="md:col-span-3 rounded-2xl border border-dashed border-gray-200 bg-slate-50 p-4 text-center text-sm text-gray-500">
              Loading automation settings...
            </div>
          )}
          {!automationLoading && automationError && (
            <div className="md:col-span-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              {automationError}
            </div>
          )}
          {!automationLoading && !automationError && automationSettings.length === 0 && (
            <div className="md:col-span-3 rounded-2xl border border-gray-100 bg-slate-50 p-4 text-sm text-gray-500">
              No automation settings configured yet. Create one via the workspace settings when ready.
            </div>
          )}
          {!automationLoading &&
            automationSettings.map((setting) => (
              <div key={setting.id} className="rounded-xl border border-gray-100 bg-slate-50 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-black text-gray-900">{setting.workspace_name || "Global"}</div>
                  <Button
                    size="sm"
                    variant={setting.auto_escalate ? "success" : "ghost"}
                    className="text-[10px]"
                    isLoading={automationSavingId === setting.id}
                    onClick={() => handleAutomationToggle(setting)}
                  >
                    {setting.auto_escalate ? "Auto escalate" : "Manual review"}
                  </Button>
                </div>
                <div className="text-[10px] font-bold uppercase tracking-[0.3em] text-gray-500">SLA target</div>
                <input
                  type="number"
                  min="1"
                  value={setting.sla_hours ?? ""}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-1 text-[11px]"
                  onChange={(e) => handleAutomationFieldChange(setting.id, "sla_hours", e.target.value)}
                />
                <div className="text-[10px] font-bold uppercase tracking-[0.3em] text-gray-500">Retries before escalation</div>
                <input
                  type="number"
                  min="0"
                  value={setting.retries_before_escalation ?? ""}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-1 text-[11px]"
                  onChange={(e) =>
                    handleAutomationFieldChange(setting.id, "retries_before_escalation", e.target.value)
                  }
                />
                <div className="text-[11px] text-gray-500">Last escalation: {formatDate(setting.last_escalation)}</div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full text-[10px]"
                  onClick={() => handleAutomationSave(setting)}
                  isLoading={automationSavingId === setting.id}
                >
                  Save settings
                </Button>
              </div>
            ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Suspicious Access Monitoring</div>
            <AlertTriangle className="h-4 w-4 text-rose-500" />
          </div>
          {!accessSummary && <div className="text-sm text-gray-500">No access telemetry yet.</div>}
          {accessSummary && (
            <div className="space-y-2 text-sm text-gray-700">
              <div>Total access events (30d): <span className="font-black text-gray-900">{accessSummary.total || 0}</span></div>
              <div>Suspicious events: <span className="font-black text-rose-600">{accessSummary.suspicious_total || 0}</span></div>
              <div className="pt-2">
                <div className="text-[10px] uppercase font-black tracking-widest text-gray-400 mb-1">Top suspicious reasons</div>
                {(accessSummary.suspicious_by_reason || []).slice(0, 5).map((row) => (
                  <div key={row.reason} className="text-xs text-gray-600">{row.reason}: {row.count}</div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Retention Policy Cleanup</div>
            <Archive className="h-4 w-4 text-blue-600" />
          </div>
          {retentionLoading && <div className="text-sm text-gray-500">Loading retention policies...</div>}
          {!retentionLoading && retentionPolicies.length === 0 && (
            <div className="text-sm text-gray-500">No retention policies configured yet.</div>
          )}
          {!retentionLoading && retentionPolicies.map((policy) => (
            <div key={policy.id} className="rounded-xl border border-gray-100 bg-slate-50 p-3">
              <div className="text-sm font-black text-gray-900">{policy.workspace_name || "Workspace"}</div>
              <div className="text-[11px] text-gray-600">
                Audit: {policy.audit_log_days}d, Access: {policy.access_event_days}d, Publish logs: {policy.publish_attempt_log_days}d
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="mt-2 text-[10px]"
                isLoading={cleanupBusyId === policy.id}
                onClick={() => runRetentionDryCleanup(policy)}
              >
                Run Cleanup Dry-Run
              </Button>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Audit Trail</div>
            <Archive className="h-4 w-4 text-blue-600" />
          </div>
          <div className="divide-y divide-gray-100">
            {(loading ? DEMO_AUDIT : audit).map((entry) => (
              <div key={entry.id} className="space-y-1 py-3">
                <div className="flex items-center justify-between text-[10px] text-gray-500">
                  <span>{entry.actor}</span>
                  <span>{formatDate(entry.timestamp)}</span>
                </div>
                <div className="font-black text-gray-900">{entry.action}</div>
                <div className="text-[11px] text-gray-600">{entry.target}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Policy History</div>
            <ClipboardList className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="space-y-3">
            {(loading ? DEMO_POLICIES : policies).map((policy) => (
              <div key={policy.id} className="rounded-xl border border-gray-100 bg-slate-50 p-3 text-sm">
                <div className="flex items-center justify-between text-[11px] font-black text-gray-900">
                  <span>{policy.name}</span>
                  <span>{formatDate(policy.updated_at)}</span>
                </div>
                <div className="text-[10px] text-gray-500">{policy.summary}</div>
                <p className="text-[10px] text-gray-700 mt-1 whitespace-pre-wrap">{policy.diff}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Content Governance Matrix</p>
            <h2 className="text-base font-black text-gray-900">Controls by field</h2>
          </div>
          <Globe className="h-4 w-4 text-blue-500" />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {GOVERNANCE_MATRIX.map((item) => (
            <div key={item.field} className="rounded-xl border border-gray-100 bg-slate-50 p-4 space-y-1">
              <div className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-500">{item.field}</div>
              <div className="text-sm font-black text-gray-900">{item.owner}</div>
              <div className="text-[10px] text-gray-600">{item.controls}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button>Download Compliance Report (CSV)</Button>
        <Button variant="secondary">Open Audit Review Panel</Button>
        <Button variant="ghost">Schedule SLA Recalibration</Button>
      </div>
    </div>
  );
}
