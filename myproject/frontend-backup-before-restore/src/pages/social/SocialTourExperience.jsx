import React, { useMemo, useState, useEffect } from "react";
import PageContainer from "../../components/layout/PageContainer";
import Button from "../../components/ui/Button";
import { Sparkles, Clock, ShieldCheck, Archive, Layers, MessageCircle, Calendar, Users, Film, Cpu } from "lucide-react";
import { Link } from "react-router-dom";

const featureCards = [
  {
    title: "Workspace + Roles",
    description: "Multi-tenant workspaces with customizable roles, permissions matrix, and owner-managed governance.",
    icon: <Users size={20} className="text-blue-600" />,
    tag: "Org controls",
  },
  {
    title: "Approval Chains",
    description: "Draft → Review → Approve → Schedule → Publish flows with live reviewer comments and history.",
    icon: <Archive size={20} className="text-amber-600" />,
    tag: "Workflow",
  },
  {
    title: "Bulk Scheduling",
    description: "Drag-and-drop calendar, timezone-aware queueing, and Celery-backed retry policies per platform.",
    icon: <Calendar size={20} className="text-emerald-600" />,
    tag: "Publishing",
  },
  {
    title: "Media Library at Scale",
    description: "Folder + tag cataloging, duplicate intelligence, usage tracking, and auto caption metadata.",
    icon: <Layers size={20} className="text-purple-600" />,
    tag: "Assets",
  },
  {
    title: "Live Collaboration",
    description: "EditorJS + Jodit notes, realtime cursor/selection highlights, tooltips, and sticky preferences saved server-side.",
    icon: <MessageCircle size={20} className="text-sky-600" />,
    tag: "Collaboration",
  },
  {
    title: "Operational Reliability",
    description: "Retry policy editor, publish logs with filters/error types, and force-retry buttons without touching production data.",
    icon: <Cpu size={20} className="text-slate-600" />,
    tag: "Reliability",
    callout: "Monitor error types, policies, and retry flows from the console. Filters let you focus on platforms, and force-retry keeps queue flowing.",
  },
];

const timeline = [
  {
    phase: "Phase 1",
    summary: "Activate workspaces, define roles, connect platforms, and start drafting posts with spintax-aware captions.",
  },
  {
    phase: "Phase 2",
    summary: "Introduce approvals / reviews, schedule batches, and visualize media usage across campaigns.",
  },
  {
    phase: "Phase 3",
    summary: "Wire enterprise dashboards: policy history, publish logs, compliance alerts, analytics KPI tiles.",
  },
  {
    phase: "Phase 4+",
    summary: "Layer in live cursor collaboration, policy editor + history, automation guards, and future AI connectors.",
  },
];

const widgetList = [
  "Live publish log console with filters and retry policy indicators",
  "Audit trail for every action (who, what, when) surfaced under `/social/logs`",
  "Media SLA panel showing duplicate watchlist + usage velocity",
  "Policy editor with diff viewer/revisions for workspace-scoped retry configs",
  "Compliance risk scoring and governance matrix placeholders ready for upstream services",
];

const tourShowcase = [
  { label: "Live Cursor / Selection Sync", status: "Built", detail: "Realtime presence + cursor markers from /posts/presence" },
  { label: "Spintax & AI Variations", status: "Built", detail: "Generate preview variations and copy into drafts" },
  { label: "Media Usage + Duplicates", status: "Built", detail: "Media usage view tracking asset references" },
  { label: "Policy Editor + History", status: "Built", detail: "Retry policy editor + revision diff updates" },
  { label: "Bulk Scheduling Console", status: "Built", detail: "Calendar, queue, and publish log filters" },
  { label: "Compliance + Risk Score Widgets", status: "Planned", detail: "Compliance alerts and risk cards wired for future data" },
  { label: "AI Rewrite & Tone Control", status: "Planned", detail: "Future AI model hooks for rephrasing captions" },
  { label: "Automation + Webhooks", status: "Planned", detail: "Hook automation rules/triggers to Make or n8n" },
  { label: "SSO + SOC2 Controls", status: "Planned", detail: "Enterprise security guardrails (SSO, 2FA, IP allowlist)" },
];

