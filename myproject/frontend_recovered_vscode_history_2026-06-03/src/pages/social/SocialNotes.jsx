import React, { useEffect, useMemo, useState } from "react";
import socialApi from "../../api/socialApi";
import EditorJSNotes from "../../components/social/notes/EditorJSNotes";

const SocialNotes = () => {
  const [posts, setPosts] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [selectedPost, setSelectedPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  const filtered = useMemo(() => {
    if (!query.trim()) return posts;
    const q = query.toLowerCase();
    return posts.filter((p) =>
      [p.title, p.caption, p.status].join(" ").toLowerCase().includes(q)
    );
  }, [posts, query]);

  useEffect(() => {
    const fetchPosts = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await socialApi.getPosts();
        setPosts(res.data || []);
        if (res.data?.length) {
          setSelectedId(res.data[0].id);
        }
      } catch (err) {
        setError("Failed to load posts.");
      } finally {
        setLoading(false);
      }
    };
    fetchPosts();
  }, []);

  useEffect(() => {
    const fetchPost = async () => {
      if (!selectedId) return;
      try {
        const res = await socialApi.getPost(selectedId);
        setSelectedPost(res.data);
      } catch (err) {
        setError("Failed to load selected post.");
      }
    };
    fetchPost();
  }, [selectedId]);

  const handleSaveNotes = async (notesData) => {
    if (!selectedPost?.id) return;
    setSaving(true);
    try {
      await socialApi.updatePost(selectedPost.id, { notes: notesData });
      setSelectedPost((prev) => ({ ...prev, notes: notesData }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-1 bg-white border border-gray-100 rounded-2xl p-4">
        <div className="text-xs font-black uppercase tracking-widest text-gray-400 mb-3">
          Posts
        </div>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search posts..."
          className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
        />

        <div className="mt-4 max-h-[65vh] overflow-y-auto">
          {loading && <div className="text-sm text-gray-500">Loading...</div>}
          {error && <div className="text-sm text-red-600">{error}</div>}
          {!loading && !error && filtered.length === 0 && (
            <div className="text-sm text-gray-500">No posts found.</div>
          )}
          <div className="divide-y divide-gray-100">
            {filtered.map((p) => (
              <button
                key={p.id}
                onClick={() => setSelectedId(p.id)}
                className={`w-full text-left p-3 hover:bg-gray-50 ${
                  String(selectedId) === String(p.id) ? "bg-blue-50" : ""
                }`}
              >
                <div className="text-sm font-bold text-gray-900 truncate">
                  {p.title || "Untitled Post"}
                </div>
                <div className="text-[11px] text-gray-500">
                  {p.status || "draft"}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="lg:col-span-2 space-y-3" data-tour="social-notes">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black text-gray-900">Notes</h1>
            <p className="text-xs text-gray-500">EditorJS notes linked to a post</p>
          </div>
          {saving && (
            <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">
              Saving...
            </span>
          )}
        </div>

        {selectedPost ? (
          <EditorJSNotes
            initialData={selectedPost.notes || {}}
            onSave={handleSaveNotes}
          />
        ) : (
          <div className="p-6 text-sm text-gray-500">Select a post to edit notes.</div>
        )}
      </div>
    </div>
  );
};

export default SocialNotes;
