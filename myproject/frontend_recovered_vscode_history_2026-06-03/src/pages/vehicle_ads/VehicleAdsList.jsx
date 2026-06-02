import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/axios";
import { ENDPOINTS } from "../../api/endpoints";

const statusColors = {
  pending: "bg-gray-100 text-gray-700",
  processing: "bg-yellow-100 text-yellow-800",
  generated: "bg-blue-100 text-blue-800",
  published: "bg-green-100 text-green-800",
  failed: "bg-red-100 text-red-800",
};

const VehicleAdsList = () => {
  const [ads, setAds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    if (!search.trim()) return ads;
    const q = search.toLowerCase();
    return ads.filter((a) =>
      [a.model, a.grade, a.year, a.price, a.status].join(" ").toLowerCase().includes(q)
    );
  }, [ads, search]);

  useEffect(() => {
    const fetchAds = async () => {
      setLoading(true);
      setError("");
      try {
        const params = {};
        if (status) params.status = status;
        const res = await api.get(ENDPOINTS.VEHICLE_ADS, { params });
        setAds(res.data || []);
      } catch (err) {
        setError(err.response?.data?.detail || "Failed to load vehicle ads.");
      } finally {
        setLoading(false);
      }
    };
    fetchAds();
  }, [status]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="rounded-3xl border border-blue-100 bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.08),transparent_45%),radial-gradient(circle_at_bottom,rgba(14,165,233,0.08),transparent_40%)] p-6">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.35em] text-blue-500">Vehicle Ads</p>
            <h1 className="text-3xl font-black text-gray-900">Ad Command Center</h1>
            <p className="text-sm text-gray-500">Manage AI-generated vehicle ads</p>
          </div>
          <Link
            to="/dashboard/vehicle-ads/new"
            className="inline-flex items-center justify-center px-5 py-3 rounded-2xl bg-gray-900 text-white text-xs font-black uppercase tracking-widest"
          >
            New Ad
          </Link>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by model, year, status..."
          className="flex-1 px-4 py-3 rounded-xl border border-gray-200 text-sm"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-4 py-3 rounded-xl border border-gray-200 text-sm"
        >
          <option value="">All Status</option>
          <option value="pending">Pending</option>
          <option value="processing">Processing</option>
          <option value="generated">Generated</option>
          <option value="published">Published</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
        {loading && (
          <div className="p-6 text-sm text-gray-500">Loading...</div>
        )}
        {error && (
          <div className="p-6 text-sm text-red-600">{error}</div>
        )}
        {!loading && !error && filtered.length === 0 && (
          <div className="p-6 text-sm text-gray-500">No ads found.</div>
        )}

        {!loading && !error && filtered.length > 0 && (
          <div className="divide-y divide-gray-100">
            {filtered.map((ad) => (
              <Link
                key={ad.id}
                to={`/dashboard/vehicle-ads/${ad.id}`}
                className="flex flex-col md:flex-row md:items-center justify-between p-5 hover:bg-gray-50 gap-4"
              >
                <div className="min-w-0">
                  <div className="text-sm font-black text-gray-900 truncate">
                    {ad.model || "Untitled"} {ad.year ? `(${ad.year})` : ""}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    {ad.grade || "—"} • {ad.price || "Contact"} • {ad.status}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {ad.year && (
                      <span className="px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-gray-100 text-gray-600">
                        Year {ad.year}
                      </span>
                    )}
                    {ad.model && (
                      <span className="px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-blue-50 text-blue-600">
                        {ad.model}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${statusColors[ad.status] || "bg-gray-100 text-gray-700"}`}>
                    {ad.status}
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                    #{ad.id}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default VehicleAdsList;
