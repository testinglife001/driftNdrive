import React, { useMemo, useState, useEffect } from 'react';
import api from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const MyListings = () => {
  const { user } = useAuth();
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchMyListings = async () => {
      try {
        const response = await api.get(ENDPOINTS.CARS, { params: { mine: 1 } });
        const data = response.data.results || response.data;
        setListings(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Error fetching listings:', err);
        setError('Failed to load your listings.');
      } finally {
        setLoading(false);
      }
    };

    fetchMyListings();
  }, []);

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this listing?')) {
      try {
        await api.delete(`${ENDPOINTS.CARS}${id}/`);
        setListings(listings.filter(car => car.id !== id));
      } catch (err) {
        alert('Failed to delete listing.');
      }
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'posted': return 'bg-green-100 text-green-700';
      case 'draft': return 'bg-gray-100 text-gray-700';
      case 'failed': return 'bg-red-100 text-red-700';
      case 'processing': return 'bg-blue-100 text-blue-700';
      case 'generated': return 'bg-indigo-100 text-indigo-700';
      case 'synced': return 'bg-emerald-100 text-emerald-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  const stats = useMemo(() => {
    const total = listings.length;
    const posted = listings.filter((car) => car.publish_status === 'posted').length;
    const draft = listings.filter((car) => car.publish_status === 'draft').length;
    const needsSync = listings.filter((car) => car.needs_sync).length;
    return { total, posted, draft, needsSync };
  }, [listings]);

  if (loading) return <div className="text-center py-20">Loading Your Listings...</div>;
  if (error) return <div className="text-center py-20 text-red-600">{error}</div>;

  const formatNumber = (value) => {
    if (value === null || value === undefined || value === '') return '--';
    const num = Number(value);
    if (Number.isNaN(num)) return value;
    return num.toLocaleString();
  };

  const formatDate = (value) => {
    if (!value) return '--';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString();
  };

  const getImageSrc = (car) => {
    if (car?.main_image_url) return car.main_image_url;
    if (typeof car?.main_image === 'string') return car.main_image;
    if (car?.main_image?.url) return car.main_image.url;
    if (car?.image_url) return car.image_url;
    return '';
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <div className="rounded-3xl border border-blue-100 bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.08),transparent_45%),radial-gradient(circle_at_bottom,rgba(14,165,233,0.08),transparent_40%)] p-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.35em] text-blue-500">Inventory</p>
            <h1 className="text-3xl font-black text-gray-900">My Vehicle Listings</h1>
            <p className="text-sm text-gray-600 mt-2">Manage and track your inventory performance.</p>
          </div>
          <Link 
            to="/dashboard/cars/add" 
            className="inline-flex items-center justify-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-xl font-black uppercase tracking-widest text-xs hover:bg-blue-700 transition shadow-lg shadow-blue-600/20"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"></path></svg>
            Add New Car
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="rounded-2xl bg-white/80 border border-white/60 p-4">
            <p className="uppercase tracking-widest text-[10px] text-gray-400 font-black">Total</p>
            <p className="text-lg font-black text-gray-900">{stats.total}</p>
          </div>
          <div className="rounded-2xl bg-white/80 border border-white/60 p-4">
            <p className="uppercase tracking-widest text-[10px] text-gray-400 font-black">Posted</p>
            <p className="text-lg font-black text-gray-900">{stats.posted}</p>
          </div>
          <div className="rounded-2xl bg-white/80 border border-white/60 p-4">
            <p className="uppercase tracking-widest text-[10px] text-gray-400 font-black">Draft</p>
            <p className="text-lg font-black text-gray-900">{stats.draft}</p>
          </div>
          <div className="rounded-2xl bg-white/80 border border-white/60 p-4">
            <p className="uppercase tracking-widest text-[10px] text-gray-400 font-black">Needs Sync</p>
            <p className="text-lg font-black text-gray-900">{stats.needsSync}</p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {listings.map((car) => {
          const imageSrc = getImageSrc(car);
          return (
            <div key={car.id} className="bg-white border border-gray-100 rounded-2xl p-4 md:p-5 shadow-sm">
              <div className="flex flex-col gap-4 md:flex-row">
                <div className="w-full md:w-48 h-36 rounded-xl overflow-hidden bg-gray-50 border border-gray-100">
                  {imageSrc ? (
                    <img src={imageSrc} className="w-full h-full object-cover" alt="" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">No Image</div>
                  )}
                </div>

                <div className="flex-1 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-gray-400 uppercase tracking-widest font-black">Listing</p>
                      <h2 className="text-lg font-black text-gray-900">
                        {car.title || `${car.brand || ''} ${car.model_name || ''}`.trim() || 'Untitled Listing'}
                      </h2>
                      <p className="text-xs text-gray-500 mt-1">
                        {car.brand} {car.model_name} • {car.model_year || '--'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${getStatusColor(car.publish_status)}`}>
                        {car.publish_status || 'draft'}
                      </span>
                      {car.is_sold && (
                        <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-amber-100 text-amber-800">
                          Sold
                        </span>
                      )}
                      {car.needs_sync && (
                        <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-purple-100 text-purple-700">
                          Needs Sync
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs text-gray-600">
                    <div className="rounded-lg bg-gray-50 p-2">
                      <p className="text-[10px] uppercase text-gray-400 font-black">Mileage</p>
                      <p className="font-semibold text-gray-800">{formatNumber(car.mileage)} KM</p>
                    </div>
                    <div className="rounded-lg bg-gray-50 p-2">
                      <p className="text-[10px] uppercase text-gray-400 font-black">Fuel</p>
                      <p className="font-semibold text-gray-800">{car.fuel_type || '--'}</p>
                    </div>
                    <div className="rounded-lg bg-gray-50 p-2">
                      <p className="text-[10px] uppercase text-gray-400 font-black">Transmission</p>
                      <p className="font-semibold text-gray-800">{car.transmission || '--'}</p>
                    </div>
                    <div className="rounded-lg bg-gray-50 p-2">
                      <p className="text-[10px] uppercase text-gray-400 font-black">Location</p>
                      <p className="font-semibold text-gray-800">{car.location || '--'}</p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="text-[10px] uppercase tracking-widest text-gray-400 font-black">Price</p>
                      <p className="text-lg font-black text-gray-900">
                        {formatNumber(car.price)} {car.currency || ''}
                      </p>
                      <p className="text-xs text-gray-400 mt-1">Created {formatDate(car.created_at)}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        to={`/dashboard/cars/${car.id}/edit`}
                        className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-black uppercase tracking-widest"
                      >
                        Edit
                      </Link>
                      <Link
                        to={`/dashboard/cars/${car.id}/modification-studio`}
                        className="px-4 py-2 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-black uppercase tracking-widest"
                      >
                        Studio
                      </Link>
                      <button
                        onClick={() => handleDelete(car.id)}
                        className="px-4 py-2 rounded-xl bg-red-100 text-red-700 text-xs font-black uppercase tracking-widest"
                      >
                        Delete
                      </button>
                      <button
                        className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 text-xs font-black uppercase tracking-widest"
                      >
                        Sync
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {listings.length === 0 && (
          <div className="p-16 text-center text-gray-500 bg-white border border-gray-100 rounded-2xl">
            You haven't added any vehicles yet.
          </div>
        )}
      </div>
    </div>
  );
};

export default MyListings;


