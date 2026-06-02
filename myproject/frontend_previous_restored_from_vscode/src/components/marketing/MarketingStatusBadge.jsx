import React from 'react';

const STATUS_COLORS = {
  draft:      "bg-gray-100 text-gray-600 border-gray-200",
  processing: "bg-orange-50 text-orange-600 border-orange-100",
  ready:      "bg-blue-50 text-blue-600 border-blue-100 animate-pulse",
  posted:     "bg-green-100 text-green-700 border-green-200",
  published:  "bg-green-100 text-green-700 border-green-200",
  failed:     "bg-red-50 text-red-600 border-red-100",
  pending:    "bg-yellow-50 text-yellow-600 border-yellow-100",
  active:     "bg-green-50 text-green-600 border-green-100",
  paused:     "bg-gray-100 text-gray-500 border-gray-200",
  synced:     "bg-teal-50 text-teal-600 border-teal-100",
};

const MarketingStatusBadge = ({ status }) => {
  const colorClass = STATUS_COLORS[status?.toLowerCase()] || "bg-gray-50 text-gray-400 border-gray-100";
  
  return (
    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border ${colorClass}`}>
      {status || 'Unknown'}
    </span>
  );
};

export default MarketingStatusBadge;
