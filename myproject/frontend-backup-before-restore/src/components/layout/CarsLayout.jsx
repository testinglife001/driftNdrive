import { Link } from "react-router-dom";

export default function CarsLayout({ children }) {
  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200 bg-[linear-gradient(135deg,rgba(14,116,144,0.12),rgba(30,64,175,0.08),rgba(255,255,255,0.9))] p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-500">Fleet</p>
            <h1 className="text-2xl md:text-3xl font-black text-slate-900">Car Management</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/dashboard/cars"
              className="px-4 py-2 rounded-xl bg-white/90 border border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-700"
            >
              Listings
            </Link>
            <Link
              to="/dashboard/cars/add"
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest"
            >
              Add Car
            </Link>
            <Link
              to="/dashboard/cars/modification-studio"
              className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-[10px] font-black uppercase tracking-widest"
            >
              Mod Studio
            </Link>
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}


