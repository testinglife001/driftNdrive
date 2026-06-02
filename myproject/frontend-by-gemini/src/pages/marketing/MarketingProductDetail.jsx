import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';

const MarketingProductDetail = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [processing, setProcessing] = useState(null);

  useEffect(() => {
    fetchContent();
  }, [id]);

  const fetchContent = async () => {
    try {
      const res = await api.get(ENDPOINTS.MARKETING_PRODUCT_CONTENT(id));
      setData(res.data);
    } catch (err) {
      console.error("Failed to load product content", err);
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (itemId, endpoint, isAI = false, loadingId = null) => {
    const activeId = loadingId || itemId;
    if (isAI) setProcessing("AI is reimagining content...");
    else setActionLoading(activeId);
    
    try {
      await api.post(endpoint(itemId));
      await fetchContent();
      if (!isAI) alert("Action successful!");
    } catch (err) {
      alert("Action failed: " + (err.response?.data?.error || err.message));
    } finally {
      setProcessing(null);
      setActionLoading(null);
    }
  };

  const handleCreate = async (type) => {
    setProcessing(`Generating new ${type}...`);
    try {
      const endpoint = type === 'story' ? ENDPOINTS.MARKETING_CREATE_STORY : ENDPOINTS.MARKETING_CREATE_REEL;
      await api.post(endpoint, { product_id: id });
      await fetchContent();
    } catch (err) {
      alert("Creation failed: " + (err.response?.data?.error || err.message));
    } finally {
      setProcessing(null);
    }
  };

  if (loading) return <div className="p-20 text-center font-black uppercase text-gray-400 tracking-widest animate-pulse">Loading Marketing Intelligence...</div>;
  if (!data) return <div className="p-20 text-center text-red-500 font-black uppercase tracking-widest">Product not found.</div>;

  const { product, posts, stories, reels, groups } = data;

  const StatusBadge = ({ status }) => {
    const colors = {
      draft: 'bg-gray-100 text-gray-600',
      scheduled: 'bg-blue-100 text-blue-600',
      posted: 'bg-green-100 text-green-600',
      failed: 'bg-red-100 text-red-600',
    };
    return (
      <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest ${colors[status] || colors.draft}`}>
        {status}
      </span>
    );
  };

  const ContentSection = ({ title, items, icon, type, publishEp, regenEp, adminPublishEp, adminRegenEp, createType }) => (
    <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden mb-8">
      <div className="px-8 py-6 bg-gray-50/50 border-b border-gray-100 flex justify-between items-center">
        <h3 className="text-xs font-black text-gray-900 uppercase tracking-widest flex items-center gap-2">
          <span className="text-lg">{icon}</span> {title} <span className="text-gray-400 ml-1">({items.length})</span>
        </h3>
        {createType && (
          <button 
            onClick={() => handleCreate(createType)}
            disabled={!!processing}
            className="px-4 py-2 bg-gray-900 text-white rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-black transition disabled:opacity-50"
          >
            + Create {createType}
          </button>
        )}
      </div>
      
      {items.length === 0 ? (
        <div className="p-10 text-center text-[10px] font-bold text-gray-400 uppercase tracking-widest">
          No {title.toLowerCase()} generated yet.
        </div>
      ) : (
        <div className="divide-y divide-gray-50">
          {items.map(item => (
            <div key={item.id} className="p-6 hover:bg-gray-50/30 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-xs font-black text-gray-900">#{item.id}</span>
                  <StatusBadge status={item.status} />
                  <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">v{item.version || 1}</span>
                </div>
                {item.content && (
                  <p className="text-xs text-gray-500 line-clamp-2 font-medium leading-relaxed max-w-2xl">
                    {item.content || item.caption || "No text content"}
                  </p>
                )}
                {item.scheduled_for && (
                   <div className="mt-2 text-[9px] font-bold text-blue-500 uppercase tracking-widest">
                      📅 Scheduled: {new Date(item.scheduled_for).toLocaleString()}
                   </div>
                )}
              </div>

              <div className="flex flex-col gap-2 min-w-[140px]">
                {/* Standard Actions */}
                <div className="flex gap-2">
                  {regenEp && item.status !== 'posted' && (
                    <button 
                      onClick={() => handleAction(item.id, regenEp, true)}
                      disabled={actionLoading === item.id || !!processing}
                      className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-[9px] font-black uppercase tracking-widest text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                      title="Regenerate with AI"
                    >
                      🔄 Regen
                    </button>
                  )}
                  {publishEp && item.status !== 'posted' && (
                    <button 
                      onClick={() => handleAction(item.id, publishEp)}
                      disabled={actionLoading === item.id || !!processing}
                      className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-blue-700 disabled:opacity-50"
                      title="Publish Now"
                    >
                      🚀 Publish
                    </button>
                  )}
                </div>

                {/* Admin Actions */}
                {user?.is_staff && (
                  <div className="flex gap-2 pt-2 border-t border-gray-100">
                     {adminRegenEp && (
                        <button 
                          onClick={() => handleAction(item.id, adminRegenEp, true)}
                          className="flex-1 px-2 py-1.5 bg-red-50 text-red-600 rounded-md text-[8px] font-black uppercase tracking-widest hover:bg-red-100 border border-red-100"
                          title="Admin Force Regenerate"
                        >
                          ⚡ Force Gen
                        </button>
                     )}
                     {adminPublishEp && (
                        <button 
                           onClick={() => handleAction(item.id, adminPublishEp)}
                           className="flex-1 px-2 py-1.5 bg-red-50 text-red-600 rounded-md text-[8px] font-black uppercase tracking-widest hover:bg-red-100 border border-red-100"
                           title="Admin Force Publish"
                        >
                           ⚡ Force Pub
                        </button>
                     )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto p-8 font-sans pb-24">
      <header className="mb-10">
        <Link to="/dashboard/marketing" className="inline-flex items-center gap-2 text-[10px] font-black text-gray-400 uppercase tracking-widest hover:text-gray-900 transition mb-4">
          ← Back to Hub
        </Link>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <h1 className="text-4xl font-black text-gray-900 uppercase tracking-tighter mb-2">{product.name}</h1>
            <div className="flex items-center gap-4">
              <span className="px-3 py-1 bg-gray-100 text-gray-600 rounded-lg text-[10px] font-black uppercase tracking-widest">{product.slug}</span>
              <span className="text-xs font-bold text-gray-400">৳{product.price}</span>
            </div>
          </div>
          <div className="flex gap-3">
             <button onClick={fetchContent} disabled={loading} className="px-5 py-2.5 border border-gray-200 rounded-xl text-[10px] font-black uppercase tracking-widest text-gray-500 hover:text-gray-900 hover:border-gray-300 transition">
                ↻ Refresh Data
             </button>
          </div>
        </div>
      </header>

      {processing && (
        <div className="fixed inset-0 bg-white/80 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-white p-8 rounded-[2rem] shadow-2xl border border-gray-100 text-center max-w-sm mx-4 animate-bounce-in">
            <div className="w-16 h-16 bg-blue-600 rounded-2xl mx-auto mb-6 flex items-center justify-center animate-spin-slow">
              <span className="text-3xl">✨</span>
            </div>
            <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight mb-2">AI is Working</h3>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">{processing}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-8">
          <ContentSection 
            title="Facebook Posts" 
            items={posts} 
            icon="📝" 
            publishEp={(id) => ENDPOINTS.MARKETING_PUBLISH_POST(id)}
            regenEp={(id) => ENDPOINTS.MARKETING_REGEN_POST(id)}
            adminPublishEp={(id) => ENDPOINTS.ADMIN_PUBLISH_POST(id)}
            adminRegenEp={(id) => ENDPOINTS.ADMIN_REGEN_POST(id)}
          />
          
          <ContentSection 
            title="Groups Blaster Queue" 
            items={groups} 
            icon="👥"
            publishEp={(id) => ENDPOINTS.MARKETING_PUBLISH_GROUP_ITEM(id)}
            adminPublishEp={(id) => ENDPOINTS.ADMIN_MARK_GROUP_POSTED(id)}
          />
        </div>

        <div className="space-y-8">
          <ContentSection 
            title="Stories" 
            items={stories} 
            icon="📸" 
            createType="story"
            publishEp={(id) => ENDPOINTS.MARKETING_PUBLISH_STORY(id)}
            adminPublishEp={(id) => ENDPOINTS.ADMIN_PUBLISH_STORY(id)}
            adminRegenEp={(id) => ENDPOINTS.ADMIN_REGEN_STORY(id)}
          />

          <ContentSection 
            title="Reels" 
            items={reels} 
            icon="🎬" 
            createType="reel"
            publishEp={(id) => ENDPOINTS.MARKETING_PUBLISH_REEL(id)}
            adminPublishEp={(id) => ENDPOINTS.ADMIN_PUBLISH_REEL(id)}
            adminRegenEp={(id) => ENDPOINTS.ADMIN_REGEN_REEL(id)}
          />
        </div>
      </div>
    </div>
  );
};

export default MarketingProductDetail;
