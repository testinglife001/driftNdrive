import React from 'react';
import { Card, CardContent } from '../../ui/Card';
import { cn } from '../../../utils/cn';
import { Calendar, Share2, MoreVertical, Edit2, Trash2 } from 'lucide-react';
import Badge from '../../ui/Badge';
import Dropdown from '../../ui/Dropdown';

const CampaignCard = ({ campaign, onEdit, onDelete }) => {
  const dropdownItems = [
    { label: 'Edit Campaign', icon: <Edit2 size={12} />, onClick: () => onEdit(campaign) },
    { label: 'Delete', icon: <Trash2 size={12} className="text-red-500" />, onClick: () => onDelete(campaign.id) },
  ];

  return (
    <Card className="group">
      <CardContent className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="space-y-1">
            <h4 className="text-sm font-black text-gray-900 uppercase tracking-tight group-hover:text-blue-600 transition-colors">
              {campaign.name}
            </h4>
            <div className="flex items-center gap-2">
               <Badge variant={campaign.is_active ? 'green' : 'gray'}>
                 {campaign.is_active ? 'Active' : 'Paused'}
               </Badge>
            </div>
          </div>
          <Dropdown 
            trigger={<MoreVertical size={14} />} 
            items={dropdownItems} 
            triggerClassName="p-1 h-8 w-8 bg-gray-50 border-none shadow-none"
          />
        </div>

        <p className="text-[10px] text-gray-500 font-medium line-clamp-2 mb-6 min-h-[30px]">
          {campaign.description || 'No description provided for this campaign.'}
        </p>

        <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-50">
           <div>
              <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">Posts</p>
              <div className="flex items-center gap-1.5">
                 <Share2 size={12} className="text-blue-500" />
                 <span className="text-[11px] font-black text-gray-700">{campaign.post_count || 0}</span>
              </div>
           </div>
           <div>
              <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">Timeline</p>
              <div className="flex items-center gap-1.5">
                 <Calendar size={12} className="text-amber-500" />
                 <span className="text-[11px] font-black text-gray-700">
                   {campaign.start_date ? new Date(campaign.start_date).toLocaleDateString() : 'N/A'}
                 </span>
              </div>
           </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default CampaignCard;
