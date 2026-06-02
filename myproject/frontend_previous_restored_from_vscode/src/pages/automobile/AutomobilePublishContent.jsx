import { useState } from "react";
import { useParams } from "react-router-dom";
import { publishContent } from "../../api/automobile";

export default function AutomobilePublishContent() {
  const { contentId } = useParams();
  const [status, setStatus] = useState("");

  const publish = async () => {
    setStatus("Publishing...");
    try {
      await publishContent(contentId);
      setStatus("Publish task started");
    } catch (err) {
      setStatus(err?.message || "Publish failed");
    }
  };

  if (!contentId) return <p className="text-sm text-gray-500">Missing content id.</p>;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-black text-gray-900">Publish Content</h2>
      <p className="text-sm text-gray-600">Content ID: {contentId}</p>
      <button
        onClick={publish}
        className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white"
      >
        Publish Now
      </button>
      {status && <p className="text-sm text-gray-600">{status}</p>}
    </div>
  );
}
