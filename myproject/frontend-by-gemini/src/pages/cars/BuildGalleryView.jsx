import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/axios";
import { ENDPOINTS } from "../../api/endpoints";
import toast from "react-hot-toast";

export default function BuildGalleryView() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const run = async () => {
      try {
        const res = await api.get(ENDPOINTS.VISUAL_PROJECT_GALLERY, { params: { limit: 60 } });
        setItems(Array.isArray(res.data) ? res.data : res.data.results || []);
      } catch (err) {
        toast.error("Failed to load gallery");
      } finally {
        setLoading(false);
      }
    };
    run();
  }, []);

  return (
    <div className="max-w-6xl mx-auto p-6 md:p-10 text-slate-100">
      <h1 className="text-2xl font-black">Community Build Gallery</h1>
      <p className="text-sm text-slate-400 mt-1">Popular public builds shared by users.</p>
      {loading ? (
        <div className="mt-8 text-sm text-slate-300">Loading gallery...</div>
      ) : (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <Link
              key={item.id}
              to={`/build/${item.public_token}`}
              className="rounded-2xl border border-slate-700 bg-slate-900/70 p-4 hover:border-blue-500 transition-colors"
            >
              <p className="text-sm font-bold">{item.name}</p>
              <p className="text-xs text-slate-400 mt-1">Car ID: {item.car}</p>
              <p className="text-[11px] text-slate-500 mt-2">
                Exports: {item.export_count || 0} • Layers: {item.layer_count || item.layers?.length || 0}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
