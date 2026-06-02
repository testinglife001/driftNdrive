import { useState } from "react";
import { useParams } from "react-router-dom";

export default function AutomobileAction({ title, actionLabel, actionFn }) {
  const { id } = useParams();
  const [status, setStatus] = useState("");

  const run = async () => {
    setStatus(`${actionLabel}...`);
    try {
      await actionFn(id);
      setStatus(`${actionLabel} started`);
    } catch (err) {
      setStatus(err?.message || `${actionLabel} failed`);
    }
  };

  if (!id) return <p className="text-sm text-gray-500">Missing automobile id.</p>;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-black text-gray-900">{title}</h2>
      <p className="text-sm text-gray-600">Automobile ID: {id}</p>
      <button
        onClick={run}
        className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white"
      >
        {actionLabel}
      </button>
      {status && <p className="text-sm text-gray-600">{status}</p>}
    </div>
  );
}
