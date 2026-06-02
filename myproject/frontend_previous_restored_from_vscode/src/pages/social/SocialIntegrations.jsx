import React, { useEffect, useMemo, useState } from "react";
import PageContainer from "../../components/layout/PageContainer";
import socialApi from "../../api/socialApi";
import { Card } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { toast } from "react-hot-toast";
import { Slack, MessageCircle, Link, Users, Zap, Globe } from "lucide-react";
import { Loader } from "../../components/ui/Loader";

const DEFAULT_INTEGRATIONS = {
  slack: {
    enabled: true,
    webhook: "https://hooks.slack.com/services/T000/XXXX/XXXX",
    channel: "#enterprise-alerts",
    last_sync: "2026-03-27T05:02:00Z",
  },
  teams: {
    enabled: false,
    webhook: "",
    channel: "Enterprise Ops",
    last_sync: null,
  },
  webhook: {
    enabled: true,
    url: "https://hooks.example.com/social-events",
    description: "Receive JSON payload on publish events",
  },
  crm: {
    enabled: false,
    provider: "Salesforce",
    integration_key: "",
    last_sync: null,
  },
  utm: {
    source: "social_media_manager",
    medium: "social",
    campaign: "enterprise-launch",
  },
};

const AUTOMATION_TIPS = [
  {
    icon: Zap,
    title: "Automation bridge",
    body: "Notify Slack and Teams when a post fails so your ops team can intervene instantly.",
  },
  {
    icon: Globe,
    title: "UTM governance",
    body: "Auto-apply UTM source/medium/campaign tags from workspace templates for every publish.",
  },
  {
    icon: MessageCircle,
    title: "Webhook observability",
    body: "Mirror publish events into downstream analytics via webhooks for CRM sync.",
  },
];

const formatDate = (value) => {
  if (!value) return "Never";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toISOString().replace("T", " ").split(".")[0];
};

