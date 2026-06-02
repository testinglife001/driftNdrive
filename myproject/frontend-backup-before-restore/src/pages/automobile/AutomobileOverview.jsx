import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { 
  fetchAutomobile, 
  fetchLatestContent, 
  generateContent, 
  regenerateContent, 
  generateVideo, 
  generateSlideshow, 
  fullAuto, 
  updateAutomobile, 
  deleteAutomobile 
} from "../../api/automobile";
import { appendIfPresent, getMissingRequired, parseListInput } from "../../utils/formUtils";
import { 
  Settings, 
  FileText, 
  Image as ImageIcon, 
  Video, 
  Zap, 
  Trash2, 
  Save, 
  ExternalLink,
  ChevronRight,
  Info,
  Sparkles,
  Layers,
  Share2
} from "lucide-react";
import toast from "react-hot-toast";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Tabs from "../../components/ui/Tabs";
import { Skeleton } from "../../components/ui/Skeleton";

export default function AutomobileOverview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [auto, setAuto] = useState(null);
  const [latest, setLatest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    title: "",
    description: "",
    status: "draft",
    image_urls: "",
    active_content: "",
  });
  const [primaryImage, setPrimaryImage] = useState(null);
  const [videoFile, setVideoFile] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    const loadData = async () => {
      try {
        const [autoData, latestData] = await Promise.all([
          fetchAutomobile(id),
          fetchLatestContent(id).catch(() => null)
        ]);
        setAuto(autoData);
        setLatest(latestData);
        setForm({
          title: autoData?.title || "",
          description: autoData?.description || "",
          status: autoData?.status || "draft",
          image_urls: Array.isArray(autoData?.image_urls) ? autoData.image_urls.join(", ") : "",
          active_content: autoData?.active_content || "",
        });
      } catch (err) {
        toast.error("Failed to load automobile data");
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [id]);

  const runAction = async (fn, label) => {
    const toastId = toast.loading(`Running ${label}...`);
    try {
      await fn(id);
      toast.success(`${label} initiated successfully`, { id: toastId });
    } catch (err) {
      toast.error(err?.message || `${label} failed`, { id: toastId });
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const missing = getMissingRequired(form, ["title"]);
    if (missing.length) {
      toast.error(`Missing required fields: ${missing.join(", ")}`);
      return;
    }
    const parsedImages = parseListInput(form.image_urls);
    if (parsedImages.error) {
      toast.error(parsedImages.error);
      return;
    }
    
    const formData = new FormData();
    appendIfPresent(formData, "title", form.title);
    appendIfPresent(formData, "description", form.description);
    appendIfPresent(formData, "status", form.status);
    appendIfPresent(formData, "active_content", form.active_content);
    appendIfPresent(formData, "image_urls", parsedImages.value);
    if (primaryImage) formData.append("primary_image", primaryImage);
    if (videoFile) formData.append("video", videoFile);
    
    setSaving(true);
    const toastId = toast.loading("Saving changes...");
    try {
      const updated = await updateAutomobile(id, formData);
      setAuto(updated);
      toast.success("Automobile updated successfully", { id: toastId });
    } catch (err) {
      toast.error(err?.message || "Save failed", { id: toastId });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this automobile? This action cannot be undone.")) return;
    const toastId = toast.loading("Deleting...");
    try {
      await deleteAutomobile(id);
      toast.success("Deleted successfully", { id: toastId });
      navigate("/dashboard/automobile");
    } catch (err) {
      toast.error(err?.message || "Delete failed", { id: toastId });
    }
  };

  if (loading) return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-10 w-32" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
        <Skeleton className="h-full rounded-2xl" />
      </div>
    </div>
  );

  const statusVariants = {
    draft: "gray",
    processing: "amber",
    generated: "blue",
    published: "green",
    failed: "red",
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-3xl font-black text-slate-900 tracking-tighter uppercase leading-tight">
              {auto?.title || `Automobile #${id}`}
            </h1>
            <Badge variant={statusVariants[auto?.status] || "gray"}>
              {auto?.status || "unknown"}
            </Badge>
          </div>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-[0.2em] flex items-center gap-2">
            ID: {id} <ChevronRight size={10} /> Automobile Automation Hub
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="danger" size="sm" className="rounded-xl" onClick={handleDelete}>
            <Trash2 size={14} className="mr-2" /> Delete
          </Button>
          <Button variant="primary" size="sm" className="rounded-xl shadow-xl shadow-blue-600/20" onClick={handleSave} isLoading={saving}>
            <Save size={14} className="mr-2" /> Save Changes
          </Button>
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-8">
          <Tabs categories={["Overview", "Details & Edit", "Media Library"]}>
            {/* Overview Tab */}
            <div className="space-y-6 p-1">
              <Card className="border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] bg-slate-50/50">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Latest Generated Content</CardTitle>
                      <CardDescription>The most recent AI-generated copy</CardDescription>
                    </div>
                    <Sparkles className="text-blue-500" size={20} />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm min-h-[150px] relative group">
                    <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                      {latest?.fb_post || "No content generated yet. Use the actions panel to start AI generation."}
                    </p>
                    {latest?.fb_post && (
                      <button 
                        onClick={() => {
                          navigator.clipboard.writeText(latest.fb_post);
                          toast.success("Caption copied!");
                        }}
                        className="absolute top-4 right-4 p-2 bg-slate-50 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity hover:bg-slate-100"
                        title="Copy Caption"
                      >
                        <FileText size={16} className="text-slate-500" />
                      </button>
                    )}
                  </div>
                  <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Button as={Link} to={`/dashboard/automobile/${id}/contents`} variant="secondary" size="sm" className="rounded-xl text-[9px]">
                      <Layers size={14} className="mr-2" /> History
                    </Button>
                    <Button as={Link} to={`/dashboard/automobile/${id}/group-package`} variant="secondary" size="sm" className="rounded-xl text-[9px]">
                      <Share2 size={14} className="mr-2" /> Blast
                    </Button>
                    <Button as={Link} to={`/dashboard/automobile/${id}/groups`} variant="secondary" size="sm" className="rounded-xl text-[9px]">
                      <Settings size={14} className="mr-2" /> Tools
                    </Button>
                    <Button as={Link} to={`/dashboard/marketing/groups`} variant="secondary" size="sm" className="rounded-xl text-[9px]">
                      <ExternalLink size={14} className="mr-2" /> Global
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
                  <CardHeader>
                    <CardTitle>Description</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-slate-500 font-medium leading-relaxed">
                      {auto?.description || "No description provided."}
                    </p>
                  </CardContent>
                </Card>
                <Card className="border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
                  <CardHeader>
                    <CardTitle>System Stats</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Images</span>
                      <span className="text-xs font-bold text-slate-900">{Array.isArray(auto?.image_urls) ? auto.image_urls.length : 0}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Active Content</span>
                      <Badge variant="blue">{auto?.active_content || "N/A"}</Badge>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Edit Tab */}
            <div className="p-1">
              <Card className="border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
                <CardContent className="p-8">
                  <form onSubmit={handleSave} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="md:col-span-2">
                        <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 ml-1">Title</label>
                        <input
                          name="title"
                          value={form.title}
                          onChange={(e) => setForm({...form, title: e.target.value})}
                          className="mt-2 w-full rounded-2xl border border-slate-100 bg-slate-50/50 px-4 py-3 text-sm focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none font-medium"
                          placeholder="Enter automobile title..."
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 ml-1">Description</label>
                        <textarea
                          name="description"
                          value={form.description}
                          onChange={(e) => setForm({...form, description: e.target.value})}
                          rows={4}
                          className="mt-2 w-full rounded-2xl border border-slate-100 bg-slate-50/50 px-4 py-3 text-sm focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none font-medium"
                          placeholder="Enter details about this vehicle..."
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 ml-1">Status</label>
                        <select
                          name="status"
                          value={form.status}
                          onChange={(e) => setForm({...form, status: e.target.value})}
                          className="mt-2 w-full rounded-2xl border border-slate-100 bg-slate-50/50 px-4 py-3 text-sm focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none font-black uppercase tracking-widest"
                        >
                          <option value="draft">Draft</option>
                          <option value="processing">Processing</option>
                          <option value="generated">Generated</option>
                          <option value="published">Published</option>
                          <option value="failed">Failed</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 ml-1">Active Content ID</label>
                        <input
                          name="active_content"
                          value={form.active_content}
                          onChange={(e) => setForm({...form, active_content: e.target.value})}
                          className="mt-2 w-full rounded-2xl border border-slate-100 bg-slate-50/50 px-4 py-3 text-sm focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none font-medium"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 ml-1">Image URLs (CSV)</label>
                        <textarea
                          name="image_urls"
                          value={form.image_urls}
                          onChange={(e) => setForm({...form, image_urls: e.target.value})}
                          rows={3}
                          className="mt-2 w-full rounded-2xl border border-slate-100 bg-slate-50/50 px-4 py-3 text-sm focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none font-medium"
                          placeholder="URL 1, URL 2..."
                        />
                      </div>
                    </div>
                  </form>
                </CardContent>
              </Card>
            </div>

            {/* Media Tab */}
            <div className="p-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <Card className="border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <ImageIcon size={16} className="text-blue-500" /> Primary Image
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {auto?.primary_image ? (
                      <div className="relative group rounded-2xl overflow-hidden aspect-video border border-slate-100">
                        <img src={auto.primary_image} alt="Primary" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <Button variant="secondary" size="sm" className="rounded-xl">Replace Image</Button>
                        </div>
                      </div>
                    ) : (
                      <div className="aspect-video rounded-2xl bg-slate-50 border-2 border-dashed border-slate-200 flex flex-col items-center justify-center">
                        <ImageIcon size={32} className="text-slate-200 mb-2" />
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">No primary image</span>
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="mt-6 w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-[10px] file:font-black file:uppercase file:bg-blue-50 file:text-blue-600 hover:file:bg-blue-100 transition-all cursor-pointer"
                      onChange={(e) => setPrimaryImage(e.target.files?.[0] || null)}
                    />
                  </CardContent>
                </Card>

                <Card className="border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Video size={16} className="text-purple-500" /> Video Reel
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {auto?.video ? (
                      <div className="rounded-2xl overflow-hidden aspect-video border border-slate-100 bg-slate-900">
                        <video src={auto.video} controls className="w-full h-full" />
                      </div>
                    ) : (
                      <div className="aspect-video rounded-2xl bg-slate-50 border-2 border-dashed border-slate-200 flex flex-col items-center justify-center">
                        <Video size={32} className="text-slate-200 mb-2" />
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">No video reel</span>
                      </div>
                    )}
                    <input
                      type="file"
                      accept="video/*"
                      className="mt-6 w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-[10px] file:font-black file:uppercase file:bg-purple-50 file:text-purple-600 hover:file:bg-purple-100 transition-all cursor-pointer"
                      onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                    />
                  </CardContent>
                </Card>
              </div>
            </div>
          </Tabs>
        </div>

        <div className="space-y-8">
          <Card className="border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] bg-slate-900 text-white overflow-hidden relative">
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/20 rounded-full -mr-16 -mt-16 blur-2xl" />
            <CardHeader className="bg-transparent border-none">
              <CardTitle className="text-white flex items-center gap-2">
                <Zap size={16} className="text-blue-400" /> Automation Panel
              </CardTitle>
              <CardDescription className="text-slate-400">Run AI-powered workflows</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button 
                onClick={() => runAction(generateContent, "AI Generation")} 
                variant="secondary" 
                className="w-full bg-white/5 border-white/10 text-white hover:bg-white/10 rounded-xl"
              >
                Generate AI Content
              </Button>
              <Button 
                onClick={() => runAction(regenerateContent, "AI Regeneration")} 
                variant="secondary" 
                className="w-full bg-white/5 border-white/10 text-white hover:bg-white/10 rounded-xl"
              >
                Regenerate Content
              </Button>
              <Button 
                onClick={() => runAction(generateVideo, "Video Generation")} 
                variant="secondary" 
                className="w-full bg-white/5 border-white/10 text-white hover:bg-white/10 rounded-xl"
              >
                Generate Video Reel
              </Button>
              <Button 
                onClick={() => runAction(generateSlideshow, "Slideshow Generation")} 
                variant="secondary" 
                className="w-full bg-white/5 border-white/10 text-white hover:bg-white/10 rounded-xl"
              >
                Generate Slideshow
              </Button>
              <div className="pt-4 border-t border-white/5">
                <Button 
                  onClick={() => runAction(fullAuto, "Full Automation")} 
                  className="w-full bg-blue-600 hover:bg-blue-500 rounded-xl shadow-lg shadow-blue-600/40 border-none"
                >
                  <Sparkles size={14} className="mr-2" /> Full Auto Pipeline
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Info size={16} className="text-slate-400" /> Support & Help
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                Need help with automation? Check the <Link to="/dashboard/social/tour" className="text-blue-600 hover:underline">system tour</Link> or contact support if a generation fails.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
