import React, { useState, useEffect } from 'react';
import { 
  format, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  isSameMonth, 
  isSameDay, 
  addMonths, 
  subMonths,
  isToday
} from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, Clock } from 'lucide-react';
import { Card, CardContent } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import socialApi from '../../api/socialApi';
import { useNavigate } from 'react-router-dom';
import { cn } from '../../utils/cn';

export default function ContentCalendar() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchPosts();
  }, [currentMonth]);

  const fetchPosts = async () => {
    try {
      setLoading(true);
      const res = await socialApi.getPosts({ ordering: "-created_at" });
      const list = res.data?.results || res.data || [];
      setPosts(Array.isArray(list) ? list : []);
    } catch (error) {
      console.error("Error fetching calendar posts:", error);
    } finally {
      setLoading(false);
    }
  };

  const renderHeader = () => (
    <div className="flex items-center justify-between mb-8">
      <div>
        <h1 className="text-3xl font-black text-gray-900 tracking-tighter uppercase leading-none">
          {format(currentMonth, 'MMMM yyyy')}
        </h1>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-2">Content Pipeline</p>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex items-center bg-white border border-gray-100 rounded-xl p-1 shadow-sm">
          <Button variant="ghost" size="icon" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
            <ChevronLeft size={18} />
          </Button>
          <Button variant="ghost" className="text-[10px] px-4" onClick={() => setCurrentMonth(new Date())}>
            Today
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
            <ChevronRight size={18} />
          </Button>
        </div>
        <Button className="gap-2" onClick={() => navigate('/dashboard/social/posts/new')}>
          <Plus size={16} />
          New Post
        </Button>
      </div>
    </div>
  );

  const renderDays = () => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return (
      <div className="grid grid-cols-7 mb-2">
        {days.map(day => (
          <div key={day} className="text-center">
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{day}</span>
          </div>
        ))}
      </div>
    );
  };

  const renderCells = () => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);

    const calendarDays = eachDayOfInterval({
      start: startDate,
      end: endDate,
    });

    return (
      <div className="grid grid-cols-7 gap-px bg-gray-100 border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
        {calendarDays.map((day, idx) => {
          const dayPosts = posts.filter((post) => {
            const dateValue = post.scheduled_at || post.published_at || post.created_at;
            if (!dateValue) return false;
            return isSameDay(new Date(dateValue), day);
          });
          
          return (
            <div
              key={idx}
              className={cn(
                "min-h-[140px] bg-white p-3 transition-colors hover:bg-gray-50/50",
                !isSameMonth(day, monthStart) && "bg-gray-50/30 text-gray-300"
              )}
            >
              <div className="flex justify-between items-start mb-2">
                <span className={cn(
                  "text-[11px] font-black w-6 h-6 flex items-center justify-center rounded-lg",
                  isToday(day) ? "bg-blue-600 text-white shadow-md shadow-blue-500/20" : "text-gray-900"
                )}>
                  {format(day, 'd')}
                </span>
              </div>
              
              <div className="space-y-1.5">
                {dayPosts.map(post => (
                  <div 
                    key={post.id}
                    onClick={() => navigate(`/dashboard/social/posts/${post.id}`)}
                    className={cn(
                      "p-1.5 rounded-lg border text-[9px] font-bold cursor-pointer transition-all hover:scale-[1.02] active:scale-95 line-clamp-1 truncate uppercase tracking-tight",
                      post.status === 'published' ? "bg-emerald-50 border-emerald-100 text-emerald-700" :
                      post.status === 'failed' ? "bg-red-50 border-red-100 text-red-700" :
                      "bg-blue-50 border-blue-100 text-blue-700"
                    )}
                  >
                    <div className="flex items-center gap-1">
                       <Clock size={8} />
                       {format(new Date(post.scheduled_at || post.published_at || post.created_at), 'HH:mm')}
                    </div>
                    {post.title}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="animate-in fade-in duration-500">
      {renderHeader()}
      {renderDays()}
      {renderCells()}
      
      <div className="mt-8 flex items-center gap-6 p-6 bg-white border border-gray-100 rounded-2xl shadow-sm">
         <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-blue-500"></div>
            <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">Scheduled</span>
         </div>
         <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
            <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">Published</span>
         </div>
         <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500"></div>
            <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">Failed</span>
         </div>
      </div>
    </div>
  );
}
