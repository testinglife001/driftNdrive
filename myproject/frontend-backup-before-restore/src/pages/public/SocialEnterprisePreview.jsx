import React, { useEffect, useMemo, useState } from "react";
import Button from "../../components/ui/Button";
import { Link } from "react-router-dom";
import socialApi from "../../api/socialApi";

const EnterpriseStat = ({ label, value, meta }) => (
  <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
    <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">{label}</div>
    <div className="mt-2 text-2xl font-black text-gray-900">{value}</div>
    <div className="mt-1 text-[11px] text-gray-500">{meta}</div>
  </div>
);

const FeatureCard = ({ title, body }) => (
  <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm hover:shadow-lg transition">
    <div className="text-xs font-black uppercase tracking-widest text-gray-400">Enterprise</div>
    <div className="mt-2 text-base font-black text-gray-900">{title}</div>
    <div className="mt-2 text-sm text-gray-600">{body}</div>
  </div>
);

export default function SocialEnterprisePreview() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ workspaces: [], accounts: [], posts: [], logs: [] });

  const loadData = async () => {
    setLoading(true);
    try {
      const [wsRes, accRes, postRes, logRes] = await Promise.all([
        socialApi.getWorkspaces(),
        socialApi.getAccounts(),
        socialApi.getPosts(),
        socialApi.getActivityLogs ? socialApi.getActivityLogs() : Promise.resolve({ data: [] }),
      ]);
      setData({
        workspaces: wsRes.data?.results || wsRes.data || [],
        accounts: accRes.data?.results || accRes.data || [],
        posts: postRes.data?.results || postRes.data || [],
        logs: logRes.data?.results || logRes.data || [],
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const workspaceCount = data.workspaces.length;
  const accountCount = data.accounts.length;
  const postsInFlight = data.posts.filter((p) => p.status !== "published").length;

  const approvalsQueue = data.posts
    .filter((p) => ["review", "approved"].includes(p.status))
    .slice(0, 4)
    .map((p) => `${p.status === "review" ? "Review" : "Approved"}: ${p.title || "Untitled"}`);

  const auditTrail = data.logs.slice(0, 4);

  const regionWave = [
    { label: "APAC", count: data.posts.filter((p) => p.status === "scheduled").length, status: "Scheduled" },
    { label: "EMEA", count: data.posts.filter((p) => p.status === "approved").length, status: "Queued" },
    { label: "NA", count: data.posts.filter((p) => p.status === "draft").length, status: "Publishing" },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="rounded-3xl border border-gray-100 bg-gradient-to-br from-slate-50 via-white to-blue-50 p-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-600">
              Enterprise Vision
            </div>
            <h1 className="mt-2 text-3xl md:text-4xl font-black text-gray-900 tracking-tighter">
              Social Media Manager - Enterprise Preview
            </h1>
            <p className="mt-2 text-sm text-gray-600 max-w-2xl">
              Enterprise view pulled from live data: workspaces, accounts, posts, and logs.
            </p>
          </div>
          <div className="flex gap-2">
            <Link to="/demo-tour/enterprise">
              <Button variant="secondary">Enterprise Preview</Button>
            </Link>
            <Button variant="secondary" onClick={loadData} disabled={loading}>
              {loading ? "Loading..." : "Refresh Data"}
            </Button>
            <Link to="/dashboard/social">
              <Button>Open Social Hub</Button>
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <EnterpriseStat label="Workspaces" value={workspaceCount} meta="Regional + brand teams" />
        <EnterpriseStat label="Active Accounts" value={accountCount} meta="Multi-platform coverage" />
        <EnterpriseStat label="Posts in Flight" value={postsInFlight} meta="Draft to published" />
        <EnterpriseStat label="SLA On-Time" value="--" meta="Approvals + publishing" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <FeatureCard
          title="Enterprise Workflow Lanes"
          body="Multi-stage approvals, legal review, brand checks, and auto-escalation for overdue tasks."
        />
        <FeatureCard
          title="Automation & AI Control"
          body="Rule-based auto-publish, AI caption guardrails, and anomaly detection with rollback."
        />
        <FeatureCard
          title="Global Publishing Calendar"
          body="Timezone-aware scheduling, cross-region conflicts, and drag-and-drop bulk reschedules."
        />
      </div>

      <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">
              Live Command Center
            </div>
            <div className="text-xl font-black text-gray-900">Enterprise Operations</div>
          </div>
          <div className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-black uppercase tracking-widest">
            Live
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="rounded-2xl border border-gray-100 bg-gradient-to-br from-white to-slate-50 p-4">
            <div className="text-xs font-black uppercase tracking-widest text-gray-400">Approval Queue</div>
            <div className="mt-3 space-y-2">
              {approvalsQueue.length ? approvalsQueue.map((item, idx) => (
                <div key={idx} className="rounded-xl border border-gray-100 bg-white px-3 py-2 text-[11px] font-semibold text-gray-700 shadow-sm">
                  {item}
                </div>
              )) : (
                <div className="text-[11px] text-gray-500">No approvals yet.</div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-gradient-to-br from-white to-blue-50 p-4">
            <div className="text-xs font-black uppercase tracking-widest text-gray-400">Automations</div>
            <div className="mt-3 text-[11px] text-gray-500">
              Automation rules will appear here once configured.
            </div>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-gradient-to-br from-white to-amber-50 p-4">
            <div className="text-xs font-black uppercase tracking-widest text-gray-400">Publishing Wave</div>
            <div className="mt-3 space-y-2">
              {regionWave.map((item, idx) => (
                <div key={idx} className="rounded-xl border border-amber-100 bg-white px-3 py-2">
                  <div className="text-[10px] font-black uppercase tracking-widest text-gray-500">{item.label}</div>
                  <div className="text-sm font-black text-gray-900">{item.count} posts</div>
                  <div className="text-[10px] text-amber-600">{item.status}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="text-xs font-black uppercase tracking-widest text-gray-400">Audit Trail</div>
          <div className="mt-4 space-y-3">
            {auditTrail.length ? auditTrail.map((item) => (
              <div key={item.id} className="rounded-xl border border-gray-100 p-3">
                <div className="text-[10px] text-gray-400">{new Date(item.created_at).toLocaleString()}</div>
                <div className="text-[11px] font-semibold text-gray-800">{item.actor_email || "System"}</div>
                <div className="text-[11px] text-gray-600">{item.action}</div>
              </div>
            )) : (
              <div className="text-[11px] text-gray-500">No logs yet.</div>
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="text-xs font-black uppercase tracking-widest text-gray-400">Compliance</div>
          <div className="mt-4 text-[11px] text-gray-500">
            Compliance widgets will populate once policy rules are enabled.
          </div>
        </div>
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="text-xs font-black uppercase tracking-widest text-gray-400">Governance</div>
          <div className="mt-4 text-[11px] text-gray-500">
            Governance matrix will appear after roles are configured.
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-gray-100 bg-slate-900 text-white p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Next-Level Features</div>
            <div className="text-xl font-black">Compliance, Audit, and Multi-Brand Scaling</div>
            <div className="text-sm text-slate-300 mt-2">
              Audit trails, content lifecycle approvals, multi-tenant governance, and brand-safe AI.
            </div>
          </div>
          <Button variant="secondary" className="bg-white/10 border-white/20 text-white hover:bg-white/20">
            Request Enterprise Demo
          </Button>
        </div>
      </div>
    </div>
  );
}

