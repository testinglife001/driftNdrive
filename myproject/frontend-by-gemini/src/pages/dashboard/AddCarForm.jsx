import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';
import { appendIfPresent, getMissingRequired, parseListInput } from '../../utils/formUtils';

const AddCarForm = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [form, setForm] = useState({
    title: '',
    brand: 'Toyota',
    model_name: '',
    model_year: new Date().getFullYear(),
    registration_year: '',
    chassis_number: '',
    engine_number: '',
    auction_point: '',
    grade: '',
    mileage: '',
    engine_capacity: '',
    color: '',
    interior_color: '',
    fuel_type: 'Hybrid/Octane',
    transmission: 'Auto',
    seating_capacity: 5,
    features: '',
    price: '',
    currency: 'BDT',
    location: 'Baridhara, Dhaka',
    publish_status: 'draft',
    image_url: '',
    generated_post: '',
    generated_boost_ad: '',
    generated_story_copy: '',
    generated_reel_caption: '',
    generated_marketplace_copy: '',
    hashtags: '',
    fb_post_id: '',
    ig_post_id: '',
    fb_video_id: '',
    meta_catalog_item_id: '',
    last_error: '',
    needs_sync: false,
    is_sold: false
  });

  const [files, setFiles] = useState({
    main_image: null,
    video_clip: null
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm({
      ...form,
      [name]: type === 'checkbox' ? checked : value
    });
  };

  const handleFileChange = (e) => {
    setFiles({
      ...files,
      [e.target.name]: e.target.files[0]
    });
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
    setLoading(true);
    setError(null);

    const formData = new FormData();
    const hashtagParse = parseListInput(form.hashtags);
    if (hashtagParse.error) {
      setError(hashtagParse.error);
      setLoading(false);
      return;
    }
    const payload = { ...form, hashtags: hashtagParse.value };
    
    Object.keys(payload).forEach((key) => {
      appendIfPresent(formData, key, payload[key]);
    });

    if (files.main_image) {
      formData.append('main_image', files.main_image);
    }
    if (files.video_clip) {
      formData.append('video_clip', files.video_clip);
    }

    try {
      const response = await api.post(ENDPOINTS.CARS, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      alert('Car added successfully!');
      navigate(`/dashboard/cars/${response.data.id}/edit`);
    } catch (err) {
      console.error('Error adding car:', err);
      setError(err.response?.data ? JSON.stringify(err.response.data) : 'Failed to add car. Please check all required fields.');
    } finally {
      setLoading(false);
    }
  };

  const Input = ({ label, name, type = 'text', required = false, ...props }) => (
    <div>
      <label className="text-[10px] font-black text-gray-400 uppercase mb-1 block">{label}{required && '*'}</label>
      <input 
        type={type} 
        name={name} 
        value={form[name]} 
        onChange={handleChange} 
        required={required}
        className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 ring-blue-500 outline-none transition-all placeholder:text-gray-300"
        {...props}
      />
    </div>
  );

  const imagePreview = useMemo(() => {
    if (files.main_image) return URL.createObjectURL(files.main_image);
    if (form.image_url) return form.image_url;
    return '';
  }, [files.main_image, form.image_url]);

  const videoPreview = useMemo(() => {
    if (files.video_clip) return URL.createObjectURL(files.video_clip);
    return '';
  }, [files.video_clip]);

  useEffect(() => {
    return () => {
      if (files.main_image) URL.revokeObjectURL(imagePreview);
      if (files.video_clip) URL.revokeObjectURL(videoPreview);
    };
  }, [files.main_image, files.video_clip, imagePreview, videoPreview]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between mb-8 border-b border-gray-100 pb-6">
        <div>
          <h1 className="text-4xl font-black text-gray-900 uppercase tracking-tighter italic flex items-center gap-3">
            <span className="w-2 h-10 bg-blue-600 rounded-full"></span>
            Add New Vehicle
          </h1>
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">Create a fresh inventory listing for Dhaka Wheels</p>
        </div>
        <div className="flex gap-3">
          <button 
            type="button" 
            onClick={() => navigate('/dashboard/cars')}
            className="px-6 py-3 border border-gray-200 rounded-xl font-black text-[10px] text-gray-400 uppercase tracking-widest hover:bg-gray-50 transition"
          >
            Cancel
          </button>
          <button 
            form="add-car-form"
            type="submit" 
            disabled={loading}
            className="px-10 py-3 bg-gray-900 text-white rounded-xl font-black text-[10px] uppercase tracking-[0.2em] hover:bg-black transition shadow-xl disabled:opacity-50"
          >
            {loading ? 'Processing...' : 'Save Vehicle to Vault'}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border-2 border-red-100 rounded-2xl p-6 mb-8 text-xs font-bold text-red-500 uppercase tracking-widest">
          Warning: {error}
        </div>
      )}

      <form id="add-car-form" onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-3 space-y-8">
          <section className="bg-white rounded-3xl p-8 shadow-sm border border-gray-100 space-y-8">
            <h2 className="text-xs font-black text-blue-600 uppercase tracking-widest border-b border-blue-50 pb-4">Vehicle Identity & Commercials</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-2">
                <Input label="Listing Title" name="title" required placeholder="e.g. 2022 Toyota Prius S Touring Selection" />
              </div>
              <Input label="Price (BDT)" name="price" type="number" required />
              <Input label="Brand" name="brand" required />
              <Input label="Model Name" name="model_name" required />
              <Input label="Model Year" name="model_year" type="number" required />
              <Input label="Registration Year" name="registration_year" type="number" />
              <Input label="Location" name="location" required />
              <div className="md:col-span-3">
                <label className="text-[10px] font-black text-gray-400 uppercase mb-1 block">Short Description / Features Intro</label>
                <textarea 
                  name="features" value={form.features} onChange={handleChange} rows="4"
                  className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 ring-blue-500 outline-none transition-all resize-none"
                  placeholder="Paste raw vehicle specs, features, or any detail you have..."
                />
              </div>
            </div>
          </section>

          <section className="bg-white rounded-3xl p-8 shadow-sm border border-gray-100 space-y-8">
            <h2 className="text-xs font-black text-purple-600 uppercase tracking-widest border-b border-purple-50 pb-4">Technical Hardware & Validation</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Input label="Chassis Number" name="chassis_number" required placeholder="For identification..." />
              <Input label="Engine Number" name="engine_number" />
              <Input label="Engine Capacity (CC)" name="engine_capacity" type="number" required />
              <Input label="Mileage (KM)" name="mileage" type="number" required />
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase mb-1 block">Transmission*</label>
                <select name="transmission" value={form.transmission} onChange={handleChange} className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold outline-none ring-blue-500 focus:ring-2 appearance-none">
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
                  className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 ring-blue-500 outline-none transition-all resize-none"
                  placeholder="#DhakaWheels, #Hybrid, #CarSalesBD"
                />
              </div>
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase mb-1 block">Last Error (Optional)</label>
                <textarea
                  name="last_error"
                  value={form.last_error}
                  onChange={handleChange}
                  rows="3"
                  className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 ring-blue-500 outline-none transition-all resize-none"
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
                  className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 ring-blue-500 outline-none transition-all resize-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase mb-1 block">Generated Boost Ad</label>
                <textarea
                  name="generated_boost_ad"
                  value={form.generated_boost_ad}
                  onChange={handleChange}
                  rows="3"
                  className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 ring-blue-500 outline-none transition-all resize-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase mb-1 block">Story Copy</label>
                <textarea
                  name="generated_story_copy"
                  value={form.generated_story_copy}
                  onChange={handleChange}
                  rows="3"
                  className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 ring-blue-500 outline-none transition-all resize-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase mb-1 block">Reel Caption</label>
                <textarea
                  name="generated_reel_caption"
                  value={form.generated_reel_caption}
                  onChange={handleChange}
                  rows="3"
                  className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 ring-blue-500 outline-none transition-all resize-none"
                />
              </div>
              <div className="md:col-span-2">
                <label className="text-[10px] font-black text-gray-400 uppercase mb-1 block">Marketplace Copy</label>
                <textarea
                  name="generated_marketplace_copy"
                  value={form.generated_marketplace_copy}
                  onChange={handleChange}
                  rows="3"
                  className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 ring-blue-500 outline-none transition-all resize-none"
                />
              </div>
              <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-2xl border border-gray-100 md:col-span-2">
                <input
                  type="checkbox"
                  name="needs_sync"
                  id="needs_sync"
                  checked={form.needs_sync}
                  onChange={handleChange}
                  className="w-5 h-5 rounded-lg border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                />
                <label htmlFor="needs_sync" className="text-[10px] font-black text-gray-700 uppercase tracking-widest cursor-pointer">Needs Catalog Sync</label>
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-8">
          <section className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 space-y-6">
            <h2 className="text-xs font-black text-gray-900 uppercase tracking-widest">Visual Assets</h2>
            <div className="space-y-4">
              <div className="h-40 rounded-2xl border border-gray-100 bg-gray-50 overflow-hidden">
                {imagePreview ? (
                  <img src={imagePreview} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">No image preview</div>
                )}
              </div>
              <input type="file" name="main_image" onChange={handleFileChange} accept="image/*" className="text-[10px] text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[10px] file:font-black file:bg-gray-900 file:text-white hover:file:bg-black" />
            </div>
            <div className="space-y-4">
              <div className="h-36 rounded-2xl border border-gray-100 bg-gray-50 overflow-hidden">
                {videoPreview ? (
                  <video src={videoPreview} controls className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">No video preview</div>
                )}
              </div>
              <input type="file" name="video_clip" onChange={handleFileChange} accept="video/*" className="text-[10px] text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[10px] file:font-black file:bg-gray-900 file:text-white hover:file:bg-black" />
            </div>
          </section>

          <section className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 space-y-6">
            <h2 className="text-xs font-black text-gray-900 uppercase tracking-widest">Listing Lifecycle</h2>
            <div>
                <label className="text-[10px] font-black text-gray-400 uppercase mb-2 block">Publish Status</label>
                <select 
                  name="publish_status" value={form.publish_status} onChange={handleChange}
                  className="w-full bg-gray-100 border-none rounded-xl px-4 py-3 text-xs font-black uppercase tracking-widest outline-none ring-blue-500 focus:ring-2"
                >
                  <option value="draft">Draft (Offline)</option>
                  <option value="processing">Processing AI</option>
                  <option value="generated">Generated AI</option>
                  <option value="posted">Live (Posted)</option>
                  <option value="synced">Catalog Synced</option>
                  <option value="failed">Error / Failed</option>
                </select>
            </div>
            <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-2xl border border-gray-100">
              <input 
                type="checkbox" name="is_sold" id="is_sold" checked={form.is_sold} onChange={handleChange}
                className="w-5 h-5 rounded-lg border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
              <label htmlFor="is_sold" className="text-[10px] font-black text-gray-700 uppercase tracking-widest cursor-pointer">Mark as Sold Out</label>
            </div>
          </section>

          <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-3xl p-8 shadow-xl shadow-blue-500/20 text-white">
            <h3 className="text-xs font-black uppercase tracking-widest mb-4 flex items-center gap-2">
               <span className="w-2 h-2 bg-white rounded-full animate-pulse"></span>
               AI Engine Ready
            </h3>
            <p className="text-[10px] font-bold text-blue-100 leading-relaxed uppercase italic">
              "Once saved, Dhaka Wheels AI will begin extracting intelligence from your description to build posts, reels, and marketplace copy."
            </p>
          </div>
        </div>
      </form>
    </div>
  );
};

export default AddCarForm;
