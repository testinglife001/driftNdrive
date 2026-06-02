import React, { useState } from "react";
import VehicleAdsList from "./VehicleAdsList";
import VehicleAdCreate from "./VehicleAdCreate";
import AdGenerator from "./AdGenerator";

const VehicleAds = () => {
  const [tab, setTab] = useState("list");

  const TabButton = ({ id, label }) => (
    <button
      onClick={() => setTab(id)}
      className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest ${
        tab === id ? "bg-blue-600 text-white" : "bg-white text-gray-600 border border-gray-200"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <TabButton id="list" label="All Ads" />
        <TabButton id="create" label="New Ad" />
        <TabButton id="legacy" label="Legacy Generator" />
      </div>

      {tab === "list" && <VehicleAdsList />}
      {tab === "create" && <VehicleAdCreate />}
      {tab === "legacy" && <AdGenerator redirectToNewFlow={false} />}
    </div>
  );
};

export default VehicleAds;
