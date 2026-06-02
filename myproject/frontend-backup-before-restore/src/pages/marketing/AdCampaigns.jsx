import React from 'react';

const AdCampaigns = () => {
  // Mock Data for Analytics
  const stats = [
    { label: 'Total Ads', value: '12', trend: '+2', color: 'bg-blue-500' },
    { label: 'Reach', value: '45.2k', trend: '+12%', color: 'bg-purple-500' },
    { label: 'Engagement', value: '3.8k', trend: '+5%', color: 'bg-pink-500' },
    { label: 'Clicks', value: '892', trend: '+8%', color: 'bg-orange-500' },
  ];

  const recentAds = [
    { id: 1, title: 'Toyota Premio 2021', status: 'Active', reach: '12.5k', clicks: 240, date: '2 days ago' },
    { id: 2, title: 'Honda Civic Turbo', status: 'Completed', reach: '8.2k', clicks: 156, date: '1 week ago' },
    { id: 3, title: 'Nissan X-Trail Hybrid', status: 'Active', reach: '5.1k', clicks: 98, date: '3 days ago' },
  ];

  return (
    <div className="max-w-6xl mx-auto p-6 font-sans">
      <header className="mb-8">
        <h1 className="text-3xl font-black text-gray-900 uppercase tracking-tighter">Marketing Hub</h1>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">Campaign Performance & Analytics</p>
      </header>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        {stats.map((stat, idx) => (
          <div key={idx} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow group">
            <div className="flex items-center justify-between mb-4">
              <div className={`w-10 h-10 rounded-full ${stat.color} opacity-10 group-hover:opacity-20 transition-opacity`} />
              <span className="text-[10px] font-black text-green-600 bg-green-50 px-2 py-1 rounded-full uppercase tracking-widest">{stat.trend}</span>
            </div>
            <h3 className="text-3xl font-black text-gray-900 tracking-tight">{stat.value}</h3>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Performance Chart (CSS only) */}
        <div className="lg:col-span-2 bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest">Weekly Engagement</h3>
            <select className="bg-gray-50 text-[10px] font-bold uppercase tracking-widest py-1 px-3 rounded-lg border-none outline-none">
              <option>Last 7 Days</option>
              <option>Last 30 Days</option>
            </select>
          </div>
          <div className="flex items-end justify-between h-48 gap-2">
            {[40, 65, 30, 85, 50, 75, 60].map((h, i) => (
              <div key={i} className="w-full bg-gray-50 rounded-t-xl relative group overflow-hidden">
                <div 
                  style={{ height: `${h}%` }} 
                  className="absolute bottom-0 w-full bg-blue-600 opacity-80 group-hover:opacity-100 transition-all duration-500 rounded-t-xl"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
            <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
          </div>
        </div>

        {/* Recent Campaigns List */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest mb-6">Recent Campaigns</h3>
          <div className="space-y-4">
            {recentAds.map((ad) => (
              <div key={ad.id} className="flex items-center justify-between p-3 hover:bg-gray-50 rounded-xl transition-colors cursor-pointer">
                <div>
                  <h4 className="text-xs font-black text-gray-800">{ad.title}</h4>
                  <p className="text-[10px] font-bold text-gray-400 mt-0.5">{ad.date}</p>
                </div>
                <div className="text-right">
                  <span className={`block text-[9px] font-black uppercase tracking-widest ${ad.status === 'Active' ? 'text-green-600' : 'text-gray-400'}`}>
                    {ad.status}
                  </span>
                  <span className="text-[10px] font-bold text-gray-500">{ad.reach} Reach</span>
                </div>
              </div>
            ))}
          </div>
          <button className="w-full mt-6 bg-gray-900 text-white py-3 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-black transition">
            View All Campaigns
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdCampaigns;
