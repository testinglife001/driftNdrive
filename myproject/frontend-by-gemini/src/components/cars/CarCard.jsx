import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, Scale, Gauge, Fuel, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';
import { Card, CardContent } from '../ui/Card';
import Button from '../ui/Button';
import Badge from '../ui/Badge';

const CarCard = ({
  car,
  compareSelectable = false,
  isCompareSelected = false,
  isFavorite = false,
  isCompared = false,
  onToggleCompare,
  onSelectCompare,
  onToggleFavorite,
}) => {
  const handleAddToCompare = async (e) => {
    e.preventDefault();
    try {
      await api.post(ENDPOINTS.COMPARE, { car: car.id });
      toast.success('Added to compare tray!');
    } catch (error) {
      console.error(error);
      toast.error('Failed to add. Ensure you are logged in.');
    }
  };

  const handleAddToFavorites = async (e) => {
    e.preventDefault();
    try {
      await api.post(ENDPOINTS.FAVORITES, { car: car.id });
      toast.success('Added to favorites!');
    } catch (error) {
      console.error(error);
      toast.error('Failed to add. Ensure you are logged in.');
    }
  };

  return (
    <Card className="group h-full flex flex-col border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)]">
      <Link to={`/cars/${car.id}`} className="relative h-48 overflow-hidden block">
        <img
          src={car.main_image_url || car.main_image}
          alt={car.title}
          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
        />
        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          <Badge variant="blue" className="shadow-lg backdrop-blur-md bg-blue-600/90 text-white border-none px-2.5">
            {car.model_year}
          </Badge>
          {car.publish_status === 'posted' && (
            <Badge variant="green" className="shadow-lg backdrop-blur-md bg-emerald-500/90 text-white border-none px-2.5">
              Live
            </Badge>
          )}
        </div>
        <div className="absolute bottom-3 right-3 bg-slate-900/80 backdrop-blur-md text-white text-[11px] font-black px-3 py-1.5 rounded-xl shadow-xl">
          {Number(car.price).toLocaleString()} {car.currency}
        </div>
        {compareSelectable && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              if (onSelectCompare) onSelectCompare(car.id);
            }}
            className={`absolute top-3 right-3 text-[10px] font-black uppercase px-3 py-1.5 rounded-xl shadow-xl transition-all ${
              isCompareSelected 
                ? 'bg-blue-600 text-white scale-105' 
                : 'bg-white/90 backdrop-blur-sm text-slate-900 hover:bg-white'
            }`}
          >
            {isCompareSelected ? 'Selected' : 'Compare'}
          </button>
        )}
      </Link>

      <CardContent className="p-4 flex-1 flex flex-col">
        <h3 className="text-sm font-black text-slate-800 leading-tight mb-3 truncate group-hover:text-blue-600 transition-colors uppercase tracking-tight">
          {car.brand} {car.model_name}
        </h3>

        <div className="grid grid-cols-3 gap-2 mb-4">
          <div className="flex flex-col items-center justify-center p-2 rounded-xl bg-slate-50 border border-slate-100 group-hover:bg-white transition-colors">
            <Gauge size={14} className="text-slate-400 mb-1" />
            <span className="text-[9px] font-black text-slate-600 uppercase tracking-tighter">
              {car.mileage > 1000 ? `${(car.mileage/1000).toFixed(1)}k` : car.mileage} km
            </span>
          </div>
          <div className="flex flex-col items-center justify-center p-2 rounded-xl bg-slate-50 border border-slate-100 group-hover:bg-white transition-colors">
            <Fuel size={14} className="text-slate-400 mb-1" />
            <span className="text-[9px] font-black text-slate-600 uppercase tracking-tighter truncate w-full text-center">
              {car.fuel_type.split('/')[0]}
            </span>
          </div>
          <div className="flex flex-col items-center justify-center p-2 rounded-xl bg-slate-50 border border-slate-100 group-hover:bg-white transition-colors">
            <Zap size={14} className="text-slate-400 mb-1" />
            <span className="text-[9px] font-black text-slate-600 uppercase tracking-tighter">
              {car.transmission}
            </span>
          </div>
        </div>

        <div className="flex gap-2 mt-auto">
          <Button
            as={Link}
            to={`/cars/${car.id}`}
            className="flex-1 rounded-xl"
          >
            Details
          </Button>
          <Button
            variant={isFavorite ? 'primary' : 'secondary'}
            size="icon"
            className={`rounded-xl shrink-0 ${isFavorite ? 'bg-pink-500 hover:bg-pink-600 shadow-pink-500/20' : ''}`}
            onClick={
              onToggleFavorite
                ? (e) => {
                    e.preventDefault();
                    onToggleFavorite(car.id);
                  }
                : handleAddToFavorites
            }
          >
            <Heart size={16} className={isFavorite ? 'fill-white' : 'text-pink-500'} />
          </Button>
          <Button
            variant={isCompared ? 'primary' : 'secondary'}
            size="icon"
            className="rounded-xl shrink-0"
            onClick={
              onToggleCompare
                ? (e) => {
                    e.preventDefault();
                    onToggleCompare(car.id);
                  }
                : handleAddToCompare
            }
          >
            <Scale size={16} className={isCompared ? 'text-white' : 'text-blue-600'} />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default CarCard;

