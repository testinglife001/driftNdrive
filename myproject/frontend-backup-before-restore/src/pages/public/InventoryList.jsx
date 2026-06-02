import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { LayoutGrid, List, Filter, Search, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';
import CarCard from '../../components/cars/CarCard';
import { Skeleton } from '../../components/ui/Skeleton';
import Button from '../../components/ui/Button';

const InventoryList = () => {
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedCompareIds, setSelectedCompareIds] = useState([]);
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [compareIds, setCompareIds] = useState([]);
  const [viewMode, setViewMode] = useState('grid');
  const navigate = useNavigate();

  useEffect(() => {
    const fetchCars = async () => {
      try {
        const [carsRes, favRes, cmpRes] = await Promise.all([
          api.get(ENDPOINTS.CARS),
          api.get(ENDPOINTS.FAVORITES).catch(() => ({ data: [] })),
          api.get(ENDPOINTS.COMPARE).catch(() => ({ data: [] })),
        ]);
        const carData = carsRes.data.results || carsRes.data;
        setCars(Array.isArray(carData) ? carData : []);

        const favData = favRes.data?.results || favRes.data;
        const cmpData = cmpRes.data?.results || cmpRes.data;
        const favIds = Array.isArray(favData) ? favData.map((item) => item.car?.id || item.car) : [];
        const cmpIds = Array.isArray(cmpData) ? cmpData.map((item) => item.car?.id || item.car) : [];
        setFavoriteIds(favIds);
        setCompareIds(cmpIds);
      } catch (err) {
        console.error('Error fetching cars:', err);
        setError('Failed to load cars. Please try again later.');
      } finally {
        setLoading(false);
      }
    };

    fetchCars();
  }, []);

  const toggleCompareSelect = (carId) => {
    setSelectedCompareIds((prev) => {
      if (prev.includes(carId)) return prev.filter(id => id !== carId);
      if (prev.length >= 2) {
        toast.error('You can compare only 2 cars at a time.');
        return prev;
      }
      return [...prev, carId];
    });
  };

  const toggleFavorite = async (carId) => {
    try {
      if (favoriteIds.includes(carId)) {
        await api.delete(`${ENDPOINTS.FAVORITES}${carId}/`);
        setFavoriteIds((prev) => prev.filter((id) => id !== carId));
        toast.success('Removed from favorites');
      } else {
        await api.post(ENDPOINTS.FAVORITES, { car: carId });
        setFavoriteIds((prev) => [...prev, carId]);
        toast.success('Added to favorites');
      }
    } catch (err) {
      toast.error('Failed to update favorites. Please log in.');
    }
  };

  const toggleCompare = async (carId) => {
    try {
      if (compareIds.includes(carId)) {
        await api.delete(`${ENDPOINTS.COMPARE}${carId}/`);
        setCompareIds((prev) => prev.filter((id) => id !== carId));
        toast.success('Removed from compare list');
      } else {
        await api.post(ENDPOINTS.COMPARE, { car: carId });
        setCompareIds((prev) => [...prev, carId]);
        toast.success('Added to compare list');
      }
    } catch (err) {
      toast.error('Failed to update compare list. Please log in.');
    }
  };

  const compareSelected = async () => {
    if (selectedCompareIds.length !== 2) return;
    try {
      await Promise.all(
        selectedCompareIds.map((id) => api.post(ENDPOINTS.COMPARE, { car: id }))
      );
      await api.post(ENDPOINTS.COMPARE_SESSIONS, {
        car_a: selectedCompareIds[0],
        car_b: selectedCompareIds[1],
      });
      setCompareIds((prev) => Array.from(new Set([...prev, ...selectedCompareIds])));
      navigate('/dashboard/compare');
      toast.success('Comparison session created!');
    } catch (err) {
      toast.error('Failed to add to compare. Please log in.');
    }
  };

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
    <div className="max-w-7xl mx-auto px-4 py-12">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-12 gap-6">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tighter uppercase mb-2">
            Available Inventory
          </h1>
          <p className="text-slate-500 font-medium flex items-center gap-2">
            <Info size={14} className="text-blue-500" />
            Discover our premium vehicle collection — {cars.length} units found.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-white p-1.5 rounded-2xl border border-slate-100 shadow-sm">
          <button 
            onClick={() => setViewMode('grid')}
            className={`p-2 rounded-xl transition-all ${viewMode === 'grid' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-400 hover:bg-slate-50'}`}
          >
            <LayoutGrid size={18} />
          </button>
          <button 
            onClick={() => setViewMode('list')}
            className={`p-2 rounded-xl transition-all ${viewMode === 'list' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-400 hover:bg-slate-50'}`}
          >
            <List size={18} />
          </button>
        </div>
      </header>

      <AnimatePresence>
        {selectedCompareIds.length > 0 && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="mb-8 p-5 rounded-2xl border border-blue-100 bg-blue-50/50 backdrop-blur-sm flex flex-col md:flex-row items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-600/30 font-black italic">
                {selectedCompareIds.length}
              </div>
              <div>
                <p className="text-sm font-black text-blue-900 uppercase tracking-widest">Compare Selected</p>
                <p className="text-xs text-blue-700 font-medium">Choose exactly 2 vehicles to see side-by-side analysis.</p>
              </div>
            </div>
            <Button
              onClick={compareSelected}
              disabled={selectedCompareIds.length !== 2}
              className="px-8 rounded-xl shadow-xl"
            >
              Compare Now
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className={`grid gap-8 ${viewMode === 'grid' ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'grid-cols-1'}`}>
        {loading ? (
          Array(8).fill(0).map((_, i) => (
            <div key={i} className="space-y-4">
              <Skeleton className="h-48 rounded-2xl" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </div>
          ))
        ) : (
          cars.map((car, index) => (
            <motion.div
              key={car.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.05 }}
            >
              <CarCard
                car={car}
                compareSelectable
                isCompareSelected={selectedCompareIds.includes(car.id)}
                onSelectCompare={toggleCompareSelect}
                isFavorite={favoriteIds.includes(car.id)}
                isCompared={compareIds.includes(car.id)}
                onToggleFavorite={toggleFavorite}
                onToggleCompare={toggleCompare}
              />
            </motion.div>
          ))
        )}
      </div>
      
      {!loading && cars.length === 0 && (
        <div className="text-center py-32 bg-slate-50 rounded-[2rem] border-2 border-dashed border-slate-200">
          <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Search className="text-slate-300" size={32} />
          </div>
          <p className="text-2xl font-black text-slate-800 uppercase tracking-tighter mb-2">No vehicles found</p>
          <p className="text-slate-500 font-medium">We couldn't find any cars matching your criteria.</p>
          <Button variant="secondary" className="mt-8 px-8" onClick={() => window.location.reload()}>
            Refresh Inventory
          </Button>
        </div>
      )}
    </div>
  );
};

export default InventoryList;
