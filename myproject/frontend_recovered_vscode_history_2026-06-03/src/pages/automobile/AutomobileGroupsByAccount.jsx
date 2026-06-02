import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { groupsByAccount } from "../../api/automobile";

export default function AutomobileGroupsByAccount() {
  const { acc } = useParams();
  const [groups, setGroups] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!acc) return;
    groupsByAccount(acc)
      .then((data) => setGroups(data?.groups || []))
      .catch((err) => setError(err?.message || "Failed to load groups"));
  }, [acc]);

  if (!acc) return <p className="text-sm text-gray-500">Missing account key.</p>;
  if (error) return <p className="text-sm text-red-600">{error}</p>;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-black text-gray-900">Groups: {acc}</h2>
      <ul className="space-y-2 text-sm text-blue-600">
        {groups.map((g) => (
          <li key={g}>
            <a href={g} target="_blank" rel="noreferrer">
              {g}
            </a>
          </li>
        ))}
      </ul>
      {!groups.length && (
        <p className="text-sm text-gray-500">No groups found.</p>
      )}
    </div>
  );
}
