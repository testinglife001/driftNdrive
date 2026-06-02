import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listAutomobiles, deleteAutomobile } from "../../api/automobile";

export default function AutomobileList() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const fetchItems = async () => {
    setLoading(true);
    try {
      const data = await listAutomobiles();
      setItems(data || []);
    } catch (err) {
      setError(err?.message || "Failed to load automobiles");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this automobile?")) return;
    setBusyId(id);
    try {
      await deleteAutomobile(id);
      await fetchItems();
    } catch (err) {
      setError(err?.message || "Delete failed");
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <p className="text-sm text-gray-500">Loading...</p>;
  if (error) return <p className="text-sm text-red-600">{error}</p>;

  const statusClasses = {
    draft: "bg-gray-100 text-gray-700",
    processing: "bg-yellow-100 text-yellow-800",
    generated: "bg-blue-100 text-blue-800",
    published: "bg-green-100 text-green-800",
    failed: "bg-red-100 text-red-700",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-black text-gray-900">Automobile List</h2>
          <p className="text-xs text-gray-500 uppercase tracking-widest">Automation Pipeline</p>
        </div>
        <Link
          to="/dashboard/automobile/create"
          className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white"
        >
          Create
        </Link>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {items.map((auto) => (
          <div
            key={auto.id}
            className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  {auto.title}
                </h3>
                <div className="mt-2 flex items-center gap-2">
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${statusClasses[auto.status] || "bg-gray-100 text-gray-700"}`}>
                    {auto.status}
                  </span>
                  {auto.content?.yt_url && (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-purple-100 text-purple-700">
                      YouTube Ready
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Link
                  to={`/dashboard/automobile/${auto.id}`}
                  className="text-xs font-bold uppercase tracking-widest text-blue-600"
                >
                  Open
                </Link>
                <button
                  onClick={() => handleDelete(auto.id)}
                  disabled={busyId === auto.id}
                  className="text-xs font-bold uppercase tracking-widest text-red-600"
                >
                  {busyId === auto.id ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="rounded-xl bg-gray-50 p-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Video</p>
                <p className="text-xs font-bold text-gray-700 truncate">
                  {auto.video ? "Available" : "Not generated"}
                </p>
              </div>
              <div className="rounded-xl bg-gray-50 p-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Hashtags</p>
                <p className="text-xs font-bold text-gray-700 truncate">
                  {auto.content?.hashtags?.length ? auto.content.hashtags.slice(0, 3).join(", ") : "N/A"}
                </p>
              </div>
              <div className="rounded-xl bg-gray-50 p-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">YouTube</p>
                <p className="text-xs font-bold text-gray-700 truncate">
                  {auto.content?.yt_url ? "Linked" : "Not linked"}
                </p>
              </div>
            </div>

            {auto.content?.fb_post && (
              <div className="mt-4 rounded-xl border border-gray-100 bg-white p-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Latest FB Post</p>
                <p className="mt-2 text-xs text-gray-600 line-clamp-3">{auto.content.fb_post}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
