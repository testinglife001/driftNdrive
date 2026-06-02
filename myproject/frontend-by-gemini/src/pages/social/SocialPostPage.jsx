import React, { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Info } from 'lucide-react';
import Button from '../../components/ui/Button';
import SocialPostEditor from '../../components/social/posts/SocialPostEditor';
import socialApi from '../../api/socialApi';

export default function SocialPostPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(id !== 'new');

  useEffect(() => {
    if (id !== 'new') {
      fetchPost();
    }
  }, [id]);

  const fetchPost = async () => {
    try {
      setLoading(true);
      const res = await socialApi.getPost(id);
      setPost(res.data);
    } catch (error) {
      console.error("Error fetching post:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSuccess = () => {
    navigate('/dashboard/social');
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button 
            variant="secondary" 
            size="icon" 
            onClick={() => navigate(-1)}
            className="rounded-xl w-10 h-10"
          >
            <ChevronLeft size={18} />
          </Button>
          <div>
            <h1 className="text-3xl font-black text-gray-900 tracking-tighter uppercase">
              {id === 'new' ? 'Create Post' : 'Edit Post'}
            </h1>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-1">
              Craft your next viral social media message
            </p>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-xl border border-blue-100">
           <Info size={14} />
           <span className="text-[10px] font-black uppercase tracking-widest leading-none">Drafting Mode Active</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Link to="/dashboard/social/post-history">
          <Button variant="secondary" size="sm">
            History & Spintax
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="py-40 flex flex-col items-center justify-center gap-4">
           <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
           <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Loading Editor...</p>
        </div>
      ) : (
        <SocialPostEditor initialData={post} onSuccess={handleSuccess} />
      )}
    </div>
  );
}
