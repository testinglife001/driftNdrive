import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Heart, Scale, Settings } from 'lucide-react';
import api from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';
import { getMissingRequired, isEmptyValue } from '../../utils/formUtils';
import ModificationWizard from '../../components/cars/modifications/ModificationWizard';
import VisualStudio from '../../components/cars/visual-studio/VisualStudio';

export default function CarDetail() {
  const { id } = useParams();
  const [car, setCar] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [isCompared, setIsCompared] = useState(false);
  const [showModWizard, setShowModWizard] = useState(false);
  const [showVisualStudio, setShowVisualStudio] = useState(false);

  const [leadForm, setLeadForm] = useState({ name: '', phone: '', email: '', message: '' });
  const [leadStatus, setLeadStatus] = useState('idle');

  useEffect(() => {
    const fetchCar = async () => {
      try {
        const [carRes, favRes, cmpRes] = await Promise.all([
          api.get(ENDPOINTS.CAR_DETAIL(id)),
          api.get(ENDPOINTS.FAVORITES).catch(() => ({ data: [] })),
          api.get(ENDPOINTS.COMPARE).catch(() => ({ data: [] })),
        ]);
        setCar(carRes.data);
        const favData = favRes.data?.results || favRes.data;
        const cmpData = cmpRes.data?.results || cmpRes.data;
        const favIds = Array.isArray(favData) ? favData.map((item) => item.car?.id || item.car) : [];
        const cmpIds = Array.isArray(cmpData) ? cmpData.map((item) => item.car?.id || item.car) : [];
        setIsFavorite(favIds.includes(Number(id)));
        setIsCompared(cmpIds.includes(Number(id)));
      } catch (err) {
        setError('Failed to load vehicle details.');
      } finally {
        setLoading(false);
      }
    };
    fetchCar();
  }, [id]);

  const handleLeadSubmit = async (e) => {
    e.preventDefault();
    setLeadStatus('submitting');
    const missing = getMissingRequired(leadForm, ['name', 'phone']);
    if (missing.length) {
      setLeadStatus('error');
      return;
    }
    try {
      const payload = {
        car: id,
        name: leadForm.name,
        phone: leadForm.phone,
        source: 'website_detail',
      };
      if (!isEmptyValue(leadForm.email)) payload.email = leadForm.email;
      if (!isEmptyValue(leadForm.message)) payload.message = leadForm.message;
      await api.post(ENDPOINTS.LEADS, payload);
      setLeadStatus('success');
      setLeadForm({ name: '', phone: '', email: '', message: '' });
    } catch (err) {
      setLeadStatus('error');
    }
  };

  const handleChange = (e) => setLeadForm({ ...leadForm, [e.target.name]: e.target.value });

  const toggleFavorite = async () => {
    try {
      if (isFavorite) {
        await api.delete(`${ENDPOINTS.FAVORITES}${id}/`);
        setIsFavorite(false);
      } else {
        await api.post(ENDPOINTS.FAVORITES, { car: id });
        setIsFavorite(true);
      }
    } catch (err) {
      alert('Failed to update favorites. Please log in.');
    }
  };

  const toggleCompare = async () => {
    try {
      if (isCompared) {
        await api.delete(`${ENDPOINTS.COMPARE}${id}/`);
        setIsCompared(false);
      } else {
        await api.post(ENDPOINTS.COMPARE, { car: id });
        setIsCompared(true);
      }
    } catch (err) {
      alert('Failed to update compare list. Please log in.');
    }
  };

  if (loading) return <div className="text-center p-20 text-gray-500">Loading Vehicle...</div>;
  if (error) return <div className="text-center p-20 text-red-500">{error}</div>;
  if (!car) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-gray-100 rounded-2xl overflow-hidden shadow-sm aspect-video relative group">
            <img
              src={car.main_image_url || car.main_image}
              alt={car.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
            />
            <div className="absolute top-4 left-4 bg-white/90 backdrop-blur px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest text-gray-900 shadow-sm">
              {car.condition || 'Used'}
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Mileage', value: `${Number(car.mileage).toLocaleString()} km` },
              { label: 'Year', value: car.model_year },
              { label: 'Engine', value: `${car.engine_capacity} CC` },
              { label: 'Fuel', value: car.fuel_type },
            ].map((spec, idx) => (
              <div key={idx} className="bg-white border border-gray-100 p-4 rounded-xl text-center shadow-sm hover:border-blue-100 transition">
                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">{spec.label}</p>
                <p className="text-sm font-black text-gray-900 mt-1">{spec.value}</p>
              </div>
            ))}
          </div>

          <div className="bg-white p-8 rounded-2xl border border-gray-100 shadow-sm">
            <h2 className="text-lg font-black text-gray-900 uppercase tracking-tighter mb-4">Vehicle Overview</h2>
            <div className="prose prose-sm text-gray-600 max-w-none">
              <p>
                <span className="font-bold text-gray-900">{car.title}</span>. Experience the perfect blend of performance and luxury
                with this {car.model_year} {car.brand} {car.model_name}. Finished in a stunning {car.color} exterior with a premium{' '}
                {car.interior_color} interior.
              </p>
              <ul className="mt-4 grid grid-cols-2 gap-2 text-xs font-bold text-gray-700 list-disc list-inside">
                <li>Transmission: {car.transmission}</li>
                <li>Registration: {car.registration_year || 'Unregistered'}</li>
                <li>Grade: {car.grade || 'N/A'}</li>
                <li>Chassis: {car.chassis_number}</li>
              </ul>
            </div>

            {car.modifications_detail?.length > 0 && (
              <div className="mt-8 pt-8 border-t border-gray-100">
                <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest mb-4 flex items-center gap-2">
                  <Settings className="w-4 h-4 text-indigo-600" />
                  Performance & Custom Upgrades
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {car.modifications_detail.map((mod, idx) => (
                    <div key={idx} className="flex flex-col p-3 rounded-xl border border-gray-50 bg-gray-50/50">
                      <span className="text-[10px] font-black text-indigo-500 uppercase tracking-tighter mb-0.5">{mod.category_name}</span>
                      <span className="text-sm font-bold text-gray-900">{mod.modification_name}</span>
                      {mod.brand_name && <span className="text-xs text-gray-500 mt-1">Brand: {mod.brand_name}</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-1">
          <div className="sticky top-24 space-y-6">
            <div className="bg-gray-900 text-white p-6 rounded-2xl shadow-xl">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Asking Price</p>
              <h1 className="text-3xl font-black tracking-tight text-white">
                {Number(car.price).toLocaleString()} <span className="text-lg font-bold text-gray-400">{car.currency}</span>
              </h1>
              <p className="text-xs text-gray-400 mt-2">Negotiable / Financing Available</p>
              <div className="mt-4 flex gap-2">
                <button
                  onClick={toggleFavorite}
                  className={`flex-1 text-[10px] font-black uppercase py-2 rounded-lg ${
                    isFavorite ? 'bg-pink-500 text-white' : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 justify-center">
                    <Heart className={`w-4 h-4 ${isFavorite ? 'fill-white' : ''}`} />
                    {isFavorite ? 'In Favorites' : 'Add to Favorites'}
                  </span>
                </button>
                <button
                  onClick={toggleCompare}
                  className={`flex-1 text-[10px] font-black uppercase py-2 rounded-lg ${
                    isCompared ? 'bg-blue-600 text-white' : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 justify-center">
                    <Scale className="w-4 h-4" />
                    {isCompared ? 'In Compare' : 'Add to Compare'}
                  </span>
                </button>
              </div>
              <button
                onClick={() => setShowModWizard(true)}
                className="w-full mt-2 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-400 text-[10px] font-black uppercase py-2 rounded-lg flex items-center gap-2 justify-center transition-all border border-indigo-500/30"
              >
                <Settings className="w-4 h-4" />
                Manage Modifications
              </button>
              <button
                onClick={() => setShowVisualStudio(true)}
                className="w-full mt-2 bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 text-[10px] font-black uppercase py-2 rounded-lg flex items-center gap-2 justify-center transition-all border border-blue-500/30"
              >
                <Settings className="w-4 h-4" />
                Open Visual Studio
              </button>
            </div>

            {showModWizard && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                <div className="w-full max-w-4xl max-h-[90vh] overflow-hidden relative">
                  <button 
                    onClick={() => setShowModWizard(false)}
                    className="absolute top-4 right-4 z-10 p-2 bg-white/10 hover:bg-white/20 text-white rounded-full transition-colors"
                  >
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                  <ModificationWizard 
                    carId={id} 
                    onComplete={() => {
                      setShowModWizard(false);
                      // Optionally refresh car data
                      api.get(ENDPOINTS.CAR_DETAIL(id)).then(res => setCar(res.data));
                    }} 
                  />
                </div>
              </div>
            )}

            {showVisualStudio && (
              <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 bg-black/70 backdrop-blur-sm">
                <div className="w-full max-w-7xl max-h-[95vh] overflow-hidden relative">
                  <VisualStudio
                    carId={id}
                    initialImageUrl={car.main_image_url || car.main_image}
                    onClose={() => setShowVisualStudio(false)}
                  />
                </div>
              </div>
            )}

            <div className="bg-white border border-blue-100 p-6 rounded-2xl shadow-lg shadow-blue-50/50">
              <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest mb-4 border-b pb-2">Interested? Contact Us</h3>

              {leadStatus === 'success' ? (
                <div className="bg-green-50 text-green-700 p-6 rounded-xl text-center">
                  <div className="text-2xl mb-2">Success</div>
                  <p className="font-bold text-sm">Request Sent!</p>
                  <p className="text-xs mt-1">Our team will call you shortly.</p>
                  <button onClick={() => setLeadStatus('idle')} className="mt-4 text-xs font-bold underline">
                    Send another
                  </button>
                </div>
              ) : (
                <form onSubmit={handleLeadSubmit} className="space-y-4">
                  <input
                    name="name"
                    value={leadForm.name}
                    onChange={handleChange}
                    placeholder="Your Name"
                    className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-xs font-bold focus:ring-2 focus:ring-blue-600 outline-none"
                    required
                  />
                  <input
                    name="phone"
                    value={leadForm.phone}
                    onChange={handleChange}
                    placeholder="Phone Number"
                    className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-xs font-bold focus:ring-2 focus:ring-blue-600 outline-none"
                    required
                  />
                  <input
                    name="email"
                    type="email"
                    value={leadForm.email}
                    onChange={handleChange}
                    placeholder="Email (Optional)"
                    className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-xs font-bold focus:ring-2 focus:ring-blue-600 outline-none"
                  />
                  <textarea
                    name="message"
                    value={leadForm.message}
                    onChange={handleChange}
                    placeholder="I am interested in this car..."
                    rows="3"
                    className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-xs font-bold focus:ring-2 focus:ring-blue-600 outline-none resize-none"
                  />

                  {leadStatus === 'error' && (
                    <p className="text-xs text-red-600 font-bold text-center">Failed to send. Please try again.</p>
                  )}

                  <button
                    type="submit"
                    disabled={leadStatus === 'submitting'}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-xl text-xs font-black uppercase tracking-[0.2em] transition-all shadow-lg shadow-blue-600/30 disabled:opacity-50"
                  >
                    {leadStatus === 'submitting' ? 'Sending...' : 'Send Request'}
                  </button>
                </form>
              )}

              <div className="mt-4 pt-4 border-t border-gray-100 text-center">
                <p className="text-[10px] text-gray-400 font-bold">Or call us directly</p>
                <a href="tel:+8801700000000" className="text-sm font-black text-gray-900 hover:text-blue-600 transition block mt-1">
                  +880 1700-000000
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
