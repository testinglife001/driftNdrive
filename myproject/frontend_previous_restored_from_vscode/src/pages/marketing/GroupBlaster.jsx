import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';

const GroupBlaster = () => {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [groups, setGroups] = useState([]);
  const [queue, setQueue] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState('');
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [queueLoading, setQueueLoading] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    fetchInitialData();
    fetchQueue();
  }, []);

  const fetchInitialData = async () => {
    try {
      const [prodRes, groupRes] = await Promise.all([
        api.get(ENDPOINTS.MARKETING_PRODUCTS),
        api.get(ENDPOINTS.MARKETING_GROUPS)
      ]);
      setProducts(prodRes.data);
      setGroups(groupRes.data);
    } catch (err) {
      console.error("Failed to fetch blaster data", err);
    }
  };

  const fetchQueue = async () => {
    setQueueLoading(true);
    try {
      const res = await api.get(ENDPOINTS.MARKETING_GROUP_QUEUE);
      setQueue(res.data);
    } catch (err) {
      console.error("Failed to fetch queue", err);
    } finally {
      setQueueLoading(false);
    }
  };

  const handleGroupToggle = (groupId) => {
    setSelectedGroups(prev => 
      prev.includes(groupId) 
        ? prev.filter(id => id !== groupId) 
        : [...prev, groupId]
    );
  };

  const handleBlast = async () => {
    if (!selectedProduct || selectedGroups.length === 0) return;
    setLoading(true);
    setMessage(null);
    try {
      const response = await api.post(ENDPOINTS.MARKETING_BLAST_GROUPS, {
        product_id: selectedProduct,
        group_ids: selectedGroups
      });
      setMessage({ type: 'success', text: response.data.message });
      setSelectedGroups([]);
      fetchQueue(); // Refresh queue
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || "Blast failed" });
    } finally {
      setLoading(false);
    }
  };

  const handlePublishItem = async (itemId) => {
    if (!window.confirm("Publish this item immediately?")) return;
    try {
      await api.post(ENDPOINTS.MARKETING_PUBLISH_GROUP_ITEM(itemId));
      alert("Item published!");
      fetchQueue();
    } catch (err) {
      alert("Publish failed: " + (err.response?.data?.error || err.message));
    }
  };

  const handleAdminMarkPosted = async (itemId) => {
    if (!window.confirm("Admin: Mark as posted without API call?")) return;
    try {
      await api.post(ENDPOINTS.ADMIN_MARK_GROUP_POSTED(itemId));
      fetchQueue();
    } catch (err) {
      alert("Admin action failed");
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-8 font-sans">
      <header className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <Link to="/dashboard/marketing" className="text-[10px] font-black text-gray-400 uppercase tracking-widest hover:text-gray-900 transition mb-2 block">← Back to Hub</Link>
          <h1 className="text-4xl font-black text-gray-900 uppercase tracking-tighter">Group Blaster</h1>
          <p className="text-[10px] font-bold text-blue-600 uppercase tracking-[0.3em] mt-1">Automated Social Distribution Engine</p>
        </div>
        <div className="flex gap-3">
           <button onClick={fetchQueue} className="px-5 py-2.5 bg-white border border-gray-200 rounded-xl text-[10px] font-black uppercase tracking-widest text-gray-600 hover:border-gray-400 transition">↻ Refresh Queue</button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Col: Blaster Form */}
        <div className="lg:col-span-5 space-y-8">
          <div className="bg-white p-8 rounded-[2rem] shadow-sm border border-gray-100">
            <h2 className="text-sm font-black text-gray-900 uppercase tracking-widest mb-6 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs">1</span>
              Select Inventory
            </h2>
            <select 
              className="w-full p-4 bg-gray-50 border-none rounded-xl text-sm font-bold text-gray-700 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
              value={selectedProduct}
              onChange={(e) => setSelectedProduct(e.target.value)}
            >
              <option value="">-- Choose Vehicle to Promote --</option>
              {products.map(p => (
                <option key={p.id} value={p.id}>{p.name} — ৳{p.price}</option>
              ))}
            </select>
          </div>

          <div className="bg-white p-8 rounded-[2rem] shadow-sm border border-gray-100 flex-1">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-sm font-black text-gray-900 uppercase tracking-widest flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs">2</span>
                Target Groups
              </h2>
              <button 
                onClick={() => setSelectedGroups(selectedGroups.length === groups.length ? [] : groups.map(g => g.id))}
                className="text-[9px] font-black text-blue-600 uppercase hover:underline"
              >
                {selectedGroups.length === groups.length ? 'Deselect All' : 'Select All'}
              </button>
            </div>
            
            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 scrollbar-thin">
              {groups.map(g => (
                <label key={g.id} className={`flex items-center gap-4 p-4 rounded-xl cursor-pointer border transition-all ${selectedGroups.includes(g.id) ? 'bg-blue-50 border-blue-200' : 'bg-gray-50 border-transparent hover:bg-gray-100'}`}>
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${selectedGroups.includes(g.id) ? 'border-blue-600 bg-blue-600' : 'border-gray-300'}`}>
                    {selectedGroups.includes(g.id) && <span className="text-white text-[10px]">✓</span>}
                  </div>
                  <input 
                    type="checkbox"
                    checked={selectedGroups.includes(g.id)}
                    onChange={() => handleGroupToggle(g.id)}
                    className="hidden"
                  />
                  <div className="flex-1">
                    <div className="text-xs font-black text-gray-800">{g.name}</div>
                    <div className="flex items-center gap-2 mt-1">
                       <span className={`text-[8px] font-bold uppercase px-1.5 py-0.5 rounded ${g.post_as_page ? 'bg-purple-100 text-purple-700' : 'bg-orange-100 text-orange-700'}`}>
                          {g.post_as_page ? "Page Post" : "User Post"}
                       </span>
                       <span className="text-[8px] font-bold text-gray-400 uppercase">{g.privacy || 'Public'}</span>
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {message && (
            <div className={`p-4 rounded-xl text-xs font-bold text-center uppercase tracking-widest ${message.type === 'success' ? 'bg-green-50 text-green-600 border border-green-100' : 'bg-red-50 text-red-600 border border-red-100'}`}>
              {message.text}
            </div>
          )}

          <button
            onClick={handleBlast}
            disabled={loading || !selectedProduct || selectedGroups.length === 0}
            className="w-full bg-gray-900 hover:bg-black text-white py-5 rounded-2xl text-xs font-black uppercase tracking-[0.2em] transition-all shadow-xl hover:shadow-2xl hover:-translate-y-1 disabled:opacity-50 disabled:transform-none"
          >
            {loading ? "Initializing Blast..." : "🚀 Launch Campaign"}
          </button>
        </div>

        {/* Right Col: Queue Status */}
        <div className="lg:col-span-7 space-y-8">
          <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden min-h-[600px] flex flex-col">
            <div className="p-8 border-b border-gray-50 bg-gray-50/30 flex justify-between items-center">
              <div>
                <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest">Active Queue</h3>
                <p className="text-[10px] font-bold text-gray-400 uppercase mt-1">Pending & Scheduled Posts</p>
              </div>
              <span className="px-3 py-1 bg-gray-200 text-gray-600 rounded-full text-[10px] font-black">{queue.length} Pending</span>
            </div>

            <div className="flex-1 overflow-y-auto p-4 scrollbar-thin">
              {queueLoading ? (
                <div className="flex justify-center items-center h-full text-xs font-bold text-gray-400 uppercase tracking-widest">Loading Queue...</div>
              ) : queue.length === 0 ? (
                <div className="flex justify-center items-center h-full text-xs font-bold text-gray-400 uppercase tracking-widest">Queue is empty</div>
              ) : (
                <div className="space-y-3">
                  {queue.map(item => (
                    <div key={item.id} className="bg-white p-5 rounded-xl border border-gray-100 hover:border-blue-100 hover:shadow-md transition-all group">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Vehicle</span>
                          <div className="text-xs font-black text-gray-900">{item.product_name || `Product #${item.product}`}</div>
                        </div>
                        <div className={`px-2 py-1 rounded text-[9px] font-black uppercase tracking-widest ${
                          item.status === 'queued' ? 'bg-yellow-50 text-yellow-600' : 
                          item.status === 'processing' ? 'bg-blue-50 text-blue-600 animate-pulse' : 
                          'bg-gray-100 text-gray-500'
                        }`}>
                          {item.status}
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2 mb-4 bg-gray-50 p-2 rounded-lg">
                        <span className="text-lg">👥</span>
                        <div className="text-[10px] font-bold text-gray-600 line-clamp-1">{item.group_name || `Group #${item.group}`}</div>
                      </div>

                      <div className="flex gap-2">
                        {item.status !== 'posted' && (
                          <button 
                            onClick={() => handlePublishItem(item.id)}
                            className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-blue-700 transition"
                          >
                            Publish Now
                          </button>
                        )}
                        {user?.is_staff && (
                          <button 
                            onClick={() => handleAdminMarkPosted(item.id)}
                            className="px-3 py-2 bg-red-50 text-red-600 rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-red-100 border border-red-100"
                            title="Admin Force Mark Posted"
                          >
                            ✓ Admin
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GroupBlaster;
