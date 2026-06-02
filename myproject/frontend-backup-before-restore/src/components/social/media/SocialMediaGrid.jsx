import React from 'react';
import { Video, File, Trash2, ExternalLink } from 'lucide-react';
import { cn } from '../../../utils/cn';
import Button from '../../ui/Button';

const SocialMediaGrid = ({ 
  media = [], 
  onDelete, 
  onSelect,
  loading = false,
  className 
}) => {
  if (loading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {Array(10).fill(0).map((_, i) => (
          <div key={i} className="aspect-square bg-gray-100 rounded-xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (media.length === 0) {
    return (
      <div className="py-20 flex flex-col items-center justify-center border-2 border-dashed border-gray-100 rounded-3xl bg-gray-50/50">
         <div className="p-4 bg-white rounded-2xl shadow-sm border border-gray-50 mb-4 text-gray-300">
            <File size={32} />
         </div>
         <p className="text-[11px] font-black text-gray-400 uppercase tracking-widest">No media files found</p>
      </div>
    );
  }

  return (
    <div className={cn("grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4", className)}>
      {media.map((item) => (
        <div 
          key={item.id} 
          className="group relative aspect-square rounded-2xl overflow-hidden bg-gray-100 border border-gray-100 shadow-sm transition-all hover:shadow-xl hover:-translate-y-1 cursor-pointer"
          onClick={() => onSelect && onSelect(item)}
        >
          {item.status !== 'ready' && (
            <div className="absolute top-3 left-3 px-2 py-0.5 rounded-full bg-white bg-opacity-90 text-[9px] font-black uppercase tracking-widest text-rose-600 shadow">
              {item.status}
            </div>
          )}
          {item.media_type === 'video' ? (
            <div className="w-full h-full flex items-center justify-center bg-gray-900">
               <Video className="text-white/50" size={32} />
               <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors" />
            </div>
          ) : (
            <img 
              src={item.file || item.media_url} 
              alt={item.title} 
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
            />
          )}

            <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
             <p className="text-[9px] font-bold text-white truncate uppercase tracking-widest">{item.title || 'Untitled'}</p>
             {item.folder_name && (
               <p className="text-[8px] text-white/70 mt-1">Folder: {item.folder_name}</p>
             )}
             {item.tag_names?.length > 0 && (
               <p className="text-[8px] text-white/70 mt-0.5">
                 Tags: {item.tag_names.join(", ")}
               </p>
             )}
           </div>

          <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity translate-y-1 group-hover:translate-y-0 duration-300">
             <button 
               onClick={(e) => { e.stopPropagation(); onDelete && onDelete(item.id); }}
               className="p-1.5 bg-red-500 text-white rounded-lg shadow-lg hover:bg-red-600 transition-colors"
             >
                <Trash2 size={12} />
             </button>
             <button 
               onClick={(e) => { e.stopPropagation(); window.open(item.file || item.media_url, '_blank'); }}
               className="p-1.5 bg-white text-gray-900 rounded-lg shadow-lg hover:bg-gray-100 transition-colors"
             >
                <ExternalLink size={12} />
             </button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default SocialMediaGrid;
