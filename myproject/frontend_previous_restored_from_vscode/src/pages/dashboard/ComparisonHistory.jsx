import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';
import CarCard from '../../components/cars/CarCard';
import { 
  History as HistoryIcon, 
  Sparkles, 
  ChevronRight, 
  Clock,
  Calendar,
  Zap,
  ArrowRight
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Skeleton';
import { Link } from 'react-router-dom';

const ComparisonHistory = () => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const response = await api.get(ENDPOINTS.COMPARE_SESSIONS);
        const data = response.data.results || response.data;
        setHistory(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Error fetching history:', err);
        setError('Failed to load comparison history.');
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, []);

  if (loading) return (
    <div className="space-y-10">
      <Skeleton className="h-12 w-64" />
      {Array(3).fill(0).map((_, i) => (
        <Skeleton key={i} className="h-96 rounded-[2rem]" />
      ))}
    </div>
  );

  if (error) return (
    <div className="max-w-7xl mx-auto px-4 py-20 text-center">
      <div className="bg-red-50 text-red-600 p-6 rounded-2xl inline-block border border-red-100">
        <p className="font-bold text-lg mb-2">Error</p>
        <p>{error}</p>
        <Button variant="danger" className="mt-4" onClick={() => window.location.reload()}>
          Try Again
        </Button>
      </div>
    </div>
  );

  return (
    <div className="space-y-10 pb-20">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tighter uppercase leading-[0.9]">
            Comparison<br />
            <span className="text-blue-600">Archive</span>
          </h1>
          <p className="text-slate-500 font-medium mt-3 flex items-center gap-2">
            <HistoryIcon size={14} className="text-blue-500" />
            Reviewing your previous vehicle technical analyses.
          </p>
        </div>
        <Button as={Link} to="/dashboard/compare" className="rounded-xl shadow-xl shadow-blue-600/20">
          <Zap size={14} className="mr-2" /> New Comparison
        </Button>
      </header>

      {history.length === 0 ? (
        <div className="text-center py-32 bg-slate-50 rounded-[2rem] border-2 border-dashed border-slate-200">
          <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Clock className="text-slate-300" size={32} />
          </div>
          <p className="text-2xl font-black text-slate-800 uppercase tracking-tighter mb-2">Archive is Empty</p>
          <p className="text-slate-500 font-medium">Your comparison sessions will be automatically stored here.</p>
          <Button as={Link} to="/inventory" variant="secondary" className="mt-8 px-8 rounded-xl">
            Browse Inventory
          </Button>
        </div>
      ) : (
        <div className="space-y-12">
          {history.map((session, index) => (
            <motion.div
              key={session.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card className="border-none shadow-[0_20px_50px_rgba(0,0,0,0.04)] overflow-hidden rounded-[2rem]">
                <CardHeader className="bg-slate-50/50 border-b border-slate-100 p-8">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-600/20">
                        <ArrowRight size={24} />
                      </div>
                      <div>
                        <CardTitle className="text-xl">{session.title}</CardTitle>
                        <CardDescription className="flex items-center gap-2 mt-1">
                          <Calendar size={12} />
                          {new Date(session.created_at).toLocaleDateString(undefined, { 
                            year: 'numeric', 
                            month: 'long', 
                            day: 'numeric' 
                          })}
                        </CardDescription>
                      </div>
                    </div>
                    <Badge variant="indigo" className="px-4 py-1">Report #{session.id}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="p-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
                    <CarCard car={session.car_a} />
                    <CarCard car={session.car_b} />
                  </div>

                  {session.ai_summary && (
                    <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-[1.5rem] p-8 relative overflow-hidden group">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/10 rounded-full -mr-16 -mt-16 blur-2xl group-hover:bg-blue-600/20 transition-colors" />
                      <div className="flex items-center gap-3 mb-4">
                        <Sparkles className="text-blue-400" size={18} />
                        <span className="text-[10px] font-black text-blue-400 uppercase tracking-[0.2em]">AI Intelligence Report</span>
                      </div>
                      <p className="text-slate-300 text-sm md:text-base leading-relaxed font-medium italic">
                        "{session.ai_summary}"
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ComparisonHistory;
