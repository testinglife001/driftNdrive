import React from 'react';

const MarketingStatCard = ({ label, value, trend, colorClass = "bg-blue-600" }) => (
  <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow group">
    <div className="flex items-center justify-between mb-4">
      <div className={`w-8 h-8 rounded-lg ${colorClass} opacity-10 group-hover:opacity-20 transition-opacity`} />
      <span className="text-[9px] font-black text-green-600 bg-green-50 px-2 py-1 rounded-full uppercase tracking-widest">{trend}</span>
    </div>
    <h3 className="text-3xl font-black text-gray-900 tracking-tight">{value}</h3>
    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">{label}</p>
  </div>
);

export default MarketingStatCard;
