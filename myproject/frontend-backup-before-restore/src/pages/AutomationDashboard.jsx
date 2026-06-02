// 📁 src/pages/AutomationDashboard.jsx
import React from "react";
import { Link, useParams } from "react-router-dom";
import GroupBlastPanel from "../components/GroupBlastPanel";

export default function AutomationDashboard() {
  const { id } = useParams();

  return (
    <div>
      <h1>🚀 Automation Dashboard</h1>

      <p>Car ID: {id}</p>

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

      {id && <GroupBlastPanel carId={id} />}
    </div>
  );
}