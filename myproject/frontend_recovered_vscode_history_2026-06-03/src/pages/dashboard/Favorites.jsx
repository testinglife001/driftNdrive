import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';
import CarCard from '../../components/cars/CarCard';

const Favorites = () => {
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchFavorites = async () => {
      try {
        const response = await api.get(ENDPOINTS.FAVORITES);
        const data = response.data.results || response.data;
        // The backend returns a list of Favorite objects, each with a 'car' field
        setFavorites(Array.isArray(data) ? data.map(item => item.car) : []);
      } catch (err) {
        console.error('Error fetching favorites:', err);
        setError('Failed to load your favorite cars.');
      } finally {
        setLoading(false);
      }
    };

    fetchFavorites();
  }, []);

  if (loading) return <div className="text-center py-20">Loading Favorites...</div>;
  if (error) return <div className="text-center py-20 text-red-600">{error}</div>;

  return (
    <div className="max-w-7xl mx-auto">
      <header className="mb-10">
        <h1 className="text-3xl font-bold text-gray-900">Your Favorites</h1>
        <p className="text-gray-600 mt-1">Quick access to the vehicles you've saved.</p>
      </header>

      {favorites.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-gray-100 shadow-sm">
          <div className="w-20 h-20 bg-pink-50 rounded-full flex items-center justify-center text-pink-500 mx-auto mb-6">
            <svg className="w-10 h-10" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M3.172 5.172a4 4 0 015.657 0L10 6.343l1.172-1.171a4 4 0 115.657 5.657L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clipRule="evenodd"></path></svg>
          </div>
          <h2 className="text-xl font-bold text-gray-800">No favorites yet</h2>
          <p className="text-gray-500 mt-2 mb-8">Start browsing inventory and click the heart icon to save cars.</p>
          <a href="/inventory" className="bg-blue-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-blue-700 transition shadow-lg shadow-blue-600/20">
            Find Your Dream Car
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {favorites.map(car => (
            <CarCard key={car.id} car={car} />
          ))}
        </div>
      )}
    </div>
  );
};

export default Favorites;
