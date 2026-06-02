import { Link, Outlet } from "react-router-dom";

export default function SocialLayout({ children }) {
  const content = children || <Outlet />;
  return (
    <div className="rounded-[32px] border border-slate-100 bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.08),transparent_45%),radial-gradient(circle_at_bottom,rgba(14,165,233,0.08),transparent_40%)] p-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-400">Social</p>
          <h1 className="text-2xl md:text-3xl font-black text-slate-900">Social Operations</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/dashboard/social"
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-700"
          >
            Dashboard
          </Link>
          <Link
            to="/dashboard/social/posts"
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest"
          >
            Posts
          </Link>
          <Link
            to="/dashboard/social/calendar"
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-700"
          >
            Calendar
          </Link>
        </div>
      </div>
      {content}
    </div>
  );
}
