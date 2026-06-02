import React, { useMemo, useState, useRef } from 'react';
import { Upload, X, Image as ImageIcon, Video, File, Plus } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { toast } from 'react-hot-toast';

const SocialMediaUploader = ({ 
  onUpload, 
  maxFiles = 4, 
  acceptedTypes = "image/*,video/*",
  className,
  folderOptions = [],
  selectedFolder = "",
  onFolderChange,
  tagOptions = [],
  selectedTags = [],
  onTagsChange,
  existingMedia = []
}) => {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const selectedFiles = Array.from(e.target.files);
    if (files.length + selectedFiles.length > maxFiles) {
      toast.error(`You can only upload up to ${maxFiles} files`);
      return;
    }

    const newFiles = selectedFiles.map(file => ({
      file,
      id: Math.random().toString(36).substr(2, 9),
      preview: URL.createObjectURL(file),
      type: file.type.startsWith('image/') ? 'image' : 'video'
    }));

    const allFiles = [...files, ...newFiles];
    setFiles(allFiles);
    if (onUpload) onUpload(allFiles);
  };

  const removeFile = (id) => {
    setFiles((prev) => {
      const filtered = prev.filter((f) => f.id !== id);
      if (onUpload) onUpload(filtered);
      return filtered;
    });
  };

  const handleFolderSelect = (value) => {
    if (onFolderChange) onFolderChange(value);
  };

  const toggleTag = (tagId) => {
    if (!onTagsChange) return;
    if (selectedTags.includes(tagId)) {
      onTagsChange(selectedTags.filter((id) => id !== tagId));
    } else {
      onTagsChange([...selectedTags, tagId]);
    }
  };

  const existingNames = useMemo(() => {
    const next = new Set();
    (existingMedia || []).forEach((asset) => {
      const name = (
        asset.file?.split("/").pop() ||
        asset.media_url?.split("/").pop() ||
        asset.title
      )?.toLowerCase();
      if (name) next.add(name);
    });
    return next;
  }, [existingMedia]);

  const duplicateNames = useMemo(() => {
    const seen = new Set();
    const duplicates = [];
    files.forEach((file) => {
      const name = file.file.name.toLowerCase();
      if (existingNames.has(name) && !seen.has(name)) {
        seen.add(name);
        duplicates.push(file.file.name);
      }
    });
    return duplicates;
  }, [files, existingNames]);

  return (
    <div className={cn("space-y-4", className)}>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {files.map((file) => (
          <div key={file.id} className="relative aspect-square rounded-xl overflow-hidden border border-gray-100 group shadow-sm">
            {file.type === 'image' ? (
              <img src={file.preview} alt="preview" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
            ) : (
              <div className="w-full h-full bg-gray-900 flex items-center justify-center">
                <Video className="text-white opacity-50" size={24} />
              </div>
            )}
            <button
              onClick={() => removeFile(file.id)}
              className="absolute top-2 right-2 p-1.5 bg-black/50 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500"
            >
              <X size={12} />
            </button>
          </div>
        ))}

        {files.length < maxFiles && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="aspect-square rounded-xl border-2 border-dashed border-gray-100 flex flex-col items-center justify-center gap-2 hover:bg-gray-50 hover:border-blue-200 transition-all group"
          >
            <div className="p-3 bg-gray-50 rounded-full group-hover:bg-blue-50 transition-colors">
               <Plus size={20} className="text-gray-400 group-hover:text-blue-500" />
            </div>
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
              Add {files.length > 0 ? 'More' : 'Media'}
            </span>
          </button>
        )}
      </div>

      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        multiple
        accept={acceptedTypes}
        className="hidden"
      />
      
      {files.length > 0 && (
        <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest text-center">
          {files.length} of {maxFiles} slots used
        </p>
      )}

      {duplicateNames.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-amber-800">
          Duplicate filenames detected: {duplicateNames.join(", ")} (they may override existing files)
        </div>
      )}

      {(folderOptions.length > 0 || tagOptions.length > 0) && (
        <div className="space-y-3">
          {folderOptions.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Upload folder</div>
              <select
                value={selectedFolder}
                onChange={(e) => handleFolderSelect(e.target.value)}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
              >
                <option value="">Unassigned</option>
                {folderOptions.map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          {tagOptions.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Tags</div>
              <div className="flex flex-wrap gap-2">
                {tagOptions.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleTag(tag.id)}
                    className={`rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-widest transition-all ${
                      selectedTags.includes(tag.id)
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-gray-200 bg-white text-gray-500 hover:border-blue-200"
                    }`}
                  >
                    {tag.name || tag.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SocialMediaUploader;
