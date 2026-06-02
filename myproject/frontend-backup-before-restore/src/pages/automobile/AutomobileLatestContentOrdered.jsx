import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { fetchLatestContentOrdered } from "../../api/automobile";

export default function AutomobileLatestContentOrdered() {
  const { id } = useParams();
  const [content, setContent] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    fetchLatestContentOrdered(id)
      .then(setContent)
      .catch((err) => setError(err?.message || "No latest content"));
  }, [id]);

  if (!id) return <p className="text-sm text-gray-500">Missing automobile id.</p>;
  if (error) return <p className="text-sm text-red-600">{error}</p>;

  return (
    <div className="space-y-3">
      <h2 className="text-lg font-black text-gray-900">Latest Content (Ordered)</h2>
      <p className="text-sm text-gray-700">{content?.fb_post || "No content"}</p>
      {content?.hashtags?.length > 0 && (
        <div className="text-xs text-gray-500">
          {content.hashtags.join(" ")}
        </div>
      )}
    </div>
  );
}
