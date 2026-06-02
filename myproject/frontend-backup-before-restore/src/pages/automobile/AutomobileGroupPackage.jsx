import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { fetchGroupPackage } from "../../api/automobile";

export default function AutomobileGroupPackage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    fetchGroupPackage(id)
      .then(setData)
      .catch((err) => setError(err?.message || "Failed to load group package"));
  }, [id]);

  if (!id) return <p className="text-sm text-gray-500">Missing automobile id.</p>;
  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!data) return <p className="text-sm text-gray-500">Loading...</p>;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-black text-gray-900">Group Package</h2>
      <textarea
        className="w-full rounded-lg border border-gray-200 p-3 text-sm"
        rows={8}
        readOnly
        value={data.caption || ""}
      />
      {data.image && (
        <img
          src={data.image}
          alt="Group"
          className="max-w-xs rounded-lg border"
        />
      )}
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-gray-400">
          Groups
        </p>
        <ul className="mt-2 space-y-1 text-sm text-blue-600">
          {data.groups?.map((g) => (
            <li key={g}>
              <a href={g} target="_blank" rel="noreferrer">
                {g}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
