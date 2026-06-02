import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';
import { appendIfPresent, getMissingRequired, parseListInput } from '../../utils/formUtils';

const EditCarForm = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState(null);
  const [car, setCar] = useState(null);

  const [form, setForm] = useState({
    title: '', brand: '', model_name: '', model_year: '',
    registration_year: '', chassis_number: '', engine_number: '',
    auction_point: '', grade: '', mileage: '', engine_capacity: '',
    color: '', interior_color: '', fuel_type: '', transmission: '',
    seating_capacity: '', features: '', price: '', currency: 'BDT',
    location: '', publish_status: '', image_url: '', generated_post: '',
    generated_boost_ad: '', generated_story_copy: '', generated_reel_caption: '',
    generated_marketplace_copy: '', hashtags: '', fb_post_id: '', ig_post_id: '',
    fb_video_id: '', meta_catalog_item_id: '', last_error: '', needs_sync: false,
    is_sold: false
  });

  const [files, setFiles] = useState({ main_image: null, video_clip: null });

  useEffect(() => {
    fetchCar();
  }, [id]);

  const fetchCar = async () => {
    setLoading(true);
    try {
      const response = await api.get(ENDPOINTS.CAR_DETAIL(id));
      setCar(response.data);
      setForm({
        title: response.data.title || '',
        brand: response.data.brand || '',
        model_name: response.data.model_name || '',
        model_year: response.data.model_year || '',
        registration_year: response.data.registration_year || '',
        chassis_number: response.data.chassis_number || '',
        engine_number: response.data.engine_number || '',
        auction_point: response.data.auction_point || '',
        grade: response.data.grade || '',
        mileage: response.data.mileage || '',
        engine_capacity: response.data.engine_capacity || '',
        color: response.data.color || '',
        interior_color: response.data.interior_color || '',
        fuel_type: response.data.fuel_type || '',
        transmission: response.data.transmission || '',
        seating_capacity: response.data.seating_capacity || '',
        features: response.data.features || '',
        price: response.data.price || '',
        currency: response.data.currency || 'BDT',
        location: response.data.location || '',
        publish_status: response.data.publish_status || 'draft',
        image_url: response.data.image_url || '',
        generated_post: response.data.generated_post || '',
        generated_boost_ad: response.data.generated_boost_ad || '',
        generated_story_copy: response.data.generated_story_copy || '',
        generated_reel_caption: response.data.generated_reel_caption || '',
        generated_marketplace_copy: response.data.generated_marketplace_copy || '',
        hashtags: Array.isArray(response.data.hashtags) ? response.data.hashtags.join(', ') : (response.data.hashtags || ''),
        fb_post_id: response.data.fb_post_id || '',
        ig_post_id: response.data.ig_post_id || '',
        fb_video_id: response.data.fb_video_id || '',
        meta_catalog_item_id: response.data.meta_catalog_item_id || '',
        last_error: response.data.last_error || '',
        needs_sync: response.data.needs_sync || false,
        is_sold: response.data.is_sold || false
      });
    } catch (err) {
      setError('Failed to load vehicle details.');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm({ ...form, [name]: type === 'checkbox' ? checked : value });
  };

  const handleFileChange = (e) => {
    setFiles({ ...files, [e.target.name]: e.target.files[0] });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const requiredFields = [
      'title',
      'brand',
      'model_name',
      'model_year',
      'chassis_number',
      'mileage',
      'engine_capacity',
      'price',
      'fuel_type',
      'transmission',
      'currency',
      'location'
    ];
    const missing = getMissingRequired(form, requiredFields);
    if (missing.length) {
      setError(`Missing required fields: ${missing.join(', ')}`);
      return;
    }
    setActionLoading(true);
    setError(null);
    const formData = new FormData();
    const hashtagParse = parseListInput(form.hashtags);
    if (hashtagParse.error) {
      setError(hashtagParse.error);
      setActionLoading(false);
      return;
    }
    const payload = { ...form, hashtags: hashtagParse.value };
    Object.keys(payload).forEach((key) => {
      appendIfPresent(formData, key, payload[key]);
    });
    if (files.main_image) formData.append('main_image', files.main_image);
    if (files.video_clip) formData.append('video_clip', files.video_clip);

    try {
      await api.put(ENDPOINTS.CAR_DETAIL(id), formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      alert('Car updated successfully!');
      fetchCar();
    } catch (err) {
      setError('Failed to update car.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAction = async (actionType) => {
    setActionLoading(true);
    try {
      let endpoint;
      switch(actionType) {
        case 'generate': endpoint = ENDPOINTS.GENERATE_CONTENT(id); break;
        case 'publish': endpoint = ENDPOINTS.PUBLISH_CAR(id); break;
        case 'sync': endpoint = ENDPOINTS.SYNC_CATALOG(id); break;
        default: return;
      }
      await api.post(endpoint);
      alert(`${actionType.charAt(0).toUpperCase() + actionType.slice(1)} triggered successfully!`);
      setTimeout(fetchCar, 2000);
    } catch (err) {
      alert(`Action failed: ${err.response?.data?.error || err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const Input = ({ label, name, type = 'text', required = false, ...props }) => (
    <div>
      <label className="text-[10px] font-black text-gray-400 uppercase mb-1 block">{label}{required && '*'}</label>
      <input 
        type={type} name={name} value={form[name]} onChange={handleChange} required={required}
        className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 ring-blue-500 outline-none transition-all"
        {...props}
      />
    </div>
  );

  const GeneratedSection = ({ label, content, color = 'blue' }) => (
    <div className={`p-5 rounded-2xl bg-${color}-50 border border-${color}-100`}>
      <label className={`text-[9px] font-black text-${color}-600 uppercase tracking-widest block mb-2`}>{label}</label>
      <p className="text-xs font-medium text-gray-700 leading-relaxed whitespace-pre-wrap">{content || 'Awaiting AI generation...'}</p>
    </div>
  );

  const imagePreview = useMemo(() => {
    if (files.main_image) return URL.createObjectURL(files.main_image);
    if (car?.main_image_url) return car.main_image_url;
    if (typeof car?.main_image === 'string') return car.main_image;
    if (car?.main_image?.url) return car.main_image.url;
    if (car?.image_url) return car.image_url;
    return '';
  }, [files.main_image, car]);

  const videoPreview = useMemo(() => {
    if (files.video_clip) return URL.createObjectURL(files.video_clip);
    if (typeof car?.video_clip === 'string') return car.video_clip;
    if (car?.video_clip?.url) return car.video_clip.url;
    return '';
  }, [files.video_clip, car]);

  useEffect(() => {
    return () => {
      if (files.main_image) URL.revokeObjectURL(imagePreview);
      if (files.video_clip) URL.revokeObjectURL(videoPreview);
    };
  }, [files.main_image, files.video_clip, imagePreview, videoPreview]);

  if (loading) return <div className="p-20 text-center font-black uppercase text-gray-400 tracking-widest animate-pulse">Initializing Vehicle Editor...</div>;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between mb-8 border-b border-gray-100 pb-6">
        <div>
          <h1 className="text-4xl font-black text-gray-900 uppercase tracking-tighter italic">Manage Vehicle</h1>
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">Editing Listing #{id} - Status: <span className="text-blue-600">{car?.publish_status}</span></p>
        </div>
        <div className="flex gap-3">
          <button onClick={() => navigate('/dashboard/cars')} className="px-6 py-3 border border-gray-200 rounded-xl font-black text-[10px] text-gray-400 uppercase tracking-widest hover:bg-gray-50 transition">Back to List</button>
          <button form="edit-car-form" type="submit" disabled={actionLoading} className="px-10 py-3 bg-gray-900 text-white rounded-xl font-black text-[10px] uppercase tracking-[0.2em] hover:bg-black transition shadow-xl disabled:opacity-50">Update & Save</button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border-2 border-red-100 rounded-2xl p-6 mb-8 text-xs font-bold text-red-500 uppercase tracking-widest">
          Warning: {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-8">
          <section className="bg-gray-900 rounded-[2.5rem] p-8 shadow-2xl space-y-8">
            <h2 className="text-xs font-black text-blue-400 uppercase tracking-widest border-b border-white/5 pb-4 flex justify-between items-center">
              <span>AI Content Marketing Suite</span>
              <span className="px-2 py-0.5 bg-blue-500/10 rounded text-[9px] text-blue-400">Vision Model</span>
            </h2>
            
            <div className="grid grid-cols-1 gap-6 text-white">
              <GeneratedSection label="Facebook Primary Post" content={car?.generated_post} />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <GeneratedSection label="Meta Boost Ad" content={car?.generated_boost_ad} color="purple" />
                <GeneratedSection label="FB Story Script" content={car?.generated_story_copy} color="pink" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <GeneratedSection label="Reels Caption" content={car?.generated_reel_caption} color="orange" />
                <GeneratedSection label="Marketplace Details" content={car?.generated_marketplace_copy} color="green" />
              </div>

              {car?.hashtags && car.hashtags.length > 0 && (
                <div className="p-5 rounded-2xl bg-white/5 border border-white/5">
                  <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest block mb-3">Targeted Hashtags</label>
                  <div className="flex flex-wrap gap-2">
                    {car.hashtags.map((tag, i) => (
                      <span key={i} className="px-3 py-1 bg-blue-600/10 border border-blue-500/20 rounded-lg text-[10px] font-bold text-blue-400">#{tag}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          <form id="edit-car-form" onSubmit={handleSubmit} className="space-y-8">
            <section className="bg-white rounded-3xl p-8 shadow-sm border border-gray-100 space-y-8">
               <h2 className="text-xs font-black text-gray-900 uppercase tracking-widest border-b border-gray-50 pb-4">Vehicle Identity & Pricing</h2>
               <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                 <div className="md:col-span-3"><Input label="Listing Title" name="title" required /></div>
                 <Input label="Price" name="price" type="number" required />
                 <Input label="Currency" name="currency" required />
                 <Input label="Brand" name="brand" required />
                 <Input label="Model Name" name="model_name" required />
                 <Input label="Model Year" name="model_year" type="number" required />
                 <Input label="Registration Year" name="registration_year" type="number" />
                 <Input label="Location" name="location" required />
               </div>
               <div className="mt-6">
                  <label className="text-[10px] font-black text-gray-400 uppercase mb-1 block">Vehicle Features / Raw Context</label>
                  <textarea name="features" value={form.features} onChange={handleChange} rows="5" className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold outline-none resize-none" />
               </div>
            </section>

            <section className="bg-white rounded-3xl p-8 shadow-sm border border-gray-100 space-y-8">
              <h2 className="text-xs font-black text-purple-600 uppercase tracking-widest border-b border-purple-50 pb-4">Technical Hardware & Validation</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Input label="Chassis Number" name="chassis_number" required />
                <Input label="Engine Number" name="engine_number" />
                <Input label="Engine Capacity (CC)" name="engine_capacity" type="number" required />
                <Input label="Mileage (KM)" name="mileage" type="number" required />
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase mb-1 block">Transmission*</label>
                  <select name="transmission" value={form.transmission} onChange={handleChange} className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold outline-none">
                    <option value="Auto">Auto</option>
                    <option value="Manual">Manual</option>
                    <option value="CVT">CVT</option>
                    <option value="DCT">DCT</option>
                  </select>
                </div>
                <Input label="Fuel Type" name="fuel_type" required />
              </div>
            </section>

            <section className="bg-white rounded-3xl p-8 shadow-sm border border-gray-100 space-y-8">
              <h2 className="text-xs font-black text-orange-600 uppercase tracking-widest border-b border-orange-50 pb-4">Aesthetics & Quality Grading</h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <Input label="Exterior Color" name="color" />
                <Input label="Interior Color" name="interior_color" />
                <Input label="Auction Point" name="auction_point" />
                <Input label="Grade" name="grade" />
                <Input label="Seating Capacity" name="seating_capacity" type="number" />
              </div>
            </section>

            <section className="bg-white rounded-3xl p-8 shadow-sm border border-gray-100 space-y-8">
              <h2 className="text-xs font-black text-gray-900 uppercase tracking-widest border-b border-gray-50 pb-4">Admin Overrides & Meta</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Input label="External Image URL" name="image_url" />
                <Input label="Meta Catalog Item ID" name="meta_catalog_item_id" />
                <Input label="Facebook Post ID" name="fb_post_id" />
                <Input label="Instagram Post ID" name="ig_post_id" />
                <Input label="Facebook Video ID" name="fb_video_id" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase mb-1 block">Hashtags (CSV or JSON)</label>
                  <textarea
                    name="hashtags"
                    value={form.hashtags}
                    onChange={handleChange}
                    rows="3"
                    className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold outline-none resize-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase mb-1 block">Last Error (Optional)</label>
                  <textarea
                    name="last_error"
                    value={form.last_error}
                    onChange={handleChange}
                    rows="3"
                    className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold outline-none resize-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase mb-1 block">Generated Post</label>
                  <textarea
                    name="generated_post"
                    value={form.generated_post}
                    onChange={handleChange}
                    rows="3"
                    className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold outline-none resize-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase mb-1 block">Generated Boost Ad</label>
                  <textarea
                    name="generated_boost_ad"
                    value={form.generated_boost_ad}
                    onChange={handleChange}
                    rows="3"
                    className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold outline-none resize-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase mb-1 block">Story Copy</label>
                  <textarea
                    name="generated_story_copy"
                    value={form.generated_story_copy}
                    onChange={handleChange}
                    rows="3"
                    className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold outline-none resize-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase mb-1 block">Reel Caption</label>
                  <textarea
                    name="generated_reel_caption"
                    value={form.generated_reel_caption}
                    onChange={handleChange}
                    rows="3"
                    className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold outline-none resize-none"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="text-[10px] font-black text-gray-400 uppercase mb-1 block">Marketplace Copy</label>
                  <textarea
                    name="generated_marketplace_copy"
                    value={form.generated_marketplace_copy}
                    onChange={handleChange}
                    rows="3"
                    className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold outline-none resize-none"
                  />
                </div>
                <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-2xl border border-gray-100 md:col-span-2">
                  <input
                    type="checkbox"
                    name="needs_sync"
                    id="needs_sync_edit"
                    checked={form.needs_sync}
                    onChange={handleChange}
                    className="w-5 h-5 rounded-lg border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                  <label htmlFor="needs_sync_edit" className="text-[10px] font-black text-gray-700 uppercase tracking-widest cursor-pointer">Needs Catalog Sync</label>
                </div>
              </div>
            </section>
          </form>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-[2rem] p-6 shadow-sm border border-gray-100 space-y-6 sticky top-24">
            <h2 className="text-xs font-black text-gray-900 uppercase tracking-widest border-b border-gray-50 pb-4">Marketing Command</h2>
            
            <div className="space-y-3">
              <button 
                onClick={() => handleAction('generate')} 
                disabled={actionLoading}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-xl shadow-purple-600/20 disabled:opacity-50"
              >
                {car?.generated_post ? 'Regenerate Content' : 'Generate AI Content'}
              </button>

              <button 
                onClick={() => handleAction('publish')} 
                disabled={actionLoading || !car?.generated_post}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-xl shadow-blue-600/20 disabled:opacity-30"
              >
                Publish to Meta
              </button>

              <button 
                onClick={() => handleAction('sync')} 
                disabled={actionLoading}
                className="w-full bg-green-600 hover:bg-green-700 text-white py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-xl shadow-green-600/20 disabled:opacity-50"
              >
                Sync Meta Catalog
              </button>
            </div>

            <div className="p-5 bg-gray-50 rounded-2xl border border-gray-100">
               <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-2">Publishing Health</label>
               <div className={`text-[11px] font-black uppercase tracking-[0.1em] py-2 px-3 rounded-xl text-center border ${
                  car?.publish_status === 'posted' ? 'bg-green-100 text-green-700 border-green-200' :
                  car?.publish_status === 'failed' ? 'bg-red-100 text-red-700 border-red-200' :
                  'bg-blue-100 text-blue-700 border-blue-200'
                }`}>
                  {car?.publish_status}
               </div>
               {car?.last_error && <p className="mt-3 text-[9px] font-bold text-red-500 leading-tight italic uppercase">{car.last_error}</p>}
            </div>

            <div className="pt-4 space-y-4 border-t border-gray-50">
               <label className="text-[10px] font-black text-gray-400 uppercase block">Manual Override Status</label>
               <select name="publish_status" value={form.publish_status} onChange={handleChange} className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-[10px] font-black uppercase outline-none focus:ring-2 ring-blue-500">
                  <option value="draft">Draft</option>
                  <option value="processing">Processing</option>
                  <option value="generated">Generated</option>
                  <option value="posted">Posted</option>
                  <option value="synced">Synced</option>
                  <option value="failed">Failed</option>
               </select>
               <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                 <input type="checkbox" name="is_sold" id="is_sold_edit" checked={form.is_sold} onChange={handleChange} className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500" />
                 <label htmlFor="is_sold_edit" className="text-[10px] font-black text-gray-600 uppercase">Mark as Sold</label>
               </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl overflow-hidden shadow-sm border border-gray-100">
            <div className="h-52 bg-gray-50 border-b border-gray-100">
              {imagePreview ? (
                <img src={imagePreview} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">No Image</div>
              )}
            </div>
            <div className="p-4 bg-gray-50/50 space-y-3">
               <label className="text-[9px] font-black text-gray-400 uppercase block">Update Visual</label>
               <input type="file" name="main_image" onChange={handleFileChange} className="text-[9px] text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[9px] file:font-black file:bg-gray-900 file:text-white hover:file:bg-black" />
            </div>
          </div>

          <div className="bg-white rounded-3xl overflow-hidden shadow-sm border border-gray-100">
            <div className="h-48 bg-gray-50 border-b border-gray-100">
              {videoPreview ? (
                <video src={videoPreview} controls className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">No Video Clip</div>
              )}
            </div>
            <div className="p-4 bg-gray-50/50 space-y-3">
               <label className="text-[9px] font-black text-gray-400 uppercase block">Update Reel Clip</label>
               <input type="file" name="video_clip" onChange={handleFileChange} className="text-[9px] text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[9px] file:font-black file:bg-gray-900 file:text-white hover:file:bg-black" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EditCarForm;
