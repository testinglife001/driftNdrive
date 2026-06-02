import React, { useState } from 'react';
import api from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';

const AdGenerator = () => {
  const [rawText, setRawText] = useState('');
  const [loading, setLoading] = useState(false);
  const [adData, setAdData] = useState(null);
  const [error, setError] = useState(null);

  const handleGenerate = async () => {
    if (!rawText.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const response = await api.post(ENDPOINTS.GENERATE_AD, { vehicle_text: rawText });
      setAdData(response.data);
    } catch (err) {
      console.error(err);
      setError("Failed to generate ad. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = async () => {
    if (!adData?.id) return;
    setLoading(true);
    try {
      const response = await api.post(ENDPOINTS.REGENERATE_AD(adData.id));
      setAdData(response.data);
    } catch (err) {
      alert("Regeneration failed.");
    } finally {
      setLoading(false);
    }
  };

  const handlePublish = async () => {
    if (!adData?.id) return;
    setLoading(true);
    try {
      const response = await api.post(ENDPOINTS.PUBLISH_AD(adData.id));
      alert("Published successfully! Post ID: " + response.data.facebook_post_id);
      // Update local state to show published status
      setAdData(prev => ({ ...prev, status: 'published', facebook_post_id: response.data.facebook_post_id }));
    } catch (err) {
      alert("Publishing failed: " + (err.response?.data?.message || err.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-4 font-sans">
      
      <header className="mb-8">
        <h1 className="text-3xl font-black text-gray-900 uppercase tracking-tighter">Magic Ad Generator</h1>
        <p className="text-sm font-bold text-gray-500 uppercase tracking-widest mt-2">
          Paste raw vehicle text →  AI Extracts Data →  Creates Facebook Post
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Column: Input */}
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
            <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-3">
              Paste Vehicle Details
            </label>
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="e.g. Toyota Premio 2018 G Superior, Pearl White, 35k mileage, 28 Lakh. Call 017..."
              className="w-full h-64 p-4 bg-gray-50 border-none rounded-xl text-sm font-medium text-gray-700 focus:ring-2 focus:ring-blue-500 outline-none resize-none"
            />
            <button
              onClick={handleGenerate}
              disabled={loading || !rawText}
              className="w-full mt-4 bg-gray-900 hover:bg-black text-white py-4 rounded-xl text-xs font-black uppercase tracking-[0.2em] transition-all shadow-lg hover:shadow-xl disabled:opacity-50"
            >
              {loading ? "AI is Processing..." : "✨ Generate Magic Ad"}
            </button>
          </div>

          {/* Extracted Data Preview */}
          {adData && (
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 animate-fade-in">
              <h3 className="text-xs font-black text-blue-600 uppercase tracking-widest mb-4">AI Extracted Data</h3>
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="bg-gray-50 p-3 rounded-lg">
                  <span className="block text-gray-400 font-bold uppercase text-[9px]">Model</span>
                  <span className="font-bold text-gray-800">{adData.model || "N/A"}</span>
                </div>
                <div className="bg-gray-50 p-3 rounded-lg">
                  <span className="block text-gray-400 font-bold uppercase text-[9px]">Year</span>
                  <span className="font-bold text-gray-800">{adData.year || "N/A"}</span>
                </div>
                <div className="bg-gray-50 p-3 rounded-lg">
                  <span className="block text-gray-400 font-bold uppercase text-[9px]">Price</span>
                  <span className="font-bold text-blue-600">{adData.price || "N/A"}</span>
                </div>
                <div className="bg-gray-50 p-3 rounded-lg">
                  <span className="block text-gray-400 font-bold uppercase text-[9px]">Status</span>
                  <span className={`font-bold uppercase ${adData.status === 'published' ? 'text-green-600' : 'text-orange-500'}`}>
                    {adData.status}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Result & Actions */}
        <div className="space-y-6">
          {error && (
            <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm font-bold border border-red-100">
              {error}
            </div>
          )}

          {adData ? (
            <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-200 animate-slide-up">
              {/* Fake Mobile Header */}
              <div className="bg-gray-50 p-4 border-b flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white font-black text-xs">DW</div>
                  <div>
                    <div className="text-[10px] font-black text-gray-900 uppercase">Dhaka Wheels</div>
                    <div className="text-[9px] font-bold text-gray-400">Sponsored • Just now</div>
                  </div>
                </div>
                <div className="text-gray-300">•••</div>
              </div>

              {/* Ad Content */}
              <div className="p-6 max-h-[500px] overflow-y-auto">
                <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed font-medium">
                  {adData.generated_main_post || "Generating content..."}
                </p>
                {adData.hashtags && (
                  <p className="mt-4 text-blue-600 text-xs font-bold">
                    {adData.hashtags.map(t => `#${t}`).join(' ')}
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="bg-gray-50 p-4 border-t grid grid-cols-2 gap-3">
                <button
                  onClick={handleRegenerate}
                  disabled={loading || adData.status === 'published'}
                  className="bg-white border border-gray-200 text-gray-700 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-gray-100 transition disabled:opacity-50"
                >
                  🔄 Regenerate
                </button>
                <button
                  onClick={handlePublish}
                  disabled={loading || adData.status === 'published'}
                  className="bg-blue-600 text-white py-3 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition shadow-lg shadow-blue-500/30 disabled:opacity-50 disabled:bg-green-600"
                >
                  {adData.status === 'published' ? '✅ Published' : '🚀 Publish Now'}
                </button>
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200 min-h-[400px]">
              <div className="text-center text-gray-400 p-8">
                <span className="text-4xl block mb-2">🪄</span>
                <p className="text-xs font-bold uppercase tracking-widest">Your AI Ad will appear here</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdGenerator;
