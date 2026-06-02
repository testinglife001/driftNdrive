import { Link } from "react-router-dom";

export default function VehicleAdsLayout({ children }) {
  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-emerald-100 bg-[linear-gradient(120deg,rgba(16,185,129,0.15),rgba(20,184,166,0.1),rgba(255,255,255,0.9))] p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.35em] text-emerald-500">Ads</p>
            <h1 className="text-2xl md:text-3xl font-black text-gray-900">Vehicle Ads</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/dashboard/vehicle-ads"
              className="px-4 py-2 rounded-xl bg-white/90 border border-emerald-100 text-[10px] font-black uppercase tracking-widest text-emerald-700"
            >
              All Ads
            </Link>
            <Link
              to="/dashboard/vehicle-ads/new"
              className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-[10px] font-black uppercase tracking-widest"
            >
              New Ad
            </Link>
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}
