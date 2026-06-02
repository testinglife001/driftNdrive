import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { fetchAutomobileContents } from "../../api/automobile";

export default function AutomobileContents() {
  const { id } = useParams();
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    fetchAutomobileContents(id)
      .then((data) => setItems(data || []))
      .catch((err) => setError(err?.message || "Failed to load contents"));
  }, [id]);

  if (!id) return <p className="text-sm text-gray-500">Missing automobile id.</p>;
  if (error) return <p className="text-sm text-red-600">{error}</p>;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-black text-gray-900">All Contents</h2>
      {items.map((content) => (
        <div
          key={content.id}
          className="rounded-lg border border-gray-100 p-4"
        >
          <p className="text-xs text-gray-500">Slug: {content.slug}</p>
          <p className="mt-2 text-sm text-gray-700">{content.fb_post}</p>
        </div>
      ))}
      {!items.length && (
        <p className="text-sm text-gray-500">No contents yet.</p>
      )}
    </div>
  );
}
