import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { fetchGroupPackageCopy } from "../../api/automobile";

const GROUPS = [
  "https://www.facebook.com/groups/1441695504068168/",
  "https://www.facebook.com/groups/1956028118371695/",
];

export default function AutomobileGroupTools() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!id) return;
    fetchGroupPackageCopy(id).then(setData);
  }, [id]);

  const copyAndOpen = async () => {
    if (data?.caption) {
      await navigator.clipboard.writeText(data.caption);
      setStatus("Caption copied");
    }
    GROUPS.forEach((g) => window.open(g, "_blank"));
  };

  if (!id) return <p className="text-sm text-gray-500">Missing automobile id.</p>;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-black text-gray-900">Group Tools</h2>
      <p className="text-sm text-gray-600">
        Copy the caption and open your groups to paste manually.
      </p>

      <textarea
        className="w-full rounded-lg border border-gray-200 p-3 text-sm"
        rows={8}
        readOnly
        value={data?.caption || ""}
      />

      <div className="flex flex-wrap gap-3">
        <button
          onClick={copyAndOpen}
          className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white"
        >
          Copy + Open Groups
        </button>
      </div>

      {status && <p className="text-xs text-green-600">{status}</p>}
      <ul className="text-sm text-blue-600">
        {GROUPS.map((g) => (
          <li key={g}>
            <a href={g} target="_blank" rel="noreferrer">
              {g}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
