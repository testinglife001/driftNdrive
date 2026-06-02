import { Link, Outlet } from "react-router-dom";

export default function AutomationLayout({ children }) {
  const content = children || <Outlet />;
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(15,23,42,0.08),transparent_55%),linear-gradient(180deg,rgba(248,250,252,1),rgba(241,245,249,1))]">
      <div className="mx-auto max-w-6xl px-6 py-8">
        <div className="rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm backdrop-blur">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Automation</p>
              <h1 className="text-2xl md:text-3xl font-black text-slate-900">Automation Console</h1>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/"
                className="px-4 py-2 rounded-xl bg-white/90 border border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-700"
              >
                Home
              </Link>
              <Link
                to="/dashboard"
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest"
              >
                Dashboard
              </Link>
            </div>
          </div>
        </div>
        <div className="mt-6">{content}</div>
      </div>
    </div>
  );
}
