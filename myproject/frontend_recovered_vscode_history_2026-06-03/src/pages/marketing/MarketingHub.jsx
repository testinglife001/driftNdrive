import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';

const MarketingHub = () => {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // Stats - can be real later
  const stats = [
    { label: 'Total Products', value: products.length.toString(), trend: '+2', color: 'bg-blue-500' },
    { label: 'Active Posts', value: '45', trend: '+12%', color: 'bg-purple-500' },
    { label: 'Avg Engagement', value: '3.8k', trend: '+5%', color: 'bg-pink-500' },
    { label: 'Pending Catalog', value: '8', trend: '-2', color: 'bg-orange-500' },
  ];

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      const res = await api.get(ENDPOINTS.MARKETING_PRODUCTS);
      setProducts(res.data);
    } catch (err) {
      console.error("Failed to fetch marketing products", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSyncCatalog = async () => {
    if (!window.confirm("Start full catalog sync with Meta?")) return;
    setSyncing(true);
    try {
      await api.post(ENDPOINTS.MARKETING_SYNC_CATALOG);
      alert("Catalog sync started successfully!");
    } catch (err) {
      alert("Sync failed: " + (err.response?.data?.detail || err.message));
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-8 font-sans">
      <header className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-8">
        <div>
          <h1 className="text-5xl font-black text-gray-900 uppercase tracking-tighter mb-2">Marketing Hub</h1>
          <div className="flex items-center gap-3">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.3em]">Multi-Channel Command Center</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <button 
            onClick={handleSyncCatalog}
            disabled={syncing}
            className="px-6 py-3 bg-white border border-gray-200 rounded-xl text-[10px] font-black uppercase tracking-widest text-gray-600 shadow-sm hover:border-green-500 hover:text-green-600 transition-all disabled:opacity-50"
          >
            {syncing ? '🔄 Syncing...' : '🔄 Sync Catalog'}
          </button>
          <Link 
            to="/dashboard/marketing/groups" 
            className="px-6 py-3 bg-white border border-gray-200 rounded-xl text-[10px] font-black uppercase tracking-widest text-gray-600 shadow-sm hover:border-purple-500 hover:text-purple-600 transition-all"
          >
            👥 Group Blaster
          </Link>
          <Link 
            to="/dashboard/marketing/create" 
            className="px-8 py-3 bg-gray-900 rounded-xl text-[10px] font-black uppercase tracking-widest text-white shadow-xl hover:bg-black hover:shadow-2xl hover:-translate-y-1 transition-all"
          >
            ✨ Create Campaign
          </Link>
        </div>
      </header>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
        {stats.map((stat, idx) => (
          <div key={idx} className="bg-white p-8 rounded-[2rem] shadow-sm border border-gray-100 hover:shadow-lg transition-all group relative overflow-hidden">
            <div className={`absolute -right-6 -top-6 w-24 h-24 rounded-full ${stat.color} opacity-5 group-hover:scale-150 transition-transform duration-700`}></div>
            <div className="flex items-center justify-between mb-6">
              <div className={`w-10 h-10 rounded-xl ${stat.color} bg-opacity-10 flex items-center justify-center text-xl`}>
                {idx === 0 ? '📦' : idx === 1 ? '🚀' : idx === 2 ? '🔥' : '⚠️'}
              </div>
              <span className="text-[9px] font-black text-green-600 bg-green-50 px-2 py-1 rounded-lg uppercase tracking-widest">{stat.trend}</span>
            </div>
            <h3 className="text-4xl font-black text-gray-900 tracking-tight mb-1">{stat.value}</h3>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Admin Diagnostics Section */}
      {user?.is_staff && (
        <div className="mb-12 bg-gray-900 rounded-[2rem] p-8 text-white shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-blue-600 rounded-full blur-[100px] opacity-20 pointer-events-none"></div>
          <div className="relative z-10 flex justify-between items-center mb-6 border-b border-white/10 pb-6">
            <div>
              <h2 className="text-xl font-black uppercase tracking-widest mb-1">Admin Diagnostics & Controls</h2>
              <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">System Health & Direct Actions</p>
            </div>
            <span className="px-3 py-1 bg-red-500/20 text-red-400 rounded-lg text-[9px] font-black uppercase tracking-widest border border-red-500/20">Admin Access Only</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 relative z-10">
             <button onClick={() => window.open(ENDPOINTS.ADMIN_DIAGNOSE_PAGE(1), '_blank')} className="p-4 bg-white/5 border border-white/5 rounded-xl hover:bg-white/10 transition text-left group">
                <span className="block text-lg mb-2 opacity-50 group-hover:opacity-100 transition">🩺</span>
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 group-hover:text-white transition">Diagnose FB Page</span>
             </button>
             <Link to="/dashboard/marketing/groups/queue" className="p-4 bg-white/5 border border-white/5 rounded-xl hover:bg-white/10 transition text-left group">
                <span className="block text-lg mb-2 opacity-50 group-hover:opacity-100 transition">📋</span>
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 group-hover:text-white transition">Manage Group Queue</span>
             </Link>
             <button className="p-4 bg-white/5 border border-white/5 rounded-xl hover:bg-white/10 transition text-left group cursor-not-allowed opacity-50">
                <span className="block text-lg mb-2 opacity-50">⚡</span>
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">Force Cache Clear</span>
             </button>
             <button className="p-4 bg-white/5 border border-white/5 rounded-xl hover:bg-white/10 transition text-left group cursor-not-allowed opacity-50">
                <span className="block text-lg mb-2 opacity-50">📜</span>
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">View System Logs</span>
             </button>
          </div>
        </div>
      )}

      {/* Product Table */}
      <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-10 border-b border-gray-50 flex justify-between items-center bg-gray-50/30">
          <div>
            <h2 className="text-lg font-black text-gray-900 uppercase tracking-widest mb-1">Inventory Marketing Status</h2>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Manage AI-generated content per vehicle</p>
          </div>
          <div className="flex gap-2 items-center px-4 py-2 bg-white rounded-full border border-gray-100 shadow-sm">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
            </span>
            <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Live Sync Active</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-50">
                <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Vehicle</th>
                <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Pricing</th>
                <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">Content Suite</th>
                <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Tone Strategy</th>
                <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                <tr>
                  <td colSpan="5" className="px-10 py-24 text-center">
                    <div className="flex flex-col items-center justify-center gap-4">
                      <div className="w-8 h-8 border-4 border-gray-200 border-t-blue-600 rounded-full animate-spin"></div>
                      <span className="text-xs font-black text-gray-400 uppercase tracking-widest">Loading Intelligence...</span>
                    </div>
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-10 py-24 text-center">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">No active products found.</p>
                    <Link to="/dashboard/marketing/create" className="text-[10px] font-black text-blue-600 uppercase tracking-widest border-b border-blue-600 pb-0.5 hover:text-blue-800 transition">Create First Campaign</Link>
                  </td>
                </tr>
              ) : products.map((p) => (
                <tr key={p.id} className="hover:bg-gray-50/50 transition-colors group">
                  <td className="px-10 py-6">
                    <div className="font-black text-gray-900 text-sm group-hover:text-blue-600 transition-colors">{p.name}</div>
                    <div className="text-[9px] font-bold text-gray-400 uppercase mt-1 tracking-wider">{p.slug}</div>
                  </td>
                  <td className="px-10 py-6">
                    <span className="text-xs font-black text-gray-900 bg-gray-100 px-3 py-1.5 rounded-lg">৳{p.price}</span>
                  </td>
                  <td className="px-10 py-6">
                    <div className="flex justify-center gap-2">
                      {['📝', '📸', '🎬', '🖼️'].map((emoji, i) => (
                        <div key={i} className="w-8 h-8 rounded-full bg-white border border-gray-100 flex items-center justify-center shadow-sm text-xs grayscale hover:grayscale-0 cursor-help opacity-40 hover:opacity-100 hover:scale-110 transition-all" title="Content available">
                          {emoji}
                        </div>
                      ))}
                    </div>
                  </td>
                  <td className="px-10 py-6">
                    <span className="text-[9px] font-black uppercase tracking-widest px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg border border-blue-100">
                      {p.post_tone || 'Standard'}
                    </span>
                  </td>
                  <td className="px-10 py-6 text-right">
                    <Link 
                      to={`/dashboard/marketing/product/${p.id}`}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-white border border-gray-200 rounded-xl text-[9px] font-black uppercase tracking-widest text-gray-600 hover:border-blue-500 hover:text-blue-600 hover:shadow-md transition-all"
                    >
                      Manage Content →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default MarketingHub;
