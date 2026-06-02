import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';
import { Link } from 'react-router-dom';
import { 
  Heart, 
  ArrowLeftRight, 
  Car, 
  MessageSquare, 
  TrendingUp, 
  Zap,
  Activity,
  ArrowUpRight,
  Clock
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';

const DashboardHome = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    favorites: 0,
    compare: 0,
    listings: 0,
    leads: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [favs, comps, listings, leads] = await Promise.all([
          api.get(ENDPOINTS.FAVORITES).catch(() => ({ data: [] })),
          api.get(ENDPOINTS.COMPARE).catch(() => ({ data: [] })),
          api.get(ENDPOINTS.CARS, { params: { mine: 1 } }).catch(() => ({ data: [] })),
          user?.role === 'admin' ? api.get(ENDPOINTS.LEADS).catch(() => ({ data: [] })) : Promise.resolve({ data: { results: [], count: 0 } }),
        ]);
        
        const countFrom = (res) => {
          if (typeof res?.data?.count === 'number') return res.data.count;
          const data = res?.data?.results || res?.data;
          return Array.isArray(data) ? data.length : 0;
        };

        setStats({
          favorites: countFrom(favs),
          compare: countFrom(comps),
          listings: countFrom(listings),
          leads: countFrom(leads),
        });
      } catch (error) {
        console.error("Error fetching dashboard stats:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [user]);

  const StatCard = ({ title, value, icon: Icon, link, color, delay }) => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
    >
      <Link to={link}>
        <Card className="group border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)] transition-all duration-300">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">{title}</p>
                <h3 className="text-3xl font-black text-slate-900 tracking-tighter">{value}</h3>
              </div>
              <div className={`p-3 rounded-2xl ${color} text-white shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                <Icon size={24} />
              </div>
            </div>
            <div className="mt-4 flex items-center gap-1.5 text-[9px] font-black text-blue-600 uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity">
              View Details <ArrowUpRight size={10} />
            </div>
          </CardContent>
        </Card>
      </Link>
    </motion.div>
  );

  if (loading) {
    return (
      <div className="space-y-10">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {Array(4).fill(0).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tighter uppercase leading-[0.9]">
            Welcome back,<br />
            <span className="text-blue-600">{user?.first_name || 'User'}!</span>
          </h1>
          <p className="text-slate-500 font-medium mt-3 flex items-center gap-2">
            <Clock size={14} className="text-blue-500" />
            Here's what's happening with your account today.
          </p>
        </div>
        <div className="flex gap-3">
          <Button as={Link} to="/dashboard/cars/add" className="rounded-xl shadow-xl">
            <Zap size={14} className="mr-2" /> Quick Add Car
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Favorites" 
          value={stats.favorites} 
          link="/dashboard/favorites"
          color="bg-pink-500 shadow-pink-500/20"
          icon={Heart}
          delay={0.1}
        />
        <StatCard 
          title="To Compare" 
          value={stats.compare} 
          link="/dashboard/compare"
          color="bg-blue-500 shadow-blue-500/20"
          icon={ArrowLeftRight}
          delay={0.2}
        />
        {(user?.role === 'admin' || user?.role === 'author') && (
          <StatCard 
            title="My Listings" 
            value={stats.listings} 
            link="/dashboard/cars"
            color="bg-indigo-500 shadow-indigo-500/20"
            icon={Car}
            delay={0.3}
          />
        )}
        {user?.role === 'admin' && (
          <StatCard 
            title="Total Leads" 
            value={stats.leads} 
            link="/dashboard/leads"
            color="bg-emerald-500 shadow-emerald-500/20"
            icon={MessageSquare}
            delay={0.4}
          />
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card className="border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Your latest interactions</CardDescription>
            </div>
            <Activity className="text-slate-200" size={20} />
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex gap-4 group">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600 shrink-0 group-hover:scale-110 transition-transform">
                <ArrowLeftRight size={20} />
              </div>
              <div className="flex-1 border-b border-slate-50 pb-4 group-last:border-none">
                <p className="text-sm font-black text-slate-800 uppercase tracking-tight">Added to Compare</p>
                <p className="text-xs text-slate-500 font-medium mt-0.5">You added a 2021 Toyota Premio to your list.</p>
                <div className="flex items-center gap-2 mt-2">
                  <Badge variant="blue">Comparison</Badge>
                  <span className="text-[10px] text-slate-300 font-bold uppercase tracking-widest">2 hours ago</span>
                </div>
              </div>
            </div>
            <div className="flex gap-4 group">
              <div className="w-12 h-12 rounded-2xl bg-pink-50 flex items-center justify-center text-pink-600 shrink-0 group-hover:scale-110 transition-transform">
                <Heart size={20} />
              </div>
              <div className="flex-1 border-b border-slate-50 pb-4 group-last:border-none">
                <p className="text-sm font-black text-slate-800 uppercase tracking-tight">New Favorite</p>
                <p className="text-xs text-slate-500 font-medium mt-0.5">You saved a Honda Civic for later.</p>
                <div className="flex items-center gap-2 mt-2">
                  <Badge variant="indigo">Inventory</Badge>
                  <span className="text-[10px] text-slate-300 font-bold uppercase tracking-widest">Yesterday</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-none bg-slate-900 shadow-2xl overflow-hidden relative group">
          <div className="absolute top-0 right-0 w-64 h-64 bg-blue-600/10 rounded-full -mr-32 -mt-32 blur-3xl group-hover:bg-blue-600/20 transition-colors" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-purple-600/10 rounded-full -ml-32 -mb-32 blur-3xl group-hover:bg-purple-600/20 transition-colors" />
          
          <CardContent className="p-8 relative z-10 flex flex-col h-full">
            <Badge variant="indigo" className="w-fit mb-4 bg-white/10 text-white border-none">Pro Feature</Badge>
            <h2 className="text-3xl font-black text-white uppercase tracking-tighter leading-tight mb-4">
              Dhaka Wheels<br />
              <span className="text-blue-400">Premium Analytics</span>
            </h2>
            <p className="text-slate-400 text-sm mb-8 leading-relaxed font-medium">
              Upgrade your account to access AI-powered price analysis, advanced market trends, and priority group blasting support.
            </p>
            <div className="mt-auto">
              <Button className="bg-white text-slate-900 hover:bg-slate-100 border-none px-8 rounded-xl shadow-[0_10px_40px_rgba(255,255,255,0.1)]">
                Upgrade Now <TrendingUp size={14} className="ml-2" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default DashboardHome;



