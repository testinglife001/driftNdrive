import React, { useEffect, useState } from "react";
import socialApi from "../../api/socialApi";
import Button from "../../components/ui/Button";

export default function SocialPlatforms() {
  const [platforms, setPlatforms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ username: "", slug: "", code: "", logo_url: "" });

  const loadPlatforms = async () => {
    setLoading(true);
    try {
      const res = await socialApi.getPlatforms();
      setPlatforms(res.data?.results || res.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlatforms();
  }, []);

  const createPlatform = async () => {
    if (!form.username || !form.slug || !form.code) return;
    setCreating(true);
    try {
      await socialApi.createPlatform(form);
      setForm({ username: "", slug: "", code: "", logo_url: "" });
      loadPlatforms();
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black text-gray-900 uppercase tracking-tighter">Social Platforms</h1>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-1">
          Create and manage platform definitions
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-3">
          <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">New Platform</div>
          <input
            value={form.username}
            onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
            placeholder="Display name"
            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
          />
          <input
            value={form.slug}
            onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
            placeholder="Slug (e.g. facebook)"
            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
          />
          <input
            value={form.code}
            onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
            placeholder="Code (e.g. facebook)"
            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
          />
          <input
            value={form.logo_url}
            onChange={(e) => setForm((p) => ({ ...p, logo_url: e.target.value }))}
            placeholder="Logo URL (optional)"
            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
          />
          <Button onClick={createPlatform} isLoading={creating}>Create Platform</Button>
        </div>

        <div className="lg:col-span-2 rounded-2xl border border-gray-100 bg-white p-5">
          <div className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-3">Platforms</div>
          {loading ? (
            <div className="text-sm text-gray-500">Loading...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {platforms.map((p) => (
                <div key={p.id} className="rounded-xl border border-gray-100 p-4">
                  <div className="text-sm font-black text-gray-900">{p.username}</div>
                  <div className="text-[10px] text-gray-500">{p.code}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