export default function SocialTourExperience() {
  const [callout, setCallout] = useState(null);
  const [tooltipInfo, setTooltipInfo] = useState(null);

  const tooltipText = useMemo(() => {
    if (!tooltipInfo) return "";
    return tooltipInfo.text;
  }, [tooltipInfo]);

  useEffect(() => {
    if (!tooltipInfo) return;
    const timer = setTimeout(() => {
      setTooltipInfo(null);
    }, tooltipInfo.duration || 2500);
    return () => clearTimeout(timer);
  }, [tooltipInfo]);

  const showCallout = (card) => {
    setCallout({
      title: card.title,
      body: card.description,
    });
  };
  return (
    <PageContainer
      title="Social Media Manager Tour"
      subtitle="High-level walkthrough focused on the enterprise features we built—read-only highlights, no data mutation happens here."
      actions={
        <div className="flex gap-2">
          <Link to="/dashboard/social/posts">
            <Button variant="secondary" size="sm">
              Open Post Manager
            </Button>
          </Link>
          <Link to="/dashboard/social/post-history">
            <Button variant="primary" size="sm">
              View history/spintax
            </Button>
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="rounded-3xl border border-gray-100 bg-gradient-to-br from-slate-50 via-white to-blue-50 p-8">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-600">In-page Tour</p>
              <h1 className="mt-2 text-3xl font-black text-gray-900 tracking-[0.2em]">Guided overlay walkthrough</h1>
              <p className="mt-3 text-sm text-gray-600 max-w-2xl">
                This route highlights every capability we added so far. It is read-only: no form submission updates server state, and it never triggers publishing actions.
              </p>
            </div>
            <div className="space-y-2 text-sm text-gray-500">
              <div className="flex items-center gap-2 font-black uppercase tracking-[0.3em]">
                <Sparkles size={16} />
                Tour active
              </div>
              <div className="text-xs">
                Use the action buttons to jump back into the live experiences for post creation or policy editing.
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {featureCards.map((card) => (
            <article
              key={card.title}
              className="rounded-2xl border border-gray-100 bg-white p-5 space-y-3 shadow-sm hover:shadow-lg transition"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.3em] text-gray-400">
                  {card.tag}
                </span>
                {card.icon}
              </div>
              <h3 className="text-lg font-black text-gray-900">{card.title}</h3>
              <p className="text-sm text-gray-600">{card.description}</p>
              <div className="flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => showCallout(card)}
                >
                  Highlight
                </Button>
              </div>
            </article>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Tour steps</p>
              <h2 className="text-xl font-black text-gray-900">Roadmap phases</h2>
            </div>
            <div className="space-y-3">
              {timeline.map((entry) => (
                <div key={entry.phase} className="rounded-xl border border-gray-100 bg-slate-50 p-4">
                  <div className="text-[11px] font-black uppercase tracking-[0.3em] text-gray-500">
                    {entry.phase}
                  </div>
                  <p className="text-sm text-gray-600 mt-1">{entry.summary}</p>
                  <div className="mt-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setTooltipInfo({ text: `${entry.phase}: ${entry.summary}`, duration: 3000 })
                      }
                    >
                      Tooltip highlight
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Operational widgets</p>
              <h2 className="text-xl font-black text-gray-900">Read-only highlights</h2>
            </div>
            <ul className="space-y-2 list-disc pl-5 text-sm text-gray-600">
              {widgetList.map((widget) => (
                <li key={widget}>{widget}</li>
              ))}
            </ul>
          </div>
        </div>
        <div className="relative">
          {tooltipInfo && (
            <div
              className="absolute right-4 top-0 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-2 text-xs font-black uppercase tracking-[0.3em] text-blue-700 shadow-lg transition opacity-100"
            >
              {tooltipText}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Tour compliance</p>
              <h2 className="text-lg font-black text-gray-900">Safe-by-design</h2>
            </div>
            <ShieldCheck size={24} className="text-green-600" />
          </div>
          <p className="text-sm text-gray-600">
            This page never triggers writes—forms in the UI are simulated, buttons navigate to other dashboards,
            and any “preview” content is generated entirely client-side using static descriptions or backend preview endpoints.
          </p>
          <div className="flex gap-2 flex-wrap">
            <Button variant="ghost" size="sm">
              Hover-highlight overlays
            </Button>
            <Button variant="ghost" size="sm">
              Tooltip annotations
            </Button>
            <Button variant="ghost" size="sm">
              Guided callouts
            </Button>
          </div>
        </div>
      </div>

      {callout && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center px-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setCallout(null)}
            aria-hidden="true"
          />
          <div className="relative mx-auto w-full max-w-lg rounded-3xl border border-white/30 bg-white/95 p-6 text-sm shadow-xl transition">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-gray-900">{callout.title}</h3>
              <button
                onClick={() => setCallout(null)}
                className="text-xs font-black uppercase tracking-[0.4em] text-gray-500"
              >
                Close
              </button>
            </div>
            <p className="mt-3 text-gray-700">{callout.body}</p>
            <div className="mt-4 text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">
              Read-only highlight
            </div>
          </div>
        </div>
      )}
    </PageContainer>
  );
}
