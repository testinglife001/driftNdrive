import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../api/axios";
import { ENDPOINTS } from "../../api/endpoints";
import { appendIfPresent, getMissingRequired, parseListInput } from "../../utils/formUtils";

const VehicleAdDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [ad, setAd] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    vehicle_code: "",
    model: "",
    grade: "",
    year: "",
    engine: "",
    transmission: "",
    mileage: "",
    color: "",
    seating: "",
    auction_grade: "",
    price: "",
    contact_phone: "",
    location: "",
    features: "",
    services: "",
    generated_main_post: "",
    facebook_boost_ad: "",
    headline_options: "",
    engagement_strategy: "",
    video_script: "",
    seo_keywords: "",
    hashtags: "",
    status: "",
    error_message: "",
    raw_vehicle_text: "",
    extracted_text: "",
    facebook_post_id: "",
  });
  const [imageFile, setImageFile] = useState(null);
  const [audioFile, setAudioFile] = useState(null);

  const loadAd = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get(ENDPOINTS.AD_DETAIL(id));
      setAd(res.data);
      setForm({
        vehicle_code: res.data.vehicle_code || "",
        model: res.data.model || "",
        grade: res.data.grade || "",
        year: res.data.year || "",
        engine: res.data.engine || "",
        transmission: res.data.transmission || "",
        mileage: res.data.mileage || "",
        color: res.data.color || "",
        seating: res.data.seating || "",
        auction_grade: res.data.auction_grade || "",
        price: res.data.price || "",
        contact_phone: res.data.contact_phone || "",
        location: res.data.location || "",
        features: Array.isArray(res.data.features) ? res.data.features.join(", ") : "",
        services: Array.isArray(res.data.services) ? res.data.services.join(", ") : "",
        generated_main_post: res.data.generated_main_post || "",
        facebook_boost_ad: res.data.facebook_boost_ad || "",
        headline_options: Array.isArray(res.data.headline_options) ? res.data.headline_options.join(", ") : "",
        engagement_strategy: res.data.engagement_strategy || "",
        video_script: res.data.video_script || "",
        seo_keywords: Array.isArray(res.data.seo_keywords) ? res.data.seo_keywords.join(", ") : "",
        hashtags: Array.isArray(res.data.hashtags) ? res.data.hashtags.join(", ") : "",
        status: res.data.status || "",
        error_message: res.data.error_message || "",
        raw_vehicle_text: res.data.raw_vehicle_text || "",
        extracted_text: res.data.extracted_text || "",
        facebook_post_id: res.data.facebook_post_id || "",
      });
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load ad.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAd();
  }, [id]);

  const handleRegenerate = async () => {
    if (!ad?.id) return;
    if (!window.confirm("Regenerate ad content?")) return;
    setBusy(true);
    try {
      const res = await api.post(ENDPOINTS.REGENERATE_AD(ad.id));
      setAd(res.data);
    } catch (err) {
      alert(err.response?.data?.detail || "Regeneration failed.");
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async () => {
    if (!ad?.id) return;
    setBusy(true);
    try {
      const res = await api.post(ENDPOINTS.PUBLISH_AD(ad.id), { image_url: imageUrl });
      setAd((prev) => ({
        ...prev,
        status: "published",
        facebook_post_id: res.data.facebook_post_id,
      }));
    } catch (err) {
      alert(err.response?.data?.message || "Publish failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
  };

  const handleSave = async () => {
    setError("");
    const missing = getMissingRequired(form, []);
    if (missing.length) {
      setError(`Missing required fields: ${missing.join(", ")}`);
      return;
    }

    const parsedFeatures = parseListInput(form.features);
    if (parsedFeatures.error) return setError(parsedFeatures.error);
    const parsedServices = parseListInput(form.services);
    if (parsedServices.error) return setError(parsedServices.error);
    const parsedHeadlines = parseListInput(form.headline_options);
    if (parsedHeadlines.error) return setError(parsedHeadlines.error);
    const parsedSeo = parseListInput(form.seo_keywords);
    if (parsedSeo.error) return setError(parsedSeo.error);
    const parsedHashtags = parseListInput(form.hashtags);
    if (parsedHashtags.error) return setError(parsedHashtags.error);

    const formData = new FormData();
    appendIfPresent(formData, "vehicle_code", form.vehicle_code);
    appendIfPresent(formData, "model", form.model);
    appendIfPresent(formData, "grade", form.grade);
    appendIfPresent(formData, "year", form.year);
    appendIfPresent(formData, "engine", form.engine);
    appendIfPresent(formData, "transmission", form.transmission);
    appendIfPresent(formData, "mileage", form.mileage);
    appendIfPresent(formData, "color", form.color);
    appendIfPresent(formData, "seating", form.seating);
    appendIfPresent(formData, "auction_grade", form.auction_grade);
    appendIfPresent(formData, "price", form.price);
    appendIfPresent(formData, "contact_phone", form.contact_phone);
    appendIfPresent(formData, "location", form.location);
    appendIfPresent(formData, "features", parsedFeatures.value);
    appendIfPresent(formData, "services", parsedServices.value);
    appendIfPresent(formData, "generated_main_post", form.generated_main_post);
    appendIfPresent(formData, "facebook_boost_ad", form.facebook_boost_ad);
    appendIfPresent(formData, "headline_options", parsedHeadlines.value);
    appendIfPresent(formData, "engagement_strategy", form.engagement_strategy);
    appendIfPresent(formData, "video_script", form.video_script);
    appendIfPresent(formData, "seo_keywords", parsedSeo.value);
    appendIfPresent(formData, "hashtags", parsedHashtags.value);
    appendIfPresent(formData, "status", form.status);
    appendIfPresent(formData, "error_message", form.error_message);
    appendIfPresent(formData, "raw_vehicle_text", form.raw_vehicle_text);
    appendIfPresent(formData, "extracted_text", form.extracted_text);
    appendIfPresent(formData, "facebook_post_id", form.facebook_post_id);
    if (imageFile) formData.append("image", imageFile);
    if (audioFile) formData.append("audio", audioFile);

    setSaving(true);
    try {
      const res = await api.put(ENDPOINTS.AD_DETAIL(id), formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setAd(res.data);
      setError("");
    } catch (err) {
      setError(err.response?.data?.detail || "Update failed.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Delete this ad?")) return;
    setSaving(true);
    try {
      await api.delete(ENDPOINTS.AD_DETAIL(id));
      navigate("/dashboard/vehicle-ads");
    } catch (err) {
      setError(err.response?.data?.detail || "Delete failed.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-6 text-sm text-gray-500">Loading...</div>;
  }

  if (error) {
    return <div className="p-6 text-sm text-red-600">{error}</div>;
  }

  const statusClasses = {
    pending: "bg-gray-100 text-gray-700",
    processing: "bg-yellow-100 text-yellow-800",
    generated: "bg-blue-100 text-blue-800",
    published: "bg-green-100 text-green-800",
    failed: "bg-red-100 text-red-700",
  };

  const imagePreview = useMemo(() => {
    if (!ad?.image) return "";
    if (typeof ad.image === "string") return ad.image;
    return ad.image?.url || "";
  }, [ad]);

  const audioPreview = useMemo(() => {
    if (!ad?.audio) return "";
    if (typeof ad.audio === "string") return ad.audio;
    return ad.audio?.url || "";
  }, [ad]);

  const formatDate = (value) => {
    if (!value) return "--";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString();
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="rounded-3xl border border-blue-100 bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.08),transparent_45%),radial-gradient(circle_at_bottom,rgba(14,165,233,0.08),transparent_40%)] p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.35em] text-blue-500">Vehicle Ad</p>
            <h1 className="text-2xl font-black text-gray-900">
              {ad.model || "Vehicle Ad"} {ad.year ? `(${ad.year})` : ""}
            </h1>
            <div className="mt-3 flex items-center gap-3">
              <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${statusClasses[ad.status] || "bg-gray-100 text-gray-700"}`}>
                {ad.status}
              </span>
              <span className="text-[10px] uppercase tracking-widest text-gray-400">Ad #{ad.id}</span>
            </div>
          </div>
          <Link
            to="/dashboard/vehicle-ads"
            className="text-xs font-black uppercase tracking-widest text-gray-600"
          >
            Back to list
          </Link>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white border border-gray-100 rounded-2xl p-4">
            <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-3">
              Extracted Data
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-gray-50 p-2">
                <p className="text-[10px] uppercase text-gray-400 font-black">Model</p>
                <p className="font-bold text-gray-800">{ad.model || "--"}</p>
              </div>
              <div className="rounded-lg bg-gray-50 p-2">
                <p className="text-[10px] uppercase text-gray-400 font-black">Year</p>
                <p className="font-bold text-gray-800">{ad.year || "--"}</p>
              </div>
              <div className="rounded-lg bg-gray-50 p-2">
                <p className="text-[10px] uppercase text-gray-400 font-black">Grade</p>
                <p className="font-bold text-gray-800">{ad.grade || "--"}</p>
              </div>
              <div className="rounded-lg bg-gray-50 p-2">
                <p className="text-[10px] uppercase text-gray-400 font-black">Engine</p>
                <p className="font-bold text-gray-800">{ad.engine || "--"}</p>
              </div>
              <div className="rounded-lg bg-gray-50 p-2">
                <p className="text-[10px] uppercase text-gray-400 font-black">Transmission</p>
                <p className="font-bold text-gray-800">{ad.transmission || "--"}</p>
              </div>
              <div className="rounded-lg bg-gray-50 p-2">
                <p className="text-[10px] uppercase text-gray-400 font-black">Mileage</p>
                <p className="font-bold text-gray-800">{ad.mileage || "--"}</p>
              </div>
              <div className="rounded-lg bg-gray-50 p-2">
                <p className="text-[10px] uppercase text-gray-400 font-black">Color</p>
                <p className="font-bold text-gray-800">{ad.color || "--"}</p>
              </div>
              <div className="rounded-lg bg-gray-50 p-2">
                <p className="text-[10px] uppercase text-gray-400 font-black">Price</p>
                <p className="font-bold text-gray-800">{ad.price || "--"}</p>
              </div>
            </div>
            <div className="mt-3 rounded-lg bg-gray-50 p-2">
              <p className="text-[10px] uppercase text-gray-400 font-black">Location</p>
              <p className="font-bold text-gray-800 text-xs">{ad.location || "--"}</p>
            </div>
          </div>

          <div className="bg-white border border-gray-100 rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-widest text-gray-400">Media Preview</h3>
            {imagePreview ? (
              <img
                src={imagePreview}
                alt="Vehicle ad"
                className="w-full h-40 object-cover rounded-xl border border-gray-100"
              />
            ) : (
              <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-4 text-xs text-gray-500 text-center">
                No image uploaded
              </div>
            )}
            {audioPreview ? (
              <audio controls className="w-full">
                <source src={audioPreview} />
              </audio>
            ) : (
              <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-3 text-xs text-gray-500 text-center">
                No audio uploaded
              </div>
            )}
          </div>

          <div className="bg-white border border-gray-100 rounded-2xl p-4">
            <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-3">
              Publish
            </h3>
            <input
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="Optional image URL"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
            />
            <button
              onClick={handlePublish}
              disabled={busy || ad.status === "published"}
              className="w-full mt-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-black uppercase tracking-widest disabled:opacity-60"
            >
              {ad.status === "published" ? "Published" : "Publish to Facebook"}
            </button>
            {ad.facebook_post_id && (
              <div className="mt-3 text-xs text-green-700">
                Facebook ID: {ad.facebook_post_id}
              </div>
            )}
          </div>

          <div className="bg-white border border-gray-100 rounded-2xl p-4">
            <button
              onClick={handleRegenerate}
              disabled={busy || ad.status === "published"}
              className="w-full py-2 rounded-xl bg-gray-100 text-gray-700 text-xs font-black uppercase tracking-widest disabled:opacity-60"
            >
              Regenerate Ad
            </button>
          </div>

          <div className="bg-white border border-gray-100 rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-widest text-gray-400">Files</h3>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              className="w-full text-sm"
            />
            <input
              type="file"
              accept="audio/*"
              onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
              className="w-full text-sm"
            />
          </div>

          <div className="bg-white border border-gray-100 rounded-2xl p-4">
            <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-3">
              Timeline
            </h3>
            <div className="space-y-2 text-xs text-gray-600">
              <div className="flex items-center justify-between">
                <span className="uppercase tracking-widest text-[10px] text-gray-400">Created</span>
                <span className="font-semibold text-gray-700">{formatDate(ad.created_at)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="uppercase tracking-widest text-[10px] text-gray-400">Updated</span>
                <span className="font-semibold text-gray-700">{formatDate(ad.updated_at)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white border border-gray-100 rounded-2xl p-6">
            <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-3">
              Main Post
            </h3>
            <p className="text-sm whitespace-pre-wrap">{ad.generated_main_post || "--"}</p>
          </div>

          <div className="bg-white border border-gray-100 rounded-2xl p-6">
            <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-3">
              Boost Ad
            </h3>
            <p className="text-sm whitespace-pre-wrap">{ad.facebook_boost_ad || "--"}</p>
          </div>

          <div className="bg-white border border-gray-100 rounded-2xl p-6">
            <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-3">
              Hashtags
            </h3>
            <div className="flex flex-wrap gap-2">
              {(Array.isArray(ad.hashtags) ? ad.hashtags : []).map((h, i) => (
                <span key={i} className="px-2 py-1 rounded-lg bg-gray-100 text-xs font-bold">
                  {h}
                </span>
              ))}
              {!ad.hashtags?.length && <span className="text-xs text-gray-500">--</span>}
            </div>
          </div>

          <div className="bg-white border border-gray-100 rounded-2xl p-6">
            <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-3">
              Extracted Text
            </h3>
            <p className="text-sm whitespace-pre-wrap text-gray-700">
              {ad.extracted_text || "--"}
            </p>
          </div>

          <div className="bg-white border border-gray-100 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-widest text-gray-400">
                Edit Ad Fields
              </h3>
              <span className="text-[10px] uppercase tracking-widest text-gray-400">Editable</span>
            </div>
            <div className="space-y-3">
              <p className="text-[11px] font-black uppercase tracking-widest text-gray-400">Vehicle Basics</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input name="vehicle_code" value={form.vehicle_code} onChange={handleChange} placeholder="Vehicle Code" className="px-3 py-2 rounded-xl border border-gray-200 text-sm" />
                <input name="model" value={form.model} onChange={handleChange} placeholder="Model" className="px-3 py-2 rounded-xl border border-gray-200 text-sm" />
                <input name="grade" value={form.grade} onChange={handleChange} placeholder="Grade" className="px-3 py-2 rounded-xl border border-gray-200 text-sm" />
                <input name="year" value={form.year} onChange={handleChange} placeholder="Year" className="px-3 py-2 rounded-xl border border-gray-200 text-sm" />
                <input name="engine" value={form.engine} onChange={handleChange} placeholder="Engine" className="px-3 py-2 rounded-xl border border-gray-200 text-sm" />
                <input name="transmission" value={form.transmission} onChange={handleChange} placeholder="Transmission" className="px-3 py-2 rounded-xl border border-gray-200 text-sm" />
                <input name="mileage" value={form.mileage} onChange={handleChange} placeholder="Mileage" className="px-3 py-2 rounded-xl border border-gray-200 text-sm" />
                <input name="color" value={form.color} onChange={handleChange} placeholder="Color" className="px-3 py-2 rounded-xl border border-gray-200 text-sm" />
                <input name="seating" value={form.seating} onChange={handleChange} placeholder="Seating" className="px-3 py-2 rounded-xl border border-gray-200 text-sm" />
                <input name="auction_grade" value={form.auction_grade} onChange={handleChange} placeholder="Auction Grade" className="px-3 py-2 rounded-xl border border-gray-200 text-sm" />
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-[11px] font-black uppercase tracking-widest text-gray-400">Pricing & Contact</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input name="price" value={form.price} onChange={handleChange} placeholder="Price" className="px-3 py-2 rounded-xl border border-gray-200 text-sm" />
                <input name="contact_phone" value={form.contact_phone} onChange={handleChange} placeholder="Contact Phone" className="px-3 py-2 rounded-xl border border-gray-200 text-sm" />
                <input name="location" value={form.location} onChange={handleChange} placeholder="Location" className="px-3 py-2 rounded-xl border border-gray-200 text-sm md:col-span-2" />
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-[11px] font-black uppercase tracking-widest text-gray-400">Features & Services</p>
              <textarea name="features" value={form.features} onChange={handleChange} placeholder="Features (CSV or JSON)" className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm" rows={2} />
              <textarea name="services" value={form.services} onChange={handleChange} placeholder="Services (CSV or JSON)" className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm" rows={2} />
            </div>

            <div className="space-y-3">
              <p className="text-[11px] font-black uppercase tracking-widest text-gray-400">Generated Content</p>
              <textarea name="generated_main_post" value={form.generated_main_post} onChange={handleChange} placeholder="Generated Main Post" className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm" rows={3} />
              <textarea name="facebook_boost_ad" value={form.facebook_boost_ad} onChange={handleChange} placeholder="Boost Ad" className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm" rows={2} />
              <textarea name="headline_options" value={form.headline_options} onChange={handleChange} placeholder="Headlines (CSV or JSON)" className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm" rows={2} />
              <textarea name="engagement_strategy" value={form.engagement_strategy} onChange={handleChange} placeholder="Engagement Strategy" className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm" rows={2} />
              <textarea name="video_script" value={form.video_script} onChange={handleChange} placeholder="Video Script" className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm" rows={2} />
              <textarea name="seo_keywords" value={form.seo_keywords} onChange={handleChange} placeholder="SEO Keywords (CSV or JSON)" className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm" rows={2} />
              <textarea name="hashtags" value={form.hashtags} onChange={handleChange} placeholder="Hashtags (CSV or JSON)" className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm" rows={2} />
            </div>

            <div className="space-y-3">
              <p className="text-[11px] font-black uppercase tracking-widest text-gray-400">Raw Inputs</p>
              <textarea name="raw_vehicle_text" value={form.raw_vehicle_text} onChange={handleChange} placeholder="Raw Vehicle Text" className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm" rows={2} />
              <textarea name="extracted_text" value={form.extracted_text} onChange={handleChange} placeholder="Extracted Text" className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm" rows={2} />
            </div>

            <div className="space-y-3">
              <p className="text-[11px] font-black uppercase tracking-widest text-gray-400">Workflow</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input name="status" value={form.status} onChange={handleChange} placeholder="Status" className="px-3 py-2 rounded-xl border border-gray-200 text-sm" />
                <input name="facebook_post_id" value={form.facebook_post_id} onChange={handleChange} placeholder="Facebook Post ID" className="px-3 py-2 rounded-xl border border-gray-200 text-sm" />
              </div>
              <textarea name="error_message" value={form.error_message} onChange={handleChange} placeholder="Error Message" className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm" rows={2} />
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-black uppercase tracking-widest disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
              <button
                onClick={handleDelete}
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-red-100 text-red-700 text-xs font-black uppercase tracking-widest disabled:opacity-60"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VehicleAdDetail;

