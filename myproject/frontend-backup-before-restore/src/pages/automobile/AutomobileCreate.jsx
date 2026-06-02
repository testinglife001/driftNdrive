import { useState } from "react";
import { createAutomobile } from "../../api/automobile";
import { appendIfPresent, getMissingRequired, parseListInput } from "../../utils/formUtils";

export default function AutomobileCreate() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [statusValue, setStatusValue] = useState("draft");
  const [primaryImage, setPrimaryImage] = useState(null);
  const [videoFile, setVideoFile] = useState(null);
  const [imageUrls, setImageUrls] = useState("");
  const [activeContentId, setActiveContentId] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setStatus("Creating...");
    try {
      const payload = {
        title,
        description,
        status: statusValue,
        active_content: activeContentId
      };
      const missing = getMissingRequired(payload, ["title"]);
      if (missing.length) {
        setError(`Missing required fields: ${missing.join(", ")}`);
        setStatus("");
        return;
      }
      const parsedImages = parseListInput(imageUrls);
      if (parsedImages.error) {
        setError(parsedImages.error);
        setStatus("");
        return;
      }
      const formData = new FormData();
      appendIfPresent(formData, "title", title);
      appendIfPresent(formData, "description", description);
      appendIfPresent(formData, "status", statusValue);
      appendIfPresent(formData, "active_content", activeContentId);
      appendIfPresent(formData, "image_urls", parsedImages.value);
      if (primaryImage) formData.append("primary_image", primaryImage);
      if (videoFile) formData.append("video", videoFile);
      await createAutomobile(formData);
      setStatus("Created successfully.");
      setTitle("");
      setDescription("");
      setStatusValue("draft");
      setPrimaryImage(null);
      setVideoFile(null);
      setImageUrls("");
      setActiveContentId("");
    } catch (err) {
      setError(err?.message || "Failed to create automobile");
      setStatus("");
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <h2 className="text-lg font-black text-gray-900">Create Automobile</h2>

      <div>
        <label className="text-xs font-bold uppercase tracking-widest text-gray-500">
          Title
        </label>
        <input
          className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
      </div>

      <div>
        <label className="text-xs font-bold uppercase tracking-widest text-gray-500">
          Description
        </label>
        <textarea
          className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <div>
        <label className="text-xs font-bold uppercase tracking-widest text-gray-500">
          Status
        </label>
        <select
          className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
          value={statusValue}
          onChange={(e) => setStatusValue(e.target.value)}
        >
          <option value="draft">Draft</option>
          <option value="processing">Processing</option>
          <option value="generated">Generated</option>
          <option value="published">Published</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      <div>
        <label className="text-xs font-bold uppercase tracking-widest text-gray-500">
          Primary Image
        </label>
        <input
          type="file"
          accept="image/*"
          className="mt-2 w-full text-sm"
          onChange={(e) => setPrimaryImage(e.target.files?.[0] || null)}
        />
      </div>

      <div>
        <label className="text-xs font-bold uppercase tracking-widest text-gray-500">
          Video
        </label>
        <input
          type="file"
          accept="video/*"
          className="mt-2 w-full text-sm"
          onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
        />
      </div>

      <div>
        <label className="text-xs font-bold uppercase tracking-widest text-gray-500">
          Image URLs (CSV or JSON)
        </label>
        <textarea
          className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
          rows={3}
          value={imageUrls}
          onChange={(e) => setImageUrls(e.target.value)}
          placeholder="https://... , https://..."
        />
      </div>

      <div>
        <label className="text-xs font-bold uppercase tracking-widest text-gray-500">
          Active Content ID
        </label>
        <input
          className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
          value={activeContentId}
          onChange={(e) => setActiveContentId(e.target.value)}
          placeholder="Optional content ID"
        />
      </div>

      <button
        type="submit"
        className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white"
      >
        Create
      </button>

      {status && <p className="text-sm text-green-600">{status}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
