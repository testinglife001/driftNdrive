import React from 'react';
import { 
  MoreHorizontal, 
  Clock, 
  Send, 
  Edit2, 
  Trash2, 
  Eye,
  MessageCircle,
  Share2,
  Heart,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { Card, CardContent } from '../../ui/Card';
import Button from '../../ui/Button';
import Badge from '../../ui/Badge';
import { Menu, Transition } from '@headlessui/react';
import { Fragment } from 'react';
import { cn } from '../../../utils/cn';

const SocialPostCard = ({ post, onEdit, onDelete, onPublish, onRequestReview, onApprove, onPreview }) => {
  const getStatusBadge = (status) => {
    switch (status) {
      case 'published': return <Badge variant="green">Published</Badge>;
      case 'scheduled': return <Badge variant="amber">Scheduled</Badge>;
      case 'failed': return <Badge variant="red">Failed</Badge>;
      case 'processing': return <Badge variant="blue">Processing</Badge>;
      case 'review': return <Badge variant="amber">In Review</Badge>;
      case 'approved': return <Badge variant="success">Approved</Badge>;
      default: return <Badge variant="gray">Draft</Badge>;
    }
  };

  const mediaList = Array.isArray(post.media) ? post.media : [];

  return (
    <Card className="group">
      <CardContent className="p-0">
        <div className="p-5">
           <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                 <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 font-black text-xs">
                    {post.account_name?.charAt(0) || 'A'}
                 </div>
                 <div>
                    <h4 className="text-[11px] font-black text-gray-900 uppercase tracking-tight">{post.account_name || 'Social Account'}</h4>
                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">
                       {post.platform_name || 'Platform'}
                    </p>
                 </div>
              </div>
              <div className="flex items-center gap-2">
                 {getStatusBadge(post.status)}
                 <Menu as="div" className="relative inline-block text-left">
                    <Menu.Button className="p-1 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-all">
                       <MoreHorizontal size={16} />
                    </Menu.Button>
                    <Transition
                      as={Fragment}
                      enter="transition ease-out duration-100"
                      enterFrom="transform opacity-0 scale-95"
                      enterTo="transform opacity-100 scale-100"
                      leave="transition ease-in duration-75"
                      leaveFrom="transform opacity-100 scale-100"
                      leaveTo="transform opacity-0 scale-95"
                    >
                      <Menu.Items className="absolute right-0 mt-2 w-40 origin-top-right divide-y divide-gray-100 rounded-xl bg-white shadow-xl ring-1 ring-black/5 focus:outline-none z-10">
                        <div className="px-1 py-1">
                          <Menu.Item>
                            {({ active }) => (
                              <button
                                onClick={() => onEdit(post)}
                                className={cn(
                                  "group flex w-full items-center rounded-lg px-2 py-2 text-[10px] font-black uppercase tracking-widest",
                                  active ? "bg-blue-50 text-blue-600" : "text-gray-700"
                                )}
                              >
                                <Edit2 className="mr-2 h-3 w-3" />
                                Edit Post
                              </button>
                            )}
                          </Menu.Item>
                          {onPreview && (
                            <Menu.Item>
                              {({ active }) => (
                                <button
                                  onClick={() => onPreview(post)}
                                  className={cn(
                                    "group flex w-full items-center rounded-lg px-2 py-2 text-[10px] font-black uppercase tracking-widest",
                                    active ? "bg-gray-50 text-gray-700" : "text-gray-700"
                                  )}
                                >
                                  <Eye className="mr-2 h-3 w-3" />
                                  Preview
                                </button>
                              )}
                            </Menu.Item>
                          )}
                          {post.status === 'draft' && onRequestReview && (
                            <Menu.Item>
                              {({ active }) => (
                                <button
                                  onClick={() => onRequestReview(post.id)}
                                  className={cn(
                                    "group flex w-full items-center rounded-lg px-2 py-2 text-[10px] font-black uppercase tracking-widest",
                                    active ? "bg-yellow-50 text-yellow-600" : "text-gray-700"
                                  )}
                                >
                                  <AlertCircle className="mr-2 h-3 w-3" />
                                  Request Review
                                </button>
                              )}
                            </Menu.Item>
                          )}
                          {post.status === 'review' && onApprove && (
                            <Menu.Item>
                              {({ active }) => (
                                <button
                                  onClick={() => onApprove(post.id)}
                                  className={cn(
                                    "group flex w-full items-center rounded-lg px-2 py-2 text-[10px] font-black uppercase tracking-widest",
                                    active ? "bg-emerald-50 text-emerald-600" : "text-gray-700"
                                  )}
                                >
                                  <CheckCircle2 className="mr-2 h-3 w-3" />
                                  Approve
                                </button>
                              )}
                            </Menu.Item>
                          )}
                          {post.status !== 'published' && (
                             <Menu.Item>
                               {({ active }) => (
                                 <button
                                   onClick={() => onPublish(post.id)}
                                   className={cn(
                                     "group flex w-full items-center rounded-lg px-2 py-2 text-[10px] font-black uppercase tracking-widest",
                                     active ? "bg-emerald-50 text-emerald-600" : "text-gray-700"
                                   )}
                                 >
                                   <Send className="mr-2 h-3 w-3" />
                                   Publish Now
                                 </button>
                               )}
                             </Menu.Item>
                          )}
                        </div>
                        <div className="px-1 py-1">
                          <Menu.Item>
                            {({ active }) => (
                              <button
                                onClick={() => onDelete(post.id)}
                                className={cn(
                                  "group flex w-full items-center rounded-lg px-2 py-2 text-[10px] font-black uppercase tracking-widest",
                                  active ? "bg-red-50 text-red-600" : "text-gray-700"
                                )}
                              >
                                <Trash2 className="mr-2 h-3 w-3" />
                                Delete
                              </button>
                            )}
                          </Menu.Item>
                        </div>
                      </Menu.Items>
                    </Transition>
                 </Menu>
              </div>
           </div>

           <h3 className="text-sm font-black text-gray-900 uppercase tracking-tight mb-2 line-clamp-1">{post.title}</h3>
           <p className="text-[11px] font-medium text-gray-500 line-clamp-3 leading-relaxed mb-4">
              {post.caption}
           </p>

           <div className="grid grid-cols-2 gap-2 mb-4">
              {mediaList.slice(0, 2).map((m, idx) => (
                 <div key={idx} className="aspect-video rounded-xl bg-gray-100 overflow-hidden relative">
                    <img src={m.file || m.media_url} alt="" className="w-full h-full object-cover" />
                    {idx === 1 && mediaList.length > 2 && (
                       <div className="absolute inset-0 bg-black/40 flex items-center justify-center text-white font-black text-xs">
                          +{mediaList.length - 2}
                       </div>
                    )}
                 </div>
              ))}
           </div>

           <div className="flex items-center justify-between pt-4 border-t border-gray-50">
              <div className="flex items-center gap-3">
                 <div className="flex items-center gap-1 text-[10px] font-bold text-gray-400">
                    <Clock size={12} />
                    {post.scheduled_at ? new Date(post.scheduled_at).toLocaleDateString() : new Date(post.created_at).toLocaleDateString()}
                 </div>
              </div>
              <div className="flex items-center gap-4 text-gray-400">
                 <div className="flex items-center gap-1">
                    <Heart size={14} />
                    <span className="text-[10px] font-bold">0</span>
                 </div>
                 <div className="flex items-center gap-1">
                    <MessageCircle size={14} />
                    <span className="text-[10px] font-bold">0</span>
                 </div>
              </div>
           </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default SocialPostCard;
