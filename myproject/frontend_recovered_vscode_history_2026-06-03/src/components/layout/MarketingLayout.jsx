import { Link } from "react-router-dom";

export default function MarketingLayout({ children }) {
  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-rose-100 bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.18),transparent_45%),radial-gradient(circle_at_right,rgba(244,63,94,0.12),transparent_40%)] p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-amber-500">Marketing</p>
            <h1 className="text-2xl md:text-3xl font-black text-gray-900">Marketing & Ads</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/dashboard/marketing"
              className="px-4 py-2 rounded-xl bg-white/90 border border-amber-100 text-[10px] font-black uppercase tracking-widest text-amber-700"
            >
              Hub
            </Link>
            <Link
              to="/dashboard/marketing/groups"
              className="px-4 py-2 rounded-xl bg-white/90 border border-amber-100 text-[10px] font-black uppercase tracking-widest text-amber-700"
            >
              Groups
            </Link>
            <Link
              to="/dashboard/marketing/create"
              className="px-4 py-2 rounded-xl bg-rose-600 text-white text-[10px] font-black uppercase tracking-widest"
            >
              Create Ad
            </Link>
            <Link
              to="/dashboard/marketing/admin"
              className="px-4 py-2 rounded-xl bg-white/90 border border-amber-100 text-[10px] font-black uppercase tracking-widest text-amber-700"
            >
              Admin
            </Link>
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}
