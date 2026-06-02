import { useEffect, useMemo, useState } from "react";
import api from "../../api/axios";
import { ENDPOINTS } from "../../api/endpoints";

const STATUS_OPTIONS = [
  "all",
  "queued",
  "in_progress",
  "filled_waiting_manual_submit",
  "completed",
  "failed",
];

const KIND_OPTIONS = ["all", "group_post", "marketplace_vehicle"];

function formatDate(value) {
  if (!value) return "-";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString();
}

export default function AutomationQueueAdmin() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [kindFilter, setKindFilter] = useState("all");
  const [refreshMs, setRefreshMs] = useState(5000);
  const [retryingId, setRetryingId] = useState(null);

  const loadJobs = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get(ENDPOINTS.AUTOMATION_JOBS);
      const list = Array.isArray(res.data) ? res.data : res.data?.results || [];
      setJobs(list);
    } catch (e) {
      setError(e?.response?.data?.detail || e.message || "Failed to load jobs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, []);

  useEffect(() => {
    if (!refreshMs || Number(refreshMs) < 1000) return undefined;
    const timer = setInterval(() => {
      loadJobs();
    }, Number(refreshMs));
    return () => clearInterval(timer);
  }, [refreshMs]);

  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      const statusOk = statusFilter === "all" || job.status === statusFilter;
      const kindOk = kindFilter === "all" || job.kind === kindFilter;
      return statusOk && kindOk;
    });
  }, [jobs, statusFilter, kindFilter]);

  const retryFailedJob = async (job) => {
    setRetryingId(job.id);
    setError("");
    try {
      await api.post(ENDPOINTS.AUTOMATION_JOB_REPORT(job.id), {
        status: "queued",
        meta: {
          ...job.meta,
          retried_at: new Date().toISOString(),
          retried_from_status: job.status,
        },
      });
      await loadJobs();
    } catch (e) {
      setError(e?.response?.data?.detail || e.message || "Retry failed");
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black uppercase tracking-wider text-white">Automation Queue Admin</h1>
          <p className="text-xs text-slate-400">Monitor queue states and retry failed jobs.</p>
        </div>
        <button
          type="button"
          onClick={loadJobs}
          className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-black uppercase tracking-wider text-white hover:bg-blue-500"
        >
          Refresh
        </button>
      </div>

      <div className="grid gap-3 rounded-xl border border-white/10 bg-slate-900/60 p-4 md:grid-cols-4">
        <label className="space-y-1 text-xs text-slate-300">
          <span>Status</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-md border border-white/10 bg-slate-950 px-2 py-2 text-xs text-white"
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs text-slate-300">
          <span>Kind</span>
          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="w-full rounded-md border border-white/10 bg-slate-950 px-2 py-2 text-xs text-white"
          >
            {KIND_OPTIONS.map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs text-slate-300">
          <span>Auto Refresh (ms)</span>
          <input
            type="number"
            min="1000"
            step="1000"
            value={refreshMs}
            onChange={(e) => setRefreshMs(e.target.value)}
            className="w-full rounded-md border border-white/10 bg-slate-950 px-2 py-2 text-xs text-white"
          />
        </label>

        <div className="rounded-md border border-white/10 bg-slate-950 p-2 text-xs text-slate-300">
          <div>Total: <span className="font-black text-white">{jobs.length}</span></div>
          <div>Filtered: <span className="font-black text-white">{filteredJobs.length}</span></div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-900/20 px-3 py-2 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-white/10 bg-slate-900/60">
        <table className="min-w-full text-left text-xs text-slate-200">
          <thead className="bg-slate-800/80 text-[10px] uppercase tracking-wider text-slate-300">
            <tr>
              <th className="px-3 py-2">ID</th>
              <th className="px-3 py-2">Kind</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Attempts</th>
              <th className="px-3 py-2">Updated</th>
              <th className="px-3 py-2">Meta</th>
              <th className="px-3 py-2">Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredJobs.map((job) => (
              <tr key={job.id} className="border-t border-white/5 align-top">
                <td className="px-3 py-2 font-black">{job.id}</td>
                <td className="px-3 py-2">{job.kind}</td>
                <td className="px-3 py-2">{job.status}</td>
                <td className="px-3 py-2">{job.attempts ?? "-"}</td>
                <td className="px-3 py-2">{formatDate(job.updated_at)}</td>
                <td className="px-3 py-2">
                  <pre className="max-w-[340px] overflow-auto whitespace-pre-wrap break-words text-[10px] text-slate-400">
                    {JSON.stringify(job.meta || {}, null, 2)}
                  </pre>
                </td>
                <td className="px-3 py-2">
                  <button
                    type="button"
                    disabled={job.status !== "failed" || retryingId === job.id}
                    onClick={() => retryFailedJob(job)}
                    className="rounded-md bg-amber-600 px-2 py-1 text-[10px] font-black uppercase tracking-wide text-white disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {retryingId === job.id ? "Retrying..." : "Retry"}
                  </button>
                </td>
              </tr>
            ))}
            {!loading && filteredJobs.length === 0 && (
              <tr>
                <td colSpan="7" className="px-3 py-8 text-center text-slate-400">No jobs found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {loading && <p className="text-xs text-slate-400">Loading jobs...</p>}
    </section>
  );
}
