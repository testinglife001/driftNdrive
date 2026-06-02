// ?? frontend/src/pages/AutomobileDetail.jsx
import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  fetchGroupPackage,
  fetchGroupPackageCopy,
  fetchLatestContent,
  listAutomobiles,
} from "../api/automobile";

const AutomobileDetail = () => {
  const { id } = useParams();
  const { isAuthenticated } = useAuth();

  const [auto, setAuto] = useState(null);
  const [groupData, setGroupData] = useState(null);
  const [copyData, setCopyData] = useState(null);
  const [latest, setLatest] = useState(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!id) return;

    listAutomobiles()
      .then((items) => {
        const found = (items || []).find((a) => String(a.id) === String(id));
        setAuto(found || null);
      })
      .catch(() => {});

    fetchLatestContent(id).then(setLatest).catch(() => {});
    fetchGroupPackage(id).then(setGroupData).catch(() => {});
    fetchGroupPackageCopy(id).then(setCopyData).catch(() => {});
  }, [id]);

  const copy = async () => {
    if (!copyData?.caption) return;
    await navigator.clipboard.writeText(copyData.caption);
    setStatus("Copied");
    setTimeout(() => setStatus(""), 1500);
  };

  return (
    <div>
      <h1>Automobile Landing</h1>

      {!id && <p>No car ID provided</p>}

      {id && (
        <div className="mb-4 flex flex-wrap gap-3 text-xs font-bold uppercase tracking-widest">
          <Link className="text-blue-600" to={`/dashboard/automobile/${id}`}>
            Automobile Overview
          </Link>
          <Link className="text-blue-600" to={`/dashboard/automobile/${id}/group-package`}>
            Group Package
          </Link>
          <Link className="text-blue-600" to={`/dashboard/automobile/${id}/group-package-copy`}>
            Group Copy
          </Link>
          <Link className="text-blue-600" to={`/dashboard/automobile/${id}/groups`}>
            Group Tools
          </Link>
        </div>
      )}

      {auto && (
        <div className="mb-4 rounded-lg border border-gray-100 bg-white p-4">
          <h2 className="text-lg font-black text-gray-900">{auto.title}</h2>
          <p className="text-xs text-gray-500">Status: {auto.status}</p>
          {!isAuthenticated && (
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-bold uppercase tracking-widest">
              <span className="text-gray-400">Login to edit</span>
              <Link className="text-blue-600" to="/login">
                Login
              </Link>
            </div>
          )}
        </div>
      )}

      {latest && (
        <div className="mb-4 rounded-lg border border-gray-100 bg-gray-50 p-4">
          <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Latest Content</p>
          <p className="mt-2 text-sm text-gray-700">{latest.fb_post}</p>
        </div>
      )}

      {isAuthenticated && groupData && (
        <div className="mb-4 rounded-lg border border-gray-100 bg-white p-4">
          <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Group Package</p>
          <textarea
            className="mt-2 w-full rounded-lg border border-gray-200 p-3 text-sm"
            rows={6}
            readOnly
            value={groupData.caption || ""}
          />
          {groupData.image && (
            <img
              src={groupData.image}
              alt="Group"
              className="mt-3 max-w-xs rounded-lg border"
            />
          )}
        </div>
      )}

      {isAuthenticated && copyData && (
        <div className="rounded-lg border border-gray-100 bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Quick Copy</p>
            <button
              onClick={copy}
              className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold uppercase tracking-widest text-white"
            >
              Copy
            </button>
          </div>
          <textarea
            className="mt-2 w-full rounded-lg border border-gray-200 p-3 text-sm"
            rows={6}
            readOnly
            value={copyData.caption || ""}
          />
          {status && <p className="mt-2 text-xs text-green-600">{status}</p>}
        </div>
      )}
    </div>
  );
};

export default AutomobileDetail;
