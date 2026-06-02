// 📁 src/pages/AutomationDashboard.jsx
import React from "react";
import { useParams } from "react-router-dom";
import GroupBlastPanel from "../components/GroupBlastPanel";

export default function AutomationDashboard() {
  const { id } = useParams();

  return (
    <div>
      <h1>🚀 Automation Dashboard</h1>

      <p>Car ID: {id}</p>

      {id && <GroupBlastPanel carId={id} />}
    </div>
  );
}