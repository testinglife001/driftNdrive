import React, { useMemo, useState, useEffect } from 'react';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/ui/Button';
import { Upload, Search, Filter, Grid, List } from 'lucide-react';
import socialApi from '../../api/socialApi';
import SocialMediaGrid from '../../components/social/media/SocialMediaGrid';
import SocialMediaUploader from '../../components/social/media/SocialMediaUploader';
import Modal from '../../components/ui/Modal';
import { toast } from 'react-hot-toast';

const ASSET_PER_PAGE = 20;

export default function MediaLibrary() {
  const [media, setMedia] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [folders, setFolders] = useState([]);
  const [selectedFolder, setSelectedFolder] = useState("");
  const [uploadFolder, setUploadFolder] = useState("");
  const [newFolderName, setNewFolderName] = useState("");
  const [tags, setTags] = useState([]);
  const [uploadTags, setUploadTags] = useState([]);
  const [usage, setUsage] = useState([]);
  const usageSummary = useMemo(() => {
    const assets = new Set();
    const posts = new Set();
    (usage || []).forEach((entry) => {
      if (entry.asset) assets.add(entry.asset);
      if (entry.post) posts.add(entry.post);
    });
    return {
      totalReferences: usage.length,
      uniqueAssets: assets.size,
      uniquePosts: posts.size,
    };
  }, [usage]);
  const recentUsage = useMemo(
    () => [...(usage || [])].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 6),
    [usage]
  );
  const usageByContext = useMemo(() => {
    const map = {};
    (usage || []).forEach((entry) => {
      const label = (entry.context || "Post media").trim() || "Post media";
      map[label] = (map[label] || 0) + 1;
    });
    return map;
  }, [usage]);
  const usageContextHighlights = useMemo(
    () =>
      Object.entries(usageByContext)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3),
    [usageByContext]
  );
  const slaStatus = useMemo(() => {
    const total = usageSummary.totalReferences;
    if (duplicateWatchlist.length > 4) {
      return { label: "Critical", tone: "bg-red-50", color: "text-red-600" };
    }
    if (total > 50) {
      return { label: "High risk", tone: "bg-amber-50", color: "text-amber-600" };
    }
    return { label: "Healthy", tone: "bg-emerald-50", color: "text-emerald-600" };
  }, [duplicateWatchlist.length, usageSummary.totalReferences]);
  const usageVelocity = Math.min(100, Math.round((usageSummary.totalReferences / Math.max(1, media.length || 1)) * 15));
  useEffect(() => {
    fetchMedia();
  }, [selectedFolder]);

  useEffect(() => {
    fetchFolders();
    fetchUsage();
    fetchTags();
  }, []);

  useEffect(() => {
    if (isUploadModalOpen) {
      setUploadFolder(selectedFolder);
      setUploadTags([]);
    }
  }, [isUploadModalOpen, selectedFolder]);

  const duplicateWatchlist = useMemo(() => {
    const map = {};
    (usage || []).forEach((entry) => {
      const asset = entry.asset_details || {};
      const assetId = asset.id || entry.asset;
      if (!assetId) return;
      if (!map[assetId]) {
        map[assetId] = {
          ...asset,
          id: assetId,
          count: 0,
          contexts: new Set(),
        };
      }
      map[assetId].count += 1;
      if (entry.context) {
        map[assetId].contexts.add(entry.context);
      }
    });
    return Object.values(map)
      .filter((item) => item.count > 1)
      .map((item) => ({ ...item, contexts: Array.from(item.contexts) }));
  }, [usage]);

  const fetchTags = async () => {
    try {
      const res = await socialApi.getMediaTags();
      setTags(res.data.results || res.data || []);
    } catch (error) {
      console.error("Tags load failed", error);
    }
  };
  const fetchMedia = async () => {
    try {
      setLoading(true);
      const params = { folder: selectedFolder || undefined, limit: ASSET_PER_PAGE, offset: 0 };
      const res = await socialApi.getMediaAssets(params);
      setMedia(res.data.results || res.data || []);
    } catch (error) {
      console.error("Error fetching media:", error);
      toast.error("Failed to load media library");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this file?")) {
      try {
        await socialApi.deleteMedia(id);
        setMedia(media.filter(m => m.id !== id));
        toast.success("File deleted");
      } catch (error) {
        toast.error("Failed to delete file");
      }
    }
  };

  const handleUploadComplete = async () => {
    if (!selectedFiles.length) return;
    setUploading(true);
    try {
      const folderValue = uploadFolder || undefined;
      const tagValue = uploadTags;
      for (const file of selectedFiles) {
        await socialApi.uploadMediaAsset(file.file, {
          folder: folderValue,
          tags: tagValue,
        });
      }
      toast.success("Media uploaded successfully");
      setIsUploadModalOpen(false);
      setSelectedFiles([]);
      fetchMedia();
      fetchUsage();
    } catch (error) {
      console.error("Upload failed", error);
      toast.error("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const fetchFolders = async () => {
    try {
      const res = await socialApi.getMediaFolders();
      setFolders(res.data.results || res.data || []);
    } catch (error) {
      console.error("Folder load failed", error);
    }
  };

  const fetchUsage = async () => {
    try {
      const res = await socialApi.getMediaUsage();
      setUsage(res.data || []);
    } catch (error) {
      console.error("Usage load failed", error);
    }
  };

  return (
    <PageContainer 
      title="Media Library" 
      subtitle="Manage your social media assets"
      actions={
        <Button onClick={() => setIsUploadModalOpen(true)} className="gap-2" data-tour="social-media">
          <Upload size={16} />
          Upload Media
        </Button>
      }
    >
      <div className="flex flex-col md:flex-row gap-4 mb-8">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input 
            type="text" 
            placeholder="Search assets..." 
            className="w-full pl-10 pr-4 py-2 bg-white border border-gray-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          <select
            value={selectedFolder}
            onChange={(e) => setSelectedFolder(e.target.value)}
            className="px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs"
          >
            <option value="">All folders</option>
            {folders.map((folder) => (
              <option key={folder.id} value={folder.id}>
                {folder.name}
              </option>
            ))}
          </select>
          <div className="flex gap-2 items-center">
            <input
              type="text"
              placeholder="New folder"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                if (!newFolderName.trim()) return;
                await socialApi.createMediaFolder({ name: newFolderName.trim() });
                setNewFolderName("");
                fetchFolders();
              }}
            >
              Create
            </Button>
          </div>
        </div>
        <div className="flex items-center gap-2">
           <div className="flex bg-white border border-gray-100 rounded-xl p-1">
              <button className="p-1.5 bg-gray-50 text-blue-600 rounded-lg">
                 <Grid size={16} />
              </button>
              <button className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg">
                 <List size={16} />
              </button>
           </div>
           <Button variant="secondary" className="gap-2">
              <Filter size={16} />
              Filters
           </Button>
        </div>
      </div>

      <SocialMediaGrid 
        media={media} 
        loading={loading} 
        onDelete={handleDelete} 
      />

      <div className="rounded-2xl border border-gray-100 bg-white p-5 mt-6 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Usage & Tags</p>
            <p className="text-sm text-gray-600">Track where assets are used and usage context.</p>
          </div>
          <div className="text-xs text-gray-500">
            {usageSummary.totalReferences} references · {usageSummary.uniqueAssets} assets
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mt-3 text-[10px] uppercase tracking-[0.3em] text-gray-400">
          <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-gray-700">
            References
            <div className="text-2xl font-black text-gray-900">{usageSummary.totalReferences}</div>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-gray-700">
            Assets
            <div className="text-2xl font-black text-gray-900">{usageSummary.uniqueAssets}</div>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-gray-700">
            Posts
            <div className="text-2xl font-black text-gray-900">{usageSummary.uniquePosts}</div>
          </div>
        </div>
        <div className="mt-4 space-y-3">
          {recentUsage.length === 0 && (
            <div className="text-sm text-gray-500">No references recorded yet.</div>
          )}
          {recentUsage.map((entry) => (
            <div key={entry.id} className="rounded-xl border border-gray-100 bg-white p-3 text-xs space-y-1">
              <div className="flex items-center justify-between text-[10px] text-gray-500">
                <span>{entry.asset_details?.title || entry.asset_details?.file?.split("/").pop() || "Asset"}</span>
                <span>{new Date(entry.created_at).toLocaleString()}</span>
              </div>
              <div className="text-gray-900 font-black">{entry.post_title || `Post ${entry.post || "N/A"}`}</div>
              <div className="text-gray-500">Context: {entry.context || "Post media"}</div>
              {entry.note && <div className="text-gray-500">Notes: {entry.note}</div>}
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
        <div className={`rounded-2xl border border-gray-100 p-4 ${slaStatus.tone}`}>
          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Media SLA</div>
          <div className={`text-2xl font-black mt-2 ${slaStatus.color}`}>{slaStatus.label}</div>
          <div className="text-[11px] text-gray-500 mt-1">Monitoring duplicate use & reference velocity</div>
          <div className="mt-4 h-2 w-full rounded-full bg-gray-100">
            <div
              className="h-2 rounded-full bg-blue-600 transition-all"
              style={{ width: `${usageVelocity}%` }}
            />
          </div>
          <div className="text-[10px] text-gray-500 mt-1">{usageSummary.totalReferences} references · {usageSummary.uniqueAssets} assets</div>
        </div>
        <div className="rounded-2xl border border-gray-100 bg-white p-4 space-y-2">
          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Top Contexts</div>
          {usageContextHighlights.length === 0 && (
            <div className="text-[11px] text-gray-500">No usage yet.</div>
          )}
          {usageContextHighlights.map(([context, count]) => (
            <div key={context} className="flex items-center justify-between text-[11px] text-gray-600">
              <span>{context}</span>
              <span className="font-black text-gray-900">{count}</span>
            </div>
          ))}
        </div>
        <div className="rounded-2xl border border-gray-100 bg-white p-4 space-y-2">
          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Recent References</div>
          <div className="text-2xl font-black text-gray-900">{recentUsage.length}</div>
          <div className="text-[11px] text-gray-500">Last 6 entries refreshed on load.</div>
          <div className="text-[10px] text-gray-500">Awaiting confirmation for {duplicateWatchlist.length} duplicates.</div>
        </div>
      </div>

      {duplicateWatchlist.length > 0 && (
        <div className="rounded-2xl border border-yellow-200 bg-yellow-50/80 p-5 mt-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black text-yellow-700 uppercase tracking-widest">Duplicate Watchlist</p>
              <p className="text-sm text-yellow-800">Assets referenced by more than one entry</p>
            </div>
            <div className="text-xs font-black text-yellow-600">{duplicateWatchlist.length} hot assets</div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {duplicateWatchlist.map((asset) => (
              <div key={asset.id} className="rounded-xl border border-yellow-100 bg-white p-3">
                <div className="text-[11px] font-black text-gray-900">
                  {asset.title || asset.file || asset.media_url?.split("/").pop() || "Asset"}
                </div>
                <div className="text-[9px] text-gray-500 mt-1">
                  Used {asset.count} times
                </div>
                <div className="mt-2 text-[9px] text-yellow-700">
                  {asset.contexts.slice(0, 3).join(", ") || "No context tags"}
                </div>
                <div className="mt-3 text-[9px] text-gray-400">
                  {asset.folder_name ? `Folder: ${asset.folder_name}` : "No folder"}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal 
        isOpen={isUploadModalOpen} 
        onClose={() => setIsUploadModalOpen(false)}
        title="Upload Assets"
      >
        <div className="space-y-6">
            <SocialMediaUploader
              onUpload={(files) => setSelectedFiles(files)}
              folderOptions={folders}
              selectedFolder={uploadFolder}
              onFolderChange={setUploadFolder}
              tagOptions={tags}
              selectedTags={uploadTags}
              onTagsChange={setUploadTags}
              existingMedia={media}
            />
           <div className="flex justify-end gap-3 mt-8">
              <Button variant="secondary" onClick={() => setIsUploadModalOpen(false)}>Cancel</Button>
              <Button onClick={handleUploadComplete} isLoading={uploading}>Start Upload</Button>
           </div>
        </div>
      </Modal>
    </PageContainer>
  );
}
