import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';
import { 
  ArrowLeftRight, 
  Trash2, 
  Sparkles, 
  CheckCircle2, 
  ChevronRight,
  PlusCircle,
  History as HistoryIcon,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Skeleton';
import { Link } from 'react-router-dom';

const CompareCars = () => {
  const [compareList, setCompareList] = useState([]);
  const [allCars, setAllCars] = useState([]);
  const [selectedA, setSelectedA] = useState('');
  const [selectedB, setSelectedB] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showOnlyDifferences, setShowOnlyDifferences] = useState(false);
  const [aiSummary, setAiSummary] = useState(null);

  useEffect(() => {
    const fetchCompareList = async () => {
      try {
        const [compareRes, carsRes] = await Promise.all([
          api.get(ENDPOINTS.COMPARE).catch(() => ({ data: [] })),
          api.get(ENDPOINTS.CARS).catch(() => ({ data: [] })),
        ]);
        const compareData = compareRes.data.results || compareRes.data;
        const carsData = carsRes.data.results || carsRes.data;
        const compareCars = Array.isArray(compareData) ? compareData.map(item => item.car) : [];
        setCompareList(compareCars);
        setAllCars(Array.isArray(carsData) ? carsData : []);

        if (compareCars.length >= 2) {
          setSelectedA(String(compareCars[0].id));
          setSelectedB(String(compareCars[1].id));
        } else if (compareCars.length === 1) {
          setSelectedA(String(compareCars[0].id));
        }
      } catch (err) {
        console.error('Error fetching compare list:', err);
        setError('Failed to load comparison data.');
      } finally {
        setLoading(false);
      }
    };

    fetchCompareList();
  }, []);

  const removeCar = async (carId) => {
    try {
      await api.delete(`${ENDPOINTS.COMPARE}${carId}/`);
      setCompareList(compareList.filter(car => car.id !== carId));
      if (String(carId) === selectedA) setSelectedA('');
      if (String(carId) === selectedB) setSelectedB('');
      toast.success('Removed from compare tray');
    } catch (err) {
      toast.error('Failed to remove car');
    }
  };

  const ensureCompare = async (carId) => {
    if (!carId) return;
    const exists = compareList.some(c => String(c.id) === String(carId));
    if (exists) return;
    try {
      await api.post(ENDPOINTS.COMPARE, { car: carId });
      const car = allCars.find(c => String(c.id) === String(carId));
      if (car) setCompareList(prev => [...prev, car]);
    } catch (err) {
      toast.error('Failed to add car to compare list');
    }
  };

  const handleSelectA = async (e) => {
    const value = e.target.value;
    if (value && value === selectedB) {
      toast.error('Please choose a different car for comparison.');
      return;
    }
    setSelectedA(value);
    setAiSummary(null);
    await ensureCompare(value);
  };

  const handleSelectB = async (e) => {
    const value = e.target.value;
    if (value && value === selectedA) {
      toast.error('Please choose a different car for comparison.');
      return;
    }
    setSelectedB(value);
    setAiSummary(null);
    await ensureCompare(value);
  };

  const carOptions = [...compareList, ...allCars].reduce((acc, car) => {
    if (!acc.find(c => c.id === car.id)) acc.push(car);
    return acc;
  }, []);

  const carA = carOptions.find(c => String(c.id) === String(selectedA));
  const carB = carOptions.find(c => String(c.id) === String(selectedB));

  const saveComparison = async () => {
    if (!carA || !carB) return;
    const tid = toast.loading('Generating AI summary & saving...');
    try {
      setSaving(true);
      const res = await api.post(ENDPOINTS.COMPARE_SESSIONS, { car_a: carA.id, car_b: carB.id });
      setAiSummary(res.data.ai_summary);
      toast.success('Comparison analyzed and saved!', { id: tid });
    } catch (err) {
      toast.error('Failed to save comparison.', { id: tid });
    } finally {
      setSaving(false);
    }
  };

  const specs = [
    { label: 'Price', key: 'price', format: (v) => `${Number(v).toLocaleString()} BDT` },
    { label: 'Brand', key: 'brand' },
    { label: 'Model', key: 'model_name' },
    { label: 'Year', key: 'model_year' },
    { label: 'Engine', key: 'engine_capacity', format: (v) => `${v} CC` },
    { label: 'Mileage', key: 'mileage', format: (v) => `${Number(v).toLocaleString()} KM` },
    { label: 'Fuel', key: 'fuel_type' },
    { label: 'Trans', key: 'transmission' },
    { label: 'Seats', key: 'seating_capacity' },
    { label: 'Color', key: 'color' },
    { label: 'Grade', key: 'grade' },
  ];

  if (loading) return (
    <div className="space-y-8">
      <Skeleton className="h-12 w-64" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
      <Skeleton className="h-96 rounded-[2rem]" />
    </div>
  );

  if (compareList.length === 0 && allCars.length === 0) {
    return (
      <div className="max-w-4xl mx-auto text-center py-32 bg-slate-50 rounded-[2rem] border-2 border-dashed border-slate-200 p-10">
        <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-8">
          <ArrowLeftRight className="text-slate-300" size={40} />
        </div>
        <h2 className="text-3xl font-black text-slate-900 tracking-tighter uppercase mb-4">Tray is Empty</h2>
        <p className="text-slate-500 font-medium mb-10 max-w-md mx-auto">Add some vehicles from our premium inventory to start a side-by-side technical analysis.</p>
        <Button as={Link} to="/inventory" className="px-10 rounded-xl shadow-xl shadow-blue-600/20">
          Browse Inventory
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-10 pb-20">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tighter uppercase leading-[0.9]">
            Vehicle<br />
            <span className="text-blue-600">Comparison</span>
          </h1>
          <p className="text-slate-500 font-medium mt-3 flex items-center gap-2">
            <ArrowLeftRight size={14} className="text-blue-500" />
            Analyzing {compareList.length} vehicles in your active tray.
          </p>
        </div>
        <div className="flex gap-3">
          <Button as={Link} to="/dashboard/compare-history" variant="secondary" className="rounded-xl">
            <HistoryIcon size={14} className="mr-2" /> View History
          </Button>
          <label className="flex items-center cursor-pointer bg-white px-4 py-2 rounded-xl border border-slate-100 shadow-sm hover:bg-slate-50 transition-colors">
            <input 
              type="checkbox" 
              className="sr-only peer"
              checked={showOnlyDifferences}
              onChange={() => setShowOnlyDifferences(!showOnlyDifferences)}
            />
            <div className="relative w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
            <span className="ml-3 text-[10px] font-black uppercase tracking-widest text-slate-600">Differences Only</span>
          </label>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] bg-slate-50/50">
          <CardContent className="p-6">
            <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Vehicle A</label>
            <select
              value={selectedA}
              onChange={handleSelectA}
              className="mt-2 w-full px-4 py-3 rounded-2xl border border-slate-100 bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none font-black uppercase tracking-widest text-xs"
            >
              <option value="">Select a car</option>
              {carOptions.map(car => (
                <option key={car.id} value={car.id}>
                  {car.model_year} {car.brand} {car.model_name}
                </option>
              ))}
            </select>
          </CardContent>
        </Card>
        <Card className="border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] bg-slate-50/50">
          <CardContent className="p-6">
            <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Vehicle B</label>
            <select
              value={selectedB}
              onChange={handleSelectB}
              className="mt-2 w-full px-4 py-3 rounded-2xl border border-slate-100 bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none font-black uppercase tracking-widest text-xs"
            >
              <option value="">Select a car</option>
              {carOptions.map(car => (
                <option key={car.id} value={car.id}>
                  {car.model_year} {car.brand} {car.model_name}
                </option>
              ))}
            </select>
          </CardContent>
        </Card>
      </div>

      <AnimatePresence>
        {carA && carB && !aiSummary && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="flex justify-center"
          >
            <Button
              onClick={saveComparison}
              disabled={saving}
              className="px-12 py-4 rounded-2xl shadow-2xl shadow-blue-600/30 group bg-slate-900 hover:bg-black text-white border-none"
            >
              <Sparkles size={18} className="mr-3 text-blue-400 group-hover:animate-pulse" /> 
              {saving ? 'Analyzing...' : 'Generate AI Comparison Summary'}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {aiSummary && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-4xl mx-auto"
          >
            <Card className="border-none bg-gradient-to-br from-blue-600 to-indigo-700 shadow-2xl shadow-blue-600/20 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32 blur-3xl" />
              <CardHeader className="bg-transparent border-none pb-0">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white/20 rounded-xl backdrop-blur-md">
                    <Sparkles className="text-white" size={20} />
                  </div>
                  <div>
                    <CardTitle className="text-white">AI Technical Analysis</CardTitle>
                    <CardDescription className="text-blue-100 font-medium">Smart summary by Car Earth Insights</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-8 pt-6">
                <p className="text-white text-sm md:text-base leading-relaxed font-medium italic">
                  "{aiSummary}"
                </p>
                <div className="mt-6 pt-6 border-t border-white/10 flex justify-between items-center">
                  <Badge className="bg-white/20 text-white border-none">Verified Report</Badge>
                  <span className="text-[10px] font-black text-white/60 uppercase tracking-widest">Powered by GPT-4o</span>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {!carA || !carB ? (
        <div className="py-20 text-center bg-slate-50 rounded-[2rem] border-2 border-dashed border-slate-200">
          <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Info className="text-slate-300" size={32} />
          </div>
          <p className="text-xl font-black text-slate-800 uppercase tracking-tighter">Select two vehicles</p>
          <p className="text-slate-500 font-medium mt-2">Choose cars above to see side-by-side technical specifications.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[2rem] border border-slate-100 shadow-[0_20px_50px_rgba(0,0,0,0.04)] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/50">
                  <th className="p-8 text-[10px] font-black text-slate-400 uppercase tracking-[0.25em] w-64 border-b border-slate-100">Technical Specs</th>
                  {[carA, carB].map((car, idx) => (
                    <th key={car.id} className={`p-8 relative group min-w-[300px] border-b border-slate-100 ${idx === 0 ? 'border-r border-slate-100' : ''}`}>
                      <button 
                        onClick={() => removeCar(car.id)}
                        className="absolute top-6 right-6 p-2 bg-white rounded-xl shadow-sm text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all hover:shadow-md"
                        title="Remove"
                      >
                        <Trash2 size={16} />
                      </button>
                      <div className="flex flex-col items-center text-center">
                        <div className="w-full aspect-video mb-6 overflow-hidden rounded-2xl shadow-2xl shadow-slate-200 border border-slate-100">
                          <img src={car.main_image_url || car.main_image} alt={car.brand} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                        </div>
                        <Badge variant="blue" className="mb-3">{car.model_year}</Badge>
                        <h3 className="text-xl font-black text-slate-900 uppercase tracking-tighter">{car.brand} {car.model_name}</h3>
                        <p className="text-blue-600 font-black mt-2 text-2xl tracking-tighter">
                          ৳{Number(car.price).toLocaleString()}
                        </p>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {specs.map((spec, index) => {
                  const values = [carA, carB].map(car => car[spec.key]);
                  const allSame = values.every(v => v === values[0]);
                  
                  if (showOnlyDifferences && allSame) return null;

                  return (
                    <motion.tr 
                      key={spec.key}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="group hover:bg-slate-50 transition-colors"
                    >
                      <td className="p-8 text-[10px] font-black text-slate-500 uppercase tracking-widest bg-slate-50/30 group-hover:text-blue-600 transition-colors">{spec.label}</td>
                      {[carA, carB].map((car, idx) => (
                        <td key={car.id} className={`p-8 text-sm font-bold text-slate-900 ${idx === 0 ? 'border-r border-slate-100' : ''}`}>
                          {spec.format ? spec.format(car[spec.key]) : (car[spec.key] || '—')}
                          {idx === 0 && !allSame && (
                            <span className="ml-2 inline-block w-1.5 h-1.5 rounded-full bg-blue-400" title="Difference detected" />
                          )}
                        </td>
                      ))}
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default CompareCars;
