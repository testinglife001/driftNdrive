import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from "react-router-dom";
import api from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';

const AdGenerator = ({ redirectToNewFlow = true }) => {
  const navigate = useNavigate();
  const [rawText, setRawText] = useState('');
  const [loading, setLoading] = useState(false);
  const [adData, setAdData] = useState(null);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('main_post');
  const [imageUrl, setImageUrl] = useState('');

  useEffect(() => {
    if (redirectToNewFlow) {
      navigate("/dashboard/vehicle-ads/new", { replace: true });
    }
  }, [redirectToNewFlow, navigate]);

  if (redirectToNewFlow) {
    return (
      <div className="p-6 text-sm text-gray-500">Redirecting to the new Vehicle Ads flow...</div>
    );
  }

  const handleGenerate = async () => {
    if (!rawText.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const response = await api.post(ENDPOINTS.GENERATE_AD, { vehicle_text: rawText });
      setAdData(response.data);
    } catch (err) {
      console.error(err);
      setError("Failed to generate ad. Please check your input and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = async () => {
    if (!adData?.id) return;
    if (!window.confirm("This will overwrite the current content with a fresh AI version. Continue?")) return;
    
    setLoading(true);
    try {
      const response = await api.post(ENDPOINTS.REGENERATE_AD(adData.id));
      setAdData(response.data);
      alert("Ad content regenerated successfully!");
    } catch (err) {
      alert("Regeneration failed: " + (err.response?.data?.detail || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handlePublish = async () => {
    if (!adData?.id) return;
    setLoading(true);
    try {
      const response = await api.post(ENDPOINTS.PUBLISH_AD(adData.id), { image_url: imageUrl });
      alert("Published successfully! Facebook Post ID: " + response.data.facebook_post_id);
      setAdData(prev => ({ ...prev, status: 'published', facebook_post_id: response.data.facebook_post_id }));
    } catch (err) {
      alert("Publishing failed: " + (err.response?.data?.message || err.message));
    } finally {
      setLoading(false);
    }
  };

  const DataItem = ({ label, value }) => (
    <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
      <span className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">{label}</span>
      <span className="text-xs font-bold text-gray-800">{value || "---"}</span>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 bg-gray-50/30 min-h-screen">
      <header className="mb-10 text-center">
        <h1 className="text-4xl font-black text-gray-900 uppercase tracking-tighter">AI Ad Engine</h1>
        <p className="text-gray-500 font-bold uppercase tracking-[0.3em] text-[10px] mt-2 italic">
          Powering Automations for Dhaka Wheels
        </p>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
        {/* Input Section */}
        <div className="xl:col-span-4 space-y-6">
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 sticky top-8">
            <h2 className="text-sm font-black text-gray-900 uppercase tracking-widest mb-4 flex items-center gap-2">
              <span className="w-2 h-2 bg-blue-600 rounded-full animate-pulse"></span>
              Raw Vehicle Input
            </h2>
            <p className="text-[10px] text-gray-400 font-bold uppercase mb-4 leading-tight">
              Paste your raw vehicle description, features, or even a messy paragraph below.
            </p>
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Example: Toyota Axio 2017 Hybrid, Silver color, 45000km, fresh condition, Auction grade 4, Location Baridhara. Price 18.50 Lakh..."
              className="w-full h-80 p-5 bg-gray-50 border-none rounded-2xl text-sm font-medium text-gray-700 focus:ring-2 focus:ring-blue-600 outline-none transition-all resize-none shadow-inner"
            />
            <button
              onClick={handleGenerate}
              disabled={loading || !rawText}
              className="w-full mt-6 bg-gray-900 hover:bg-black text-white py-4 rounded-2xl text-xs font-black uppercase tracking-widest transition-all shadow-xl disabled:opacity-50 flex justify-center items-center gap-2"
            >
              {loading ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                  Processing...
                </>
              ) : "✨ Generate Full Marketing Suite"}
            </button>
            {error && <p className="mt-4 text-[10px] font-bold text-red-500 uppercase text-center">{error}</p>}
          </div>
        </div>

        {/* Results Section */}
        <div className="xl:col-span-8 space-y-8">
          {!adData && !loading && (
            <div className="h-[600px] bg-white rounded-3xl border-4 border-dashed border-gray-100 flex flex-col items-center justify-center text-gray-300">
              <div className="text-6xl mb-4 opacity-20">🤖</div>
              <p className="font-black uppercase tracking-[0.2em] text-xs">Waiting for input data</p>
            </div>
          )}

          {adData && (
            <div className="space-y-8 animate-fade-in">
              {/* Extraction Dashboard */}
              <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
                <h3 className="text-xs font-black text-blue-600 uppercase tracking-widest mb-6 flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-blue-100 rounded text-blue-600">Step 1</span>
                  Extracted Vehicle Intelligence
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <DataItem label="Vehicle Code" value={adData.vehicle_code} />
                  <DataItem label="Model" value={adData.model} />
                  <DataItem label="Grade" value={adData.grade} />
                  <DataItem label="Year" value={adData.year} />
                  <DataItem label="Engine" value={adData.engine} />
                  <DataItem label="Transmission" value={adData.transmission} />
                  <DataItem label="Mileage" value={adData.mileage} />
                  <DataItem label="Price" value={adData.price} />
                  <DataItem label="Color" value={adData.color} />
                  <DataItem label="Seating" value={adData.seating} />
                  <DataItem label="Auction Grade" value={adData.auction_grade} />
                  <DataItem label="Location" value={adData.location} />
                </div>
                {adData.features?.length > 0 && (
                  <div className="mt-6 p-4 bg-gray-50 rounded-2xl">
                    <span className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Extracted Features</span>
                    <div className="flex flex-wrap gap-2">
                      {adData.features.map((f, i) => (
                        <span key={i} className="px-3 py-1 bg-white border border-gray-100 rounded-full text-[10px] font-bold text-gray-600">
                          ✓ {f}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Marketing Content Suite */}
              <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
                <div className="bg-gray-900 p-6 flex flex-wrap gap-2 overflow-x-auto border-b border-white/5">
                  {[
                    { id: 'main_post', label: 'FB Main Post', icon: '📝' },
                    { id: 'boost_ad', label: 'Boost Copy', icon: '🚀' },
                    { id: 'headlines', label: 'Headlines', icon: '💡' },
                    { id: 'strategy', label: 'Engagement', icon: '💬' },
                    { id: 'video', label: 'Video Script', icon: '🎬' },
                    { id: 'seo', label: 'SEO & Tags', icon: '🏷️' },
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${
                        activeTab === tab.id ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30' : 'bg-white/5 text-gray-400 hover:bg-white/10'
                      }`}
                    >
                      <span>{tab.icon}</span> {tab.label}
                    </button>
                  ))}
                </div>

                <div className="p-8 min-h-[400px]">
                  {activeTab === 'main_post' && (
                    <div className="space-y-6">
                      <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100 shadow-inner">
                        <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap font-medium">
                          {adData.generated_main_post || "No main post generated."}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {adData.hashtags?.map((h, i) => (
                          <span key={i} className="text-xs font-black text-blue-600">#{h.replace('#', '')}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeTab === 'boost_ad' && (
                    <div className="bg-blue-50/50 p-6 rounded-2xl border border-blue-100 italic">
                      <p className="text-sm text-blue-900 leading-relaxed whitespace-pre-wrap font-bold">
                        {adData.facebook_boost_ad || "No boost ad copy available."}
                      </p>
                    </div>
                  )}

                  {activeTab === 'headlines' && (
                    <div className="space-y-4">
                      {adData.headline_options?.map((h, i) => (
                        <div key={i} className="flex items-center gap-4 bg-gray-50 p-4 rounded-xl border border-gray-100 hover:border-blue-200 transition">
                          <span className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px] font-black">{i+1}</span>
                          <span className="text-sm font-bold text-gray-800">{h}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeTab === 'strategy' && (
                    <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100 border-l-4 border-l-blue-600">
                      <h4 className="text-[10px] font-black text-blue-600 uppercase mb-4 tracking-widest">Comment & Engagement Plan</h4>
                      <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                        {adData.engagement_strategy || "No strategy defined."}
                      </p>
                    </div>
                  )}

                  {activeTab === 'video' && (
                    <div className="bg-gray-900 text-gray-100 p-8 rounded-2xl font-mono text-xs leading-relaxed border-t-8 border-red-600">
                      <div className="flex justify-between items-center mb-6 border-b border-white/10 pb-4">
                        <span className="text-red-500 font-bold uppercase tracking-widest">PROMOTIONAL VIDEO SCRIPT</span>
                        <span className="text-gray-500">Duration: 30s</span>
                      </div>
                      <p className="whitespace-pre-wrap">{adData.video_script || "No video script available."}</p>
                    </div>
                  )}

                  {activeTab === 'seo' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div>
                        <h4 className="text-[10px] font-black text-gray-400 uppercase mb-4 tracking-widest">Top SEO Keywords</h4>
                        <div className="flex flex-wrap gap-2">
                          {adData.seo_keywords?.map((k, i) => (
                            <span key={i} className="px-3 py-1.5 bg-gray-100 rounded-lg text-xs font-bold text-gray-700">{k}</span>
                          ))}
                        </div>
                      </div>
                      <div>
                        <h4 className="text-[10px] font-black text-gray-400 uppercase mb-4 tracking-widest">Official Hashtags</h4>
                        <div className="flex flex-wrap gap-2">
                          {adData.hashtags?.map((h, i) => (
                            <span key={i} className="px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg text-xs font-black">#{h.replace('#', '')}</span>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="bg-gray-50 p-8 border-t border-gray-100">
                  <div className="flex flex-col md:flex-row gap-6 items-end">
                    <div className="flex-1 w-full">
                      <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Optional Image URL (for Facebook Post)</label>
                      <input 
                        type="text" 
                        value={imageUrl} 
                        onChange={(e) => setImageUrl(e.target.value)}
                        placeholder="https://example.com/vehicle-image.jpg"
                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 outline-none transition-all"
                      />
                    </div>
                    <div className="flex gap-4 w-full md:w-auto">
                      <button
                        onClick={handleRegenerate}
                        disabled={loading || adData.status === 'published'}
                        className="flex-1 md:flex-none px-6 py-3 bg-white border border-gray-200 text-gray-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-gray-100 transition shadow-sm disabled:opacity-50"
                      >
                        🔄 Regenerate
                      </button>
                      <button
                        onClick={handlePublish}
                        disabled={loading || adData.status === 'published'}
                        className="flex-1 md:flex-none px-8 py-3 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition shadow-lg shadow-blue-600/30 disabled:opacity-50 disabled:bg-green-500"
                      >
                        {adData.status === 'published' ? '✅ Published' : '🚀 Publish to Facebook'}
                      </button>
                    </div>
                  </div>
                  
                  {adData.status === 'published' && adData.facebook_post_id && (
                    <div className="mt-4 p-3 bg-green-50 border border-green-100 rounded-xl flex items-center justify-between">
                      <span className="text-[10px] font-bold text-green-700 uppercase tracking-widest">Live on Facebook</span>
                      <span className="text-[10px] font-mono font-bold text-green-600">ID: {adData.facebook_post_id}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdGenerator;
