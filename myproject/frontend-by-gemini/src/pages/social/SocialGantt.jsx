import React, { useEffect, useMemo, useState } from "react";
import socialApi from "../../api/socialApi";

const SocialGantt = () => {
  const [campaigns, setCampaigns] = useState([]);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [campRes, postRes] = await Promise.all([
          socialApi.getCampaigns(),
          socialApi.getPosts(),
        ]);
        setCampaigns(campRes.data.results || campRes.data || []);
        setPosts(postRes.data.results || postRes.data || []);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const range = useMemo(() => {
    const campStarts = campaigns.map((c) => new Date(c.start_date));
    const campEnds = campaigns.map((c) => new Date(c.end_date));
    const postStarts = posts
      .filter((p) => p.scheduled_at || p.published_at)
      .map((p) => new Date(p.scheduled_at || p.published_at));
    const postEnds = postStarts;
    const allStarts = [...campStarts, ...postStarts];
    const allEnds = [...campEnds, ...postEnds];
    if (!allStarts.length || !allEnds.length) return null;
    const min = new Date(Math.min(...allStarts));
    const max = new Date(Math.max(...allEnds));
    return { min, max };
  }, [campaigns, posts]);

  const daysBetween = (a, b) => Math.max(1, Math.round((b - a) / (1000 * 60 * 60 * 24)) + 1);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black text-gray-900 uppercase tracking-tighter">Campaign Gantt</h1>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-1">
          Timeline view of campaign windows
        </p>
      </div>

      {loading ? (
        <div className="p-6 text-sm text-gray-500">Loading...</div>
      ) : campaigns.length === 0 && posts.length === 0 ? (
        <div className="p-6 text-sm text-gray-500">No campaigns found.</div>
      ) : (
        <div className="bg-white border border-gray-100 rounded-2xl p-4 space-y-4">
          {campaigns.map((c) => {
            if (!range) return null;
            const start = new Date(c.start_date);
            const end = new Date(c.end_date);
            const total = daysBetween(range.min, range.max);
            const offset = daysBetween(range.min, start) - 1;
            const width = daysBetween(start, end);
            const leftPct = (offset / total) * 100;
            const widthPct = (width / total) * 100;

            return (
              <div key={`campaign-${c.id}`} className="space-y-2">
                <div className="text-sm font-black text-gray-900">Campaign: {c.name}</div>
                <div className="relative h-6 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="absolute h-6 bg-blue-600 rounded-full"
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  />
                </div>
                <div className="text-[10px] text-gray-500">
                  {c.start_date} {"-"} {c.end_date}
                </div>
              </div>
            );
          })}

          {posts
            .filter((p) => p.scheduled_at || p.published_at)
            .map((p) => {
              if (!range) return null;
              const start = new Date(p.scheduled_at || p.published_at);
              const end = start;
              const total = daysBetween(range.min, range.max);
              const offset = daysBetween(range.min, start) - 1;
              const width = 1;
              const leftPct = (offset / total) * 100;
              const widthPct = (width / total) * 100;

              return (
                <div key={`post-${p.id}`} className="space-y-2">
                  <div className="text-sm font-black text-gray-900">Post: {p.title || "Untitled"}</div>
                  <div className="relative h-4 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="absolute h-4 bg-amber-500 rounded-full"
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    />
                  </div>
                  <div className="text-[10px] text-gray-500">
                    {start.toISOString().slice(0, 10)}
                  </div>
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
};

export default SocialGantt;
