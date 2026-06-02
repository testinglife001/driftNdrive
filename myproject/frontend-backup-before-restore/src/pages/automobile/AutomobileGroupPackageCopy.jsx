import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { fetchGroupPackageCopy } from "../../api/automobile";

export default function AutomobileGroupPackageCopy() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!id) return;
    fetchGroupPackageCopy(id).then(setData);
  }, [id]);

  const copy = async () => {
    if (!data?.caption) return;
    await navigator.clipboard.writeText(data.caption);
    setStatus("Copied");
    setTimeout(() => setStatus(""), 1500);
  };

  if (!id) return <p className="text-sm text-gray-500">Missing automobile id.</p>;
  if (!data) return <p className="text-sm text-gray-500">Loading...</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-black text-gray-900">Group Copy</h2>
        <button
          onClick={copy}
          className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white"
        >
          Copy
        </button>
      </div>
      <textarea
        className="w-full rounded-lg border border-gray-200 p-3 text-sm"
        rows={8}
        readOnly
        value={data.caption || ""}
      />
      {status && <p className="text-xs text-green-600">{status}</p>}
    </div>
  );
}