export default function SocialIntegrations() {
  const [loading, setLoading] = useState(true);
  const [integrations, setIntegrations] = useState(DEFAULT_INTEGRATIONS);
  const [savingKey, setSavingKey] = useState("");
  const [testStatus, setTestStatus] = useState({});
  const [workspaces, setWorkspaces] = useState([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [eventLogs, setEventLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);

  const loadLogs = async (wsId) => {
    setLogsLoading(true);
    try {
      const res = await socialApi.getIntegrationEventLogs({
        workspace: wsId || undefined,
        ordering: "-created_at",
      });
      const rows = res?.data?.results || res?.data || [];
      setEventLogs(Array.isArray(rows) ? rows.slice(0, 20) : []);
    } catch (err) {
      console.error("Failed to load integration logs", err);
      setEventLogs([]);
    } finally {
      setLogsLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const wsRes = await socialApi.getWorkspaces();
        const wsRows = wsRes?.data?.results || wsRes?.data || [];
        if (mounted) {
          const list = Array.isArray(wsRows) ? wsRows : [];
          setWorkspaces(list);
          const firstWs = list[0]?.id ? String(list[0].id) : "";
          setWorkspaceId(firstWs);
          if (!firstWs) {
            setLoading(false);
            return;
          }
          const res = await socialApi.getIntegrations({ workspace: firstWs });
          if (res.data) {
            setIntegrations((prev) => ({ ...prev, ...(res.data || {}) }));
          }
          await loadLogs(firstWs);
        }
      } catch (err) {
        console.error("Failed to load integrations", err);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, []);

  const handleFieldChange = (section, field, value) => {
    setIntegrations((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }));
  };

  const handleToggle = async (key) => {
    const current = integrations[key];
    setSavingKey(key);
    try {
      const payload = { ...current, enabled: !current.enabled };
      const res = await socialApi.updateIntegration(key, payload, { workspace: workspaceId || undefined });
      setIntegrations((prev) => ({
        ...prev,
        [key]: { ...prev[key], ...(res.data || payload) },
      }));
      toast.success(`${key.toUpperCase()} ${payload.enabled ? "enabled" : "disabled"}`);
    } catch (err) {
      console.error("Integration toggle failed", err);
      toast.error("Unable to update integration");
    } finally {
      setSavingKey("");
    }
  };

  const handleSave = async (key) => {
    const config = integrations[key];
    setSavingKey(key);
    try {
      const res = await socialApi.updateIntegration(key, config, { workspace: workspaceId || undefined });
      setIntegrations((prev) => ({
        ...prev,
        [key]: { ...prev[key], ...(res.data || config) },
      }));
      toast.success(`${key.toUpperCase()} configuration saved`);
    } catch (err) {
      console.error("Integration save failed", err);
      toast.error("Unable to persist configuration");
    } finally {
      setSavingKey("");
    }
  };

  const handleTest = async (key) => {
    setTestStatus((prev) => ({ ...prev, [key]: "testing" }));
    try {
      await socialApi.testIntegration(key, { workspace: workspaceId || undefined }, { workspace: workspaceId || undefined });
      await loadLogs(workspaceId);
      setTestStatus((prev) => ({ ...prev, [key]: "success" }));
      toast.success(`${key.toUpperCase()} test message sent`);
    } catch (err) {
      setTestStatus((prev) => ({ ...prev, [key]: "failed" }));
      console.error("Integration test failed", err);
      toast.error("Test message failed");
    }
  };

  const handleWorkspaceChange = async (value) => {
    setWorkspaceId(value);
    setLoading(true);
    try {
      const res = await socialApi.getIntegrations({ workspace: value || undefined });
      setIntegrations((prev) => ({ ...prev, ...(res.data || {}) }));
      await loadLogs(value);
    } catch (err) {
      console.error("Failed to reload workspace integrations", err);
    } finally {
      setLoading(false);
    }
  };

  const handleRetryLog = async (logId) => {
    try {
      await socialApi.retryIntegrationEventLog(logId);
      toast.success("Retry dispatched.");
      await loadLogs(workspaceId);
    } catch (err) {
      console.error("Retry log failed", err);
      toast.error("Retry failed.");
    }
  };

  const utmUrl = useMemo(() => {
    const params = new URLSearchParams({
      utm_source: integrations.utm.source,
      utm_medium: integrations.utm.medium,
      utm_campaign: integrations.utm.campaign,
    });
    return `https://example.com/landing?${params.toString()}`;
  }, [integrations.utm]);

  if (loading) {
    return (
      <div className="py-20">
        <Loader size="lg" />
      </div>
    );
  }

  return (
    <PageContainer
      title="Integrations & Automation"
      subtitle="Connect Slack, Teams, webhooks, and CRM endpoints, plus generate UTM-ready links"
    >
      <div className="mb-4 flex items-center gap-2">
        <label className="text-xs font-black uppercase tracking-[0.2em] text-gray-500">Workspace</label>
        <select
          value={workspaceId}
          onChange={(e) => handleWorkspaceChange(e.target.value)}
          className="rounded-xl border border-gray-200 px-3 py-2 text-sm bg-white"
        >
          {workspaces.map((ws) => (
            <option key={ws.id} value={ws.id}>{ws.name || `Workspace ${ws.id}`}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        {["slack", "teams", "webhook", "crm"].map((key) => {
          const config = integrations[key];
          const iconMap = {
            slack: Slack,
            teams: MessageCircle,
            webhook: Link,
            crm: Users,
          };
          const Icon = iconMap[key] || Globe;
          return (
            <Card key={key}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icon className="h-5 w-5 text-blue-600" />
                  <div>
                    <h5 className="text-sm font-black text-gray-900 uppercase tracking-[0.3em]">{key}</h5>
                    <p className="text-[10px] text-gray-500">
                      {config.enabled ? "Connected" : "Disconnected"}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant={config.enabled ? "success" : "ghost"}
                  isLoading={savingKey === key}
                  onClick={() => handleToggle(key)}
                >
                  {config.enabled ? "Enabled" : "Enable"}
                </Button>
              </div>
              <div className="mt-4 space-y-2 text-[11px] text-gray-600">
                <div>
                  <strong className="font-black text-gray-900">Last sync:</strong> {formatDate(config.last_sync)}
                </div>
                {key === "slack" || key === "teams" ? (
                  <>
                    <Input
                      label="Webhook URL"
                      value={config.webhook}
                      onChange={(e) => handleFieldChange(key, "webhook", e.target.value)}
                    />
                    <Input
                      label="Channel/Group"
                      value={config.channel}
                      onChange={(e) => handleFieldChange(key, "channel", e.target.value)}
                    />
                  </>
                ) : null}
                {key === "webhook" ? (
                  <>
                    <Input
                      label="Listener URL"
                      value={config.url}
                      onChange={(e) => handleFieldChange(key, "url", e.target.value)}
                    />
                    <Input
                      label="Description"
                      value={config.description}
                      onChange={(e) => handleFieldChange(key, "description", e.target.value)}
                    />
                  </>
                ) : null}
                {key === "crm" ? (
                  <>
                    <Input
                      label="Provider"
                      value={config.provider}
                      onChange={(e) => handleFieldChange(key, "provider", e.target.value)}
                    />
                    <Input
                      label="Integration key"
                      value={config.integration_key}
                      onChange={(e) => handleFieldChange(key, "integration_key", e.target.value)}
                    />
                  </>
                ) : null}
                <div className="flex gap-2 pt-2">
                  <Button size="sm" variant="secondary" onClick={() => handleSave(key)} isLoading={savingKey === key}>
                    Save
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleTest(key)}
                    isLoading={testStatus[key] === "testing"}
                  >
                    Test {testStatus[key] === "success" ? "✓" : testStatus[key] === "failed" ? "Retry" : "Ping"}
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-10">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black text-gray-900">Automation signals</h2>
              <p className="text-[11px] text-gray-500">Recommendations for integrating notifications and webhooks</p>
            </div>
            <Button variant="secondary" size="sm">
              Create automation
            </Button>
          </div>
          <div className="mt-6 space-y-4">
            {AUTOMATION_TIPS.map((tip) => (
              <div key={tip.title} className="flex items-start gap-3 rounded-xl border border-gray-100 bg-gray-50 p-4">
                <tip.icon className="h-5 w-5 text-blue-600" />
                <div>
                  <p className="text-sm font-black text-gray-900">{tip.title}</p>
                  <p className="text-[11px] text-gray-600">{tip.body}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h3 className="text-sm font-black uppercase tracking-[0.3em] text-gray-400">UTM Builder</h3>
          <div className="mt-4 space-y-3">
            <Input
              label="utm_source"
              value={integrations.utm.source}
              onChange={(e) => handleFieldChange("utm", "source", e.target.value)}
            />
            <Input
              label="utm_medium"
              value={integrations.utm.medium}
              onChange={(e) => handleFieldChange("utm", "medium", e.target.value)}
            />
            <Input
              label="utm_campaign"
              value={integrations.utm.campaign}
              onChange={(e) => handleFieldChange("utm", "campaign", e.target.value)}
            />
            <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-3 text-[11px] text-gray-600">
              <p className="font-black text-gray-900">Preview:</p>
              <p className="break-all">{utmUrl}</p>
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-10">
        <Card>
          <h3 className="text-sm font-black uppercase tracking-[0.3em] text-gray-400">Webhook Delivery Logs</h3>
          {logsLoading && <div className="text-sm text-gray-500 mt-3">Loading logs...</div>}
          {!logsLoading && eventLogs.length === 0 && (
            <div className="text-sm text-gray-500 mt-3">No webhook delivery logs yet.</div>
          )}
          {!logsLoading && eventLogs.length > 0 && (
            <div className="mt-4 space-y-2">
              {eventLogs.map((log) => (
                <div key={log.id} className="rounded-xl border border-gray-100 p-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                  <div>
                    <div className="text-xs font-black text-gray-900">
                      {log.event_type} {log.success ? "success" : "failed"}
                    </div>
                    <div className="text-[11px] text-gray-500">
                      {formatDate(log.created_at)} {log.status_code ? `| HTTP ${log.status_code}` : ""} | Attempt {log.attempt_no}
                    </div>
                    {log.error && <div className="text-[11px] text-red-600 mt-1">{log.error}</div>}
                  </div>
                  {!log.success && (
                    <Button size="sm" variant="secondary" onClick={() => handleRetryLog(log.id)}>
                      Retry
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </PageContainer>
  );
}
