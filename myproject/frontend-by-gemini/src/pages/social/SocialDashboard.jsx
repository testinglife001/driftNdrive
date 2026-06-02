import React, { useState, useEffect, useMemo } from 'react';
import { 
  BarChart3, 
  Users, 
  Share2, 
  MessageSquare, 
  Plus, 
  Calendar, 
  ExternalLink,
  Clock,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import socialApi from '../../api/socialApi';
import { Link } from 'react-router-dom';
import { useTour } from '../../components/tour/TourProvider';

export default function SocialDashboard() {
  const { start } = useTour();
  const [stats, setStats] = useState({
    totalPosts: 0,
    activeAccounts: 0,
    engagementRate: '0%',
    scheduledPosts: 0
  });
  const [workflowStats, setWorkflowStats] = useState({
    review: 0,
    approved: 0,
    draft: 0,
  });
  const [recentPosts, setRecentPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [posts, setPosts] = useState([]);
  const [workspaceRollups, setWorkspaceRollups] = useState([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const normalizeList = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.results)) return payload.results;
    return [];
  };

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [postsRes, accountsRes, reviewRes, approvedRes, draftRes, rollupRes] = await Promise.all([
        socialApi.getPosts({ limit: 50 }),
        socialApi.getAccounts(),
        socialApi.getPosts({ status: 'review', page: 1 }),
        socialApi.getPosts({ status: 'approved', page: 1 }),
        socialApi.getPosts({ status: 'draft', page: 1 }),
        socialApi.getWorkspaceRollups(),
      ]);

      const allPosts = normalizeList(postsRes.data);
      setPosts(allPosts);
      setRecentPosts(allPosts.slice(0, 5));
      setStats({
        totalPosts: postsRes.data?.count || allPosts.length,
        activeAccounts: normalizeList(accountsRes.data).length,
        engagementRate: '4.8%',
        scheduledPosts: allPosts.filter(p => p.status === 'scheduled').length
      });
      setWorkflowStats({
        review: reviewRes.data?.count || normalizeList(reviewRes.data).length,
        approved: approvedRes.data?.count || normalizeList(approvedRes.data).length,
        draft: draftRes.data?.count || normalizeList(draftRes.data).length,
      });
      setWorkspaceRollups(Array.isArray(rollupRes.data) ? rollupRes.data : []);
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  const historyByWorkspace = useMemo(() => {
    return workspaceRollups.map((item) => {
      const total = Object.values(item.counts || {}).reduce((sum, val) => sum + (val || 0), 0);
      return {
        id: item.workspace?.id,
        name: item.workspace?.name,
        total,
      };
    });
  }, [workspaceRollups]);

  const draftByWorkspace = useMemo(() => {
    return workspaceRollups.map((item) => ({
      id: item.workspace?.id,
      name: item.workspace?.name,
      posts: Array.isArray(item.draft_preview) ? item.draft_preview : [],
      draftCount: item.counts?.draft || 0,
    }));
  }, [workspaceRollups]);

  const StatCard = ({ title, value, icon: Icon, color }) => (
    <Card className="relative overflow-hidden group">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-1">{title}</p>
            <h3 className="text-2xl font-black text-gray-900 tracking-tighter">{value}</h3>
          </div>
          <div className={cn("p-3 rounded-xl transition-transform duration-300 group-hover:scale-110", color)}>
            <Icon size={20} className="text-white" />
          </div>
        </div>
        <div className="mt-4 flex items-center gap-1.5">
          <Badge variant="green" className="text-[8px]">+12.5%</Badge>
          <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">vs last month</span>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4" data-tour="social-dashboard-header">
        <div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tighter uppercase">Social Hub</h1>
          <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-1">Manage your social presence effortlessly</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={start}>Start Tour</Button>
          <Link to="/dashboard/social/publisher">
            <Button variant="secondary" className="gap-2">
              Publisher
            </Button>
          </Link>
          <Link to="/dashboard/social/calendar">
            <Button variant="secondary" className="gap-2">
              <Calendar size={14} />
              Calendar
            </Button>
          </Link>
          <Link to="/dashboard/social/posts/new">
            <Button className="gap-2" data-tour="social-new-post">
              <Plus size={14} />
              New Post
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Total Posts" value={stats.totalPosts} icon={Share2} color="bg-blue-600 shadow-lg shadow-blue-500/20" />
        <StatCard title="Active Accounts" value={stats.activeAccounts} icon={Users} color="bg-indigo-600 shadow-lg shadow-indigo-500/20" />
        <StatCard title="Engagement" value={stats.engagementRate} icon={BarChart3} color="bg-emerald-600 shadow-lg shadow-emerald-500/20" />
        <StatCard title="Scheduled" value={stats.scheduledPosts} icon={Clock} color="bg-amber-500 shadow-lg shadow-amber-500/20" />
      </div>

      <div className="rounded-[28px] border border-slate-200 bg-[linear-gradient(120deg,rgba(15,23,42,0.95),rgba(30,41,59,0.9)),radial-gradient(circle_at_top,rgba(56,189,248,0.18),transparent_40%)] p-6 shadow-lg shadow-slate-900/20 mb-6 text-white">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-300">Workspace Rollups</p>
            <h2 className="text-lg font-black text-white">History + Draft + Published snapshots</h2>
          </div>
          <Link to="/dashboard/social/post-history" className="text-[10px] font-black uppercase tracking-widest text-cyan-200">
            View History
          </Link>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
            <div className="text-[10px] font-black uppercase tracking-widest text-slate-300">History By Workspace</div>
            {loading && <div className="text-sm text-gray-500 mt-2">Loading workspace history...</div>}
            {!loading && historyByWorkspace.length === 0 && (
              <div className="text-sm text-gray-500 mt-2">No history yet.</div>
            )}
            {!loading && historyByWorkspace.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {historyByWorkspace.map((ws) => (
                  <Link
                    key={ws.id}
                    to={`/dashboard/social/post-history?workspace=${encodeURIComponent(String(ws.id))}`}
                    className="px-3 py-2 rounded-xl border border-white/10 text-[10px] font-black uppercase tracking-widest text-slate-100 hover:border-cyan-300/60 hover:bg-cyan-400/10 hover:text-cyan-100 transition"
                  >
                    {ws.name} · {ws.total}
                  </Link>
                ))}
              </div>
            )}
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
            <div className="text-[10px] font-black uppercase tracking-widest text-slate-300">Drafts By Workspace</div>
            {loading && <div className="text-sm text-gray-500 mt-2">Loading draft rollups...</div>}
            {!loading && draftByWorkspace.length === 0 && (
              <div className="text-sm text-gray-500 mt-2">No drafts yet.</div>
            )}
            {!loading && draftByWorkspace.length > 0 && (
              <div className="grid grid-cols-1 gap-3 mt-3">
                {draftByWorkspace.map((ws) => (
                  <div key={ws.id} className="rounded-xl border border-white/10 bg-white/10 p-3">
                    <div className="text-[10px] font-black uppercase tracking-widest text-slate-200">
                      {ws.name}
                    </div>
                    <div className="text-2xl font-black text-white">{ws.draftCount}</div>
                    <div className="mt-2 space-y-1">
                      {ws.posts.slice(0, 2).map((post) => (
                        <div key={post.id} className="flex items-center justify-between text-xs text-slate-200">
                          <span className="truncate">{post.title || "Untitled draft"}</span>
                          <Link
                            to={`/dashboard/social/posts/${post.id}`}
                            className="text-[10px] font-black uppercase text-cyan-200"
                          >
                            Open
                          </Link>
                        </div>
                      ))}
                      {ws.draftCount > 2 && (
                        <div className="text-[10px] text-slate-400">
                          +{ws.draftCount - 2} more drafts
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4 backdrop-blur">
            <div className="text-[10px] font-black uppercase tracking-widest text-emerald-200">Published Preview</div>
            {loading && <div className="text-sm text-gray-500 mt-2">Loading published preview...</div>}
            {!loading && workspaceRollups.length === 0 && (
              <div className="text-sm text-gray-500 mt-2">No published posts yet.</div>
            )}
            {!loading && workspaceRollups.length > 0 && (
              <div className="space-y-3 mt-3">
                {workspaceRollups.map((ws) => (
                  <div key={ws.workspace?.id} className="rounded-xl border border-emerald-300/30 bg-white/10 p-3">
                    <div className="text-[10px] font-black uppercase tracking-widest text-emerald-200">
                      {ws.workspace?.name}
                    </div>
                    <div className="mt-2 space-y-1">
                      {(ws.published_preview || []).slice(0, 2).map((post) => (
                        <div key={post.id} className="flex items-center justify-between text-xs text-emerald-100">
                          <span className="truncate">{post.title || "Published post"}</span>
                          <Link
                            to={`/dashboard/social/posts/${post.id}/preview`}
                            className="text-[10px] font-black uppercase text-emerald-200"
                          >
                            Preview
                          </Link>
                        </div>
                      ))}
                      {(!ws.published_preview || ws.published_preview.length === 0) && (
                        <div className="text-[10px] text-emerald-200/70">No published posts</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Recent Activity</CardTitle>
                <CardDescription>Latest updates from your social accounts</CardDescription>
              </div>
              <Link to="/dashboard/social/posts">
                <Button variant="ghost" size="sm" className="text-[9px]">View All</Button>
              </Link>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <div className="p-20 flex flex-col items-center justify-center gap-4">
                  <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Fetching Content...</p>
                </div>
              ) : recentPosts.length > 0 ? (
                <div className="divide-y divide-gray-50">
                  {recentPosts.map((post) => (
                    <div key={post.id} className="p-5 flex items-start justify-between hover:bg-gray-50/50 transition-colors group">
                      <div className="flex gap-4">
                        <div className="w-12 h-12 rounded-xl bg-gray-100 flex-shrink-0 overflow-hidden relative">
                           {post.media && post.media[0] ? (
                             <img src={post.media[0].file || post.media[0].media_url} alt="" className="w-full h-full object-cover" />
                           ) : (
                             <div className="w-full h-full flex items-center justify-center bg-blue-50 text-blue-600 font-black text-xl italic uppercase">
                               {post.title.charAt(0)}
                             </div>
                           )}
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-black text-gray-900 line-clamp-1">{post.title}</h4>
                            <Badge 
                              variant={
                                post.status === 'published' ? 'green' : 
                                post.status === 'failed' ? 'red' : 
                                post.status === 'scheduled' ? 'amber' : 'gray'
                              }
                            >
                              {post.status}
                            </Badge>
                          </div>
                          <p className="text-[11px] text-gray-500 line-clamp-1 font-medium">{post.caption}</p>
                          <div className="flex items-center gap-3 mt-2">
                            <div className="flex items-center gap-1 text-[10px] font-bold text-gray-400">
                               <Clock size={12} />
                               {new Date(post.created_at).toLocaleDateString()}
                            </div>
                            <div className="flex items-center gap-1 text-[10px] font-bold text-gray-400">
                               <Users size={12} />
                               {post.account_name || 'My Account'}
                            </div>
                          </div>
                        </div>
                      </div>
                      <Button variant="ghost" size="icon" className="opacity-0 group-hover:opacity-100 transition-opacity">
                         <ExternalLink size={14} />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-20 text-center">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">No social posts found</p>
                  <Link to="/dashboard/social/posts/new">
                    <Button variant="secondary" size="sm" className="mt-4">Create your first post</Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Quick Notes</CardTitle>
              <CardDescription>Open EditorJS notes</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 rounded-xl border border-gray-100 bg-gray-50/50 flex items-center justify-between">
                <div>
                  <h5 className="text-[11px] font-black text-gray-900 uppercase">Notes Workspace</h5>
                  <p className="text-[10px] text-gray-500 font-medium">Capture ideas, briefs, and drafts.</p>
                </div>
                <Link to="/dashboard/social/notes">
                  <Button size="sm" className="gap-2">
                    <MessageSquare size={14} />
                    Open
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Automation Rules</CardTitle>
              <CardDescription>Event-driven social triggers</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
            <div className="p-4 rounded-xl border border-gray-100 bg-gray-50/50 space-y-3">
              <div className="flex items-center justify-between">
                <h5 className="text-[11px] font-black text-gray-900 uppercase">New Vehicle Sync</h5>
                <div className="w-8 h-4 bg-emerald-500 rounded-full relative">
                   <div className="absolute right-0.5 top-0.5 w-3 h-3 bg-white rounded-full shadow-sm"></div>
                </div>
              </div>
              <p className="text-[10px] text-gray-500 font-medium">Auto-post to FB when price drops below 50 Lac.</p>
              <div className="flex items-center gap-2">
                <Badge variant="blue">Facebook</Badge>
                <Badge variant="gray">Price Drop</Badge>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-gray-100 bg-white space-y-3 opacity-60">
              <div className="flex items-center justify-between">
                <h5 className="text-[11px] font-black text-gray-900 uppercase">Weekly Digest</h5>
                <div className="w-8 h-4 bg-gray-200 rounded-full relative">
                   <div className="absolute left-0.5 top-0.5 w-3 h-3 bg-white rounded-full shadow-sm"></div>
                </div>
              </div>
              <p className="text-[10px] text-gray-500 font-medium">Monthly recap of most shared listings.</p>
              <div className="flex items-center gap-2">
                <Badge variant="blue">LinkedIn</Badge>
                <Badge variant="gray">Scheduled</Badge>
              </div>
            </div>

            <Button variant="ghost" className="w-full border border-dashed border-gray-200 text-[9px] h-10">
               + Create New Rule
            </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

// Helper to make clsx available inside the component if not already
function cn(...inputs) {
  return inputs.filter(Boolean).join(' ');
}
