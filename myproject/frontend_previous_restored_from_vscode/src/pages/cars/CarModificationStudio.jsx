import React, { useEffect, useRef, useState, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import api from "../../api/axios";
import { ENDPOINTS } from "../../api/endpoints";
import { 
  FiLayers, FiPlus, FiSave, FiTrash2, FiMaximize, 
  FiRotateCw, FiMove, FiSettings, FiDownload, FiChevronLeft,
  FiEye, FiEyeOff, FiLock, FiUnlock, FiHeart
} from "react-icons/fi";
import toast from "react-hot-toast";

const CANVAS_WIDTH = 1000;
const CANVAS_HEIGHT = 600;

const PRESET_PACKS = [
  {
    id: "street",
    name: "Street Pro",
    description: "Daily driver styling with clean lines.",
    icon: "🚗",
    templates: ["Sport Rim - Multi Spoke", "Sleek Lip Spoiler", "Limo Tint 5%"],
    baseColor: "#1e293b"
  },
  {
    id: "track",
    name: "Track Ready",
    description: "Maximum downforce and performance.",
    icon: "🏁",
    templates: ["6-Spoke Rim - Gold", "Carbon GT Wing", "Side Racing Stripes", "Recaro-style Red Seat"],
    baseColor: "#0f172a"
  },
  {
    id: "drift",
    name: "Drift King",
    description: "Aggressive stance and flashy decals.",
    icon: "🔥",
    templates: ["Chrome Deep Dish", "Aggressive Ducktail", "Drift Logo", "Classic Flames"],
    baseColor: "#450a0a"
  }
];

export default function CarModificationStudio() {
  const { id } = useParams();
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const libraryScrollRef = useRef(null);
  const libraryScrollTopRef = useRef(0);
  
  // -- State --
  const [car, setCar] = useState(null);
  const [projects, setProjects] = useState([]);
  const [activeProject, setActiveProject] = useState(null);
  const [layers, setLayers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [userPresets, setUserPresets] = useState([]); // New: User Defined Presets
  const [customBaseImage, setCustomBaseImage] = useState(null); // New: User Uploaded Base
  
  // UI State
  const [selectedLayerId, setSelectedLayerId] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [loading, setLoading] = useState(true);
  const [sidebarTab, setSidebarTab] = useState("library"); // 'library', 'layers', or 'packs'
  const [canvasScale, setCanvasScale] = useState(1);
  const [compareMode, setCompareMode] = useState(false); // New: Comparison Mode
  const [applyingPack, setApplyingPack] = useState(false);
  const [librarySearch, setLibrarySearch] = useState("");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("all");
  const [selectedViewFilter, setSelectedViewFilter] = useState("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [templatePage, setTemplatePage] = useState(1);
  const [hasMoreTemplates, setHasMoreTemplates] = useState(true);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [newItemsLoadedCount, setNewItemsLoadedCount] = useState(0);

  const activeLayer = useMemo(() => 
    layers.find(l => l.id === selectedLayerId), 
    [layers, selectedLayerId]
  );

  const filteredTemplates = useMemo(() => templates, [templates]);

  const mergeUniqueById = (existing, incoming) => {
    const map = new Map();
    for (const item of existing || []) {
      map.set(item.id, item);
    }
    for (const item of incoming || []) {
      map.set(item.id, item);
    }
    return Array.from(map.values());
  };

  const loadTemplates = async ({
    favoritedOnly = false,
    categoryId = "all",
    view = "all",
    search = "",
    page = 1,
    append = false,
  } = {}) => {
    if (templatesLoading) return;
    setTemplatesLoading(true);
    const params = { is_active: true, page_size: 40, page };
    if (favoritedOnly) params.favorited = 1;
    if (categoryId !== "all") params["modification__category"] = categoryId;
    if (view !== "all") params.default_view = view;
    if (search.trim()) params.search = search.trim();
    try {
      const tempRes = await api.get(ENDPOINTS.MOD_ASSET_TEMPLATES, { params });
      const data = tempRes.data;
      const pageResults = Array.isArray(data) ? data : (data.results || []);
      const hasNext = Array.isArray(data) ? false : !!data.next;
      setHasMoreTemplates(hasNext);
      setTemplatePage(page);
      setTemplates((prev) => {
        if (!append) {
          setNewItemsLoadedCount(0);
          return pageResults;
        }
        const prevLen = prev.length;
        const merged = mergeUniqueById(prev, pageResults);
        const added = Math.max(0, merged.length - prevLen);
        setNewItemsLoadedCount(added);
        if (added > 0) {
          setTimeout(() => setNewItemsLoadedCount(0), 1200);
        }
        return merged;
      });
    } finally {
      setTemplatesLoading(false);
    }
  };

  const handleToggleTemplateFavorite = async (templateId) => {
    try {
      const res = await api.post(`${ENDPOINTS.MOD_ASSET_TEMPLATES}${templateId}/toggle_favorite/`);
      const { is_favorited, favorite_count } = res.data || {};
      setTemplates((prev) => {
        if (favoritesOnly && !is_favorited) {
          return prev.filter((t) => t.id !== templateId);
        }
        return prev.map((t) =>
          t.id === templateId
            ? { ...t, is_favorited: !!is_favorited, favorite_count: favorite_count ?? t.favorite_count }
            : t
        );
      });
    } catch (err) {
      toast.error("Login required to manage favorites");
    }
  };

  // -- Initialization --
  useEffect(() => {
    const init = async () => {
      try {
        const [carRes, catRes, presetRes] = await Promise.all([
          api.get(`${ENDPOINTS.CARS}${id}/`),
          api.get(ENDPOINTS.MOD_CATEGORIES, { params: { page_size: 100 } }),
          api.get(ENDPOINTS.CUSTOM_PRESETS, { params: { mine: true } })
        ]);
        setCar(carRes.data);
        setCategories(catRes.data.results || catRes.data);
        setUserPresets(presetRes.data.results || presetRes.data);
        await loadTemplates({
          favoritedOnly: favoritesOnly,
          categoryId: selectedCategoryFilter,
          view: selectedViewFilter,
          search: librarySearch,
          page: 1,
          append: false,
        });
        
        // Load Projects
        const projRes = await api.get(ENDPOINTS.VISUAL_PROJECTS, { params: { car: id } });
        const projs = projRes.data.results || projRes.data;
        setProjects(projs);
        
        if (projs.length > 0) {
          setActiveProject(projs[0]);
        } else {
          // Create a default project if none exists
          const newProj = await api.post(ENDPOINTS.VISUAL_PROJECTS, {
            car: id,
            name: "Initial Build",
            view_type: "side"
          });
          setProjects([newProj.data]);
          setActiveProject(newProj.data);
        }
      } catch (err) {
        toast.error("Failed to initialize studio environment");
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [id]);

  useEffect(() => {
    const el = libraryScrollRef.current;
    if (el) {
      libraryScrollTopRef.current = el.scrollTop;
      el.scrollTop = 0;
    }

    const timer = setTimeout(() => {
      loadTemplates({
        favoritedOnly: favoritesOnly,
        categoryId: selectedCategoryFilter,
        view: selectedViewFilter,
        search: librarySearch,
        page: 1,
        append: false,
      }).catch(() => {
        toast.error("Failed to load templates");
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [favoritesOnly, selectedCategoryFilter, selectedViewFilter, librarySearch]);

  useEffect(() => {
    const el = libraryScrollRef.current;
    if (!el || templatesLoading) return;
    if (templatePage === 1) {
      el.scrollTop = 0;
    } else {
      el.scrollTop = libraryScrollTopRef.current;
    }
  }, [templates, templatesLoading, templatePage]);

  const handleLibraryScroll = () => {
    const el = libraryScrollRef.current;
    if (!el || templatesLoading || !hasMoreTemplates || sidebarTab !== "library") return;
    libraryScrollTopRef.current = el.scrollTop;
    const nearBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 120;
    if (!nearBottom) return;
    loadTemplates({
      favoritedOnly: favoritesOnly,
      categoryId: selectedCategoryFilter,
      view: selectedViewFilter,
      search: librarySearch,
      page: templatePage + 1,
      append: true,
    }).catch(() => {});
  };

  useEffect(() => {
    if (!activeProject) return;
    const loadLayers = async () => {
      try {
        const res = await api.get(ENDPOINTS.VISUAL_MODS, { params: { project: activeProject.id, page_size: 500 } });
        setLayers(res.data.results || res.data);
      } catch (err) {
        toast.error("Failed to load project layers");
      }
    };
    loadLayers();
  }, [activeProject]);

  // -- Canvas Rendering --
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    let isMounted = true;

    const render = async () => {
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      
      // 1. Base Color / Background
      ctx.fillStyle = activeProject?.base_color_hex || "#0f172a";
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // 2. Base Car
      const baseImgUrl = customBaseImage || car?.main_image_url || car?.image_url;
      if (baseImgUrl) {
        try {
          const img = await loadImage(baseImgUrl);
          if (!isMounted) return;
          const { w, h, x, y } = fitImage(img.width, img.height, CANVAS_WIDTH, CANVAS_HEIGHT);
          ctx.drawImage(img, x, y, w, h);
        } catch (e) {
          console.error("Base image load failed", e);
        }
      }

      // 3. Layers
      if (!compareMode) {
        const sortedLayers = [...layers].sort((a, b) => (a.z_index || 0) - (b.z_index || 0));
        for (const layer of sortedLayers) {
          if (!layer.is_visible) continue;
          const layerImgUrl = layer.resolved_asset_url || layer.asset_url;
          if (!layerImgUrl) continue;

          try {
            const img = await loadImage(layerImgUrl);
            if (!isMounted) return;
            const drawW = img.width * (layer.scale || 1);
            const drawH = img.height * (layer.scale || 1);
            
            ctx.save();
            ctx.translate(layer.x_pos + drawW/2, layer.y_pos + drawH/2);
            ctx.rotate(((layer.rotation || 0) * Math.PI) / 180);
            
            // Selection Highlight
            if (layer.id === selectedLayerId) {
              ctx.strokeStyle = "#3b82f6";
              ctx.lineWidth = 2;
              ctx.setLineDash([5, 5]);
              ctx.strokeRect(-drawW/2 - 5, -drawH/2 - 5, drawW + 10, drawH + 10);
              ctx.setLineDash([]);
            }

            // Special Handling for Color Masks (Body Paint)
            if (layer.asset_type === 'color_overlay' || (templates.find(t => t.resolved_asset_url === (layer.resolved_asset_url || layer.asset_url))?.asset_type === 'color_mask')) {
              // Draw mask
              ctx.drawImage(img, -drawW/2, -drawH/2, drawW, drawH);
              
              // Tint with color
              if (layer.color_hex) {
                ctx.globalCompositeOperation = "source-in";
                ctx.fillStyle = layer.color_hex;
                ctx.fillRect(-drawW/2, -drawH/2, drawW, drawH);
                ctx.globalCompositeOperation = "multiply"; // Blend with original shading if mask has it
                ctx.globalAlpha = 0.5;
                ctx.drawImage(img, -drawW/2, -drawH/2, drawW, drawH);
              }
            } else {
              ctx.drawImage(img, -drawW/2, -drawH/2, drawW, drawH);
            }
            
            ctx.restore();
          } catch (e) { /* skip broken layers */ }
        }
      }
    };

    render();
    return () => { isMounted = false; };
  }, [car, layers, selectedLayerId, activeProject]);

  // -- Handlers --
  const handleAddPart = async (template) => {
    if (!activeProject) return;
    try {
      const res = await api.post(`${ENDPOINTS.VISUAL_MODS}create_from_template/`, {
        template_id: template.id,
        car: id,
        project: activeProject.id
      });
      const newLayer = res.data.layer;
      setLayers([...layers, newLayer]);
      setSelectedLayerId(newLayer.id);
      setSidebarTab("layers");
      toast.success(`Added ${template.name}`);
    } catch (err) {
      toast.error("Failed to add part");
    }
  };

  const handleUpdateLayer = async (layerId, updates) => {
    setLayers(prev => prev.map(l => l.id === layerId ? { ...l, ...updates } : l));
    try {
      await api.patch(`${ENDPOINTS.VISUAL_MODS}${layerId}/`, updates);
    } catch (e) { 
      console.error("Update failed", e);
    }
  };

  const handleDeleteLayer = async (layerId) => {
    if (!window.confirm("Remove this part?")) return;
    try {
      await api.delete(`${ENDPOINTS.VISUAL_MODS}${layerId}/`);
      setLayers(layers.filter(l => l.id !== layerId));
      if (selectedLayerId === layerId) setSelectedLayerId(null);
      toast.success("Part removed");
    } catch (e) { toast.error("Delete failed"); }
  };

  const handleApplyPack = async (pack) => {
    if (!activeProject || applyingPack) return;
    setApplyingPack(true);
    const tid = toast.loading(`Applying ${pack.name} package...`);
    
    try {
      // 1. Update Base Color if pack defines it
      if (pack.baseColor) {
        setActiveProject(prev => ({ ...prev, base_color_hex: pack.baseColor }));
        await api.patch(`${ENDPOINTS.VISUAL_PROJECTS}${activeProject.id}/`, { base_color_hex: pack.baseColor });
      }

      // 2. Find templates by name and add them sequentially
      const packTemplates = pack.templates.map(name => 
        templates.find(t => t.name === name)
      ).filter(Boolean);

      const addedLayers = [];
      for (const temp of packTemplates) {
        const res = await api.post(`${ENDPOINTS.VISUAL_MODS}create_from_template/`, {
          template_id: temp.id,
          car: id,
          project: activeProject.id
        });
        addedLayers.push(res.data.layer);
      }

      setLayers(prev => [...prev, ...addedLayers]);
      setSidebarTab("layers");
      toast.success(`${pack.name} applied!`, { id: tid });
    } catch (err) {
      toast.error("Failed to apply full package", { id: tid });
    } finally {
      setApplyingPack(false);
    }
  };

  const handleSavePreset = async () => {
    if (layers.length === 0) {
      toast.error("Add some parts first!");
      return;
    }
    const name = window.prompt("Enter a name for this custom preset:");
    if (!name) return;

    const tid = toast.loading("Saving custom preset...");
    try {
      // Find templates for current layers
      // Note: This logic assumes layers were created from templates. 
      // In a more robust system, we'd store template_id on the layer.
      const activeTemplates = layers.map(l => {
        return templates.find(t => t.resolved_asset_url === (l.resolved_asset_url || l.asset_url))?.id;
      }).filter(Boolean);

      const res = await api.post(ENDPOINTS.CUSTOM_PRESETS, {
        name,
        base_color_hex: activeProject?.base_color_hex || "#0f172a",
        templates: activeTemplates
      });

      setUserPresets([res.data, ...userPresets]);
      toast.success("Preset saved!", { id: tid });
    } catch (err) {
      toast.error("Failed to save preset", { id: tid });
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      setCustomBaseImage(event.target.result);
      toast.success("Custom car image loaded!");
    };
    reader.readAsDataURL(file);
  };

  // -- Mouse Interaction --
  const getMousePos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = CANVAS_WIDTH / rect.width;
    const scaleY = CANVAS_HEIGHT / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  const onMouseDown = (e) => {
    const { x, y } = getMousePos(e);

    // Simple hit detection (reverse order for top-most selection)
    const hit = [...layers].reverse().find(l => {
      if (!l.is_visible || l.is_locked) return false;
      // We don't have exact image dimensions until loaded, so we use a heuristic or stored data
      // For now, assume a 200x200 box scaled
      const w = 200 * (l.scale || 1);
      const h = 200 * (l.scale || 1);
      return x >= l.x_pos && x <= l.x_pos + w && y >= l.y_pos && y <= l.y_pos + h;
    });

    if (hit) {
      setSelectedLayerId(hit.id);
      setIsDragging(true);
      setDragOffset({ x: x - hit.x_pos, y: y - hit.y_pos });
    } else {
      setSelectedLayerId(null);
    }
  };

  const onMouseMove = (e) => {
    if (!isDragging || !selectedLayerId) return;
    const { x, y } = getMousePos(e);
    const newX = Math.round(x - dragOffset.x);
    const newY = Math.round(y - dragOffset.y);
    
    // Optimistic UI update
    setLayers(prev => prev.map(l => l.id === selectedLayerId ? { ...l, x_pos: newX, y_pos: newY } : l));
  };

  const onMouseUp = () => {
    if (isDragging && selectedLayerId) {
      const layer = layers.find(l => l.id === selectedLayerId);
      if (layer) {
        handleUpdateLayer(selectedLayerId, { x_pos: layer.x_pos, y_pos: layer.y_pos });
      }
    }
    setIsDragging(false);
  };

  const handleExport = async () => {
    const highResWidth = 2000;
    const highResHeight = 1200;
    const offscreen = document.createElement("canvas");
    offscreen.width = highResWidth;
    offscreen.height = highResHeight;
    const ctx = offscreen.getContext("2d");

    toast.loading("Rendering high-res build...", { id: "export" });

    try {
      // 1. Background
      ctx.fillStyle = activeProject?.base_color_hex || "#0f172a";
      ctx.fillRect(0, 0, highResWidth, highResHeight);

      // 2. Base Car
      const baseImgUrl = customBaseImage || car?.main_image_url || car?.image_url;
      if (baseImgUrl) {
        const img = await loadImage(baseImgUrl);
        const { w, h, x, y } = fitImage(img.width, img.height, highResWidth, highResHeight);
        ctx.drawImage(img, x, y, w, h);
      }

      // 3. Layers
      const sortedLayers = [...layers].sort((a, b) => (a.z_index || 0) - (b.z_index || 0));
      for (const layer of sortedLayers) {
        if (!layer.is_visible) continue;
        const layerImgUrl = layer.resolved_asset_url || layer.asset_url;
        if (layerImgUrl) {
          const img = await loadImage(layerImgUrl);
          // Scale coordinates from preview size to high-res size
          const scaleFactorX = highResWidth / CANVAS_WIDTH;
          const scaleFactorY = highResHeight / CANVAS_HEIGHT;
          
          const drawW = img.width * (layer.scale || 1) * scaleFactorX;
          const drawH = img.height * (layer.scale || 1) * scaleFactorY;
          const drawX = layer.x_pos * scaleFactorX;
          const drawY = layer.y_pos * scaleFactorY;

          ctx.save();
          ctx.translate(drawX + drawW / 2, drawY + drawH / 2);
          ctx.rotate(((layer.rotation || 0) * Math.PI) / 180);

          if (layer.asset_type === 'color_overlay' || (templates.find(t => t.resolved_asset_url === (layer.resolved_asset_url || layer.asset_url))?.asset_type === 'color_mask')) {
            ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
            if (layer.color_hex) {
              ctx.globalCompositeOperation = "source-in";
              ctx.fillStyle = layer.color_hex;
              ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
              ctx.globalCompositeOperation = "multiply";
              ctx.globalAlpha = 0.5;
              ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
            }
          } else {
            ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
          }
          ctx.restore();
        }
      }

      // 4. Download
      const dataUrl = offscreen.toDataURL("image/png", 1.0);
      const link = document.createElement("a");
      link.download = `${car?.brand}-${car?.model_name}-build-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
      
      // 5. Optionally save to backend
      // const blob = await (await fetch(dataUrl)).blob();
      // const fd = new FormData();
      // fd.append("project", activeProject.id);
      // fd.append("image_file", blob, "export.png");
      // await api.post(ENDPOINTS.VISUAL_PROJECT_EXPORTS, fd);

      toast.success("Build exported successfully!", { id: "export" });
    } catch (e) {
      console.error(e);
      toast.error("Export failed", { id: "export" });
    }
  };

  const handleUpdateProjectSharing = async (updates) => {
    if (!activeProject?.id) return;
    const prev = activeProject;
    const next = { ...prev, ...updates };
    setActiveProject(next);
    setProjects((prevProjects) => prevProjects.map((p) => (p.id === next.id ? next : p)));
    try {
      const res = await api.patch(`${ENDPOINTS.VISUAL_PROJECTS}${activeProject.id}/`, updates);
      setActiveProject(res.data);
      setProjects((prevProjects) => prevProjects.map((p) => (p.id === res.data.id ? res.data : p)));
    } catch (err) {
      setActiveProject(prev);
      setProjects((prevProjects) => prevProjects.map((p) => (p.id === prev.id ? prev : p)));
      toast.error("Failed to update sharing settings");
    }
  };

  const handleCopyShareLink = async () => {
    if (!activeProject?.is_public) {
      toast.error("Enable Share first");
      return;
    }
    const sharePath = activeProject?.share_url || (activeProject?.public_token ? `/build/${activeProject.public_token}` : "");
    if (!sharePath) {
      toast.error("Share link unavailable");
      return;
    }
    const absoluteUrl = sharePath.startsWith("http") ? sharePath : `${window.location.origin}${sharePath}`;
    try {
      await navigator.clipboard.writeText(absoluteUrl);
      toast.success("Share link copied");
    } catch (err) {
      toast.error("Failed to copy link");
    }
  };

  if (loading) return <LoadingScreen />;

  return (
    <div className="flex h-[calc(100vh-80px)] bg-slate-950 text-white overflow-hidden rounded-3xl border border-slate-800">
      {/* Sidebar: Library & Control */}
      <div className="w-80 border-r border-slate-800 bg-slate-900 flex flex-col">
        <div className="p-4 border-b border-slate-800 flex items-center gap-3">
          <Link to={`/dashboard/cars/${id}/edit`} className="p-2 hover:bg-slate-800 rounded-lg text-slate-400">
            <FiChevronLeft size={20} />
          </Link>
          <h1 className="font-black text-sm uppercase tracking-tighter">Modification Studio</h1>
        </div>

        <div className="flex border-b border-slate-800">
          <button 
            onClick={() => setSidebarTab("library")}
            className={`flex-1 p-3 text-[10px] font-black uppercase tracking-widest transition-colors ${sidebarTab === 'library' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:bg-slate-800'}`}
          >
            Parts
          </button>
          <button 
            onClick={() => setSidebarTab("packs")}
            className={`flex-1 p-3 text-[10px] font-black uppercase tracking-widest transition-colors ${sidebarTab === 'packs' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:bg-slate-800'}`}
          >
            Packs
          </button>
          <button 
            onClick={() => setSidebarTab("layers")}
            className={`flex-1 p-3 text-[10px] font-black uppercase tracking-widest transition-colors ${sidebarTab === 'layers' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:bg-slate-800'}`}
          >
            Layers
          </button>
        </div>

        <div
          ref={libraryScrollRef}
          onScroll={handleLibraryScroll}
          className="flex-1 overflow-y-auto p-4 custom-scrollbar"
        >
          {sidebarTab === 'library' ? (
            <div className="space-y-6">
              <div className="space-y-2">
                <input
                  value={librarySearch}
                  onChange={(e) => setLibrarySearch(e.target.value)}
                  placeholder="Search parts/templates..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 outline-none focus:border-blue-500"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={selectedCategoryFilter}
                    onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                    className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-2 text-xs text-slate-200 outline-none"
                  >
                    <option value="all">All Categories</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={String(cat.id)}>{cat.name}</option>
                    ))}
                  </select>
                  <select
                    value={selectedViewFilter}
                    onChange={(e) => setSelectedViewFilter(e.target.value)}
                    className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-2 text-xs text-slate-200 outline-none"
                  >
                    <option value="all">All Views</option>
                    <option value="side">Side</option>
                    <option value="front">Front</option>
                    <option value="rear">Rear</option>
                    <option value="interior">Interior</option>
                  </select>
                </div>
                <button
                  onClick={() => setFavoritesOnly((v) => !v)}
                  className={`w-full px-3 py-2 rounded-lg text-xs font-black uppercase tracking-wider border transition-colors ${
                    favoritesOnly
                      ? "bg-pink-600 border-pink-500 text-white"
                      : "bg-slate-950 border-slate-700 text-slate-300 hover:border-pink-500 hover:text-pink-300"
                  }`}
                >
                  {favoritesOnly ? "Favorites: On" : "Favorites Only"}
                </button>
              </div>
              {categories.map(cat => {
                const catTemplates = filteredTemplates.filter(t => t.modification?.category === cat.id || t.category_name === cat.name);
                if (catTemplates.length === 0) return null;
                return (
                  <div key={cat.id}>
                    <h3 className="text-[10px] font-black text-slate-500 uppercase mb-3 tracking-widest flex items-center gap-2">
                      <span className="w-1 h-1 bg-blue-500 rounded-full" /> {cat.name}
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      {catTemplates.map(temp => (
                        <div 
                          key={temp.id}
                          className="group relative bg-slate-800/50 border border-slate-700/50 rounded-xl p-2 hover:border-blue-500 hover:bg-slate-800 transition-all text-left"
                        >
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleTemplateFavorite(temp.id);
                            }}
                            className={`absolute top-1 right-1 z-10 p-1 rounded-md border ${
                              temp.is_favorited ? "bg-pink-600 border-pink-500 text-white" : "bg-slate-900 border-slate-700 text-slate-300"
                            }`}
                            title="Toggle Favorite"
                          >
                            <FiHeart size={12} className={temp.is_favorited ? "fill-white" : ""} />
                          </button>
                          <button
                            onClick={() => handleAddPart(temp)}
                            className="w-full text-left"
                          >
                          <div className="aspect-square bg-slate-950 rounded-lg mb-2 overflow-hidden flex items-center justify-center p-2">
                            <img src={temp.resolved_asset_url} alt="" className="max-w-full max-h-full object-contain group-hover:scale-110 transition-transform duration-300" />
                          </div>
                          <p className="text-[9px] font-bold truncate leading-tight text-slate-300">{temp.name}</p>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
              {templatesLoading && (
                <div className="text-center py-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Loading more templates...</div>
              )}
              {newItemsLoadedCount > 0 && !templatesLoading && (
                <div className="sticky bottom-2 mx-auto w-fit rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-3 py-1 text-[9px] font-black uppercase tracking-widest">
                  {newItemsLoadedCount} new items loaded
                </div>
              )}
              {!hasMoreTemplates && filteredTemplates.length > 0 && (
                <div className="text-center py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">End of template list</div>
              )}
            </div>
          ) : sidebarTab === 'packs' ? (
            <div className="space-y-4">
              {/* Default Packs */}
              <div>
                <h3 className="text-[10px] font-black text-slate-500 uppercase mb-3 tracking-widest flex items-center gap-2">
                  <span className="w-1 h-1 bg-blue-500 rounded-full" /> Factory Packs
                </h3>
                <div className="space-y-2">
                  {PRESET_PACKS.map(pack => (
                    <button 
                      key={pack.id}
                      onClick={() => handleApplyPack(pack)}
                      disabled={applyingPack}
                      className="w-full bg-slate-800/50 border border-slate-700/50 rounded-2xl p-4 text-left hover:border-blue-500 transition-all group"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center text-xl group-hover:scale-110 transition-transform">
                          {pack.icon}
                        </div>
                        <div className="flex-1">
                          <p className="text-[10px] font-black uppercase text-slate-200">{pack.name}</p>
                          <p className="text-[9px] text-slate-500 leading-tight mt-0.5">{pack.description}</p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* User Presets */}
              {userPresets.length > 0 && (
                <div>
                  <h3 className="text-[10px] font-black text-blue-500 uppercase mb-3 tracking-widest flex items-center gap-2">
                    <span className="w-1 h-1 bg-blue-500 rounded-full" /> Your Saved Presets
                  </h3>
                  <div className="space-y-2">
                    {userPresets.map(preset => (
                      <button 
                        key={preset.id}
                        onClick={() => handleApplyPack({
                          name: preset.name,
                          templates: preset.template_names,
                          baseColor: preset.base_color_hex
                        })}
                        disabled={applyingPack}
                        className="w-full bg-blue-600/5 border border-blue-500/20 rounded-2xl p-4 text-left hover:border-blue-500 transition-all group"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl bg-slate-900 border border-blue-500/20 flex items-center justify-center text-xl group-hover:scale-110 transition-transform">
                            🎨
                          </div>
                          <div className="flex-1">
                            <p className="text-[10px] font-black uppercase text-slate-200">{preset.name}</p>
                            <p className="text-[8px] text-slate-500 uppercase tracking-widest mt-1">{preset.templates.length} Parts Loaded</p>
                          </div>
                          <button 
                            onClick={async (e) => {
                              e.stopPropagation();
                              if(window.confirm("Delete this preset?")) {
                                await api.delete(`${ENDPOINTS.CUSTOM_PRESETS}${preset.id}/`);
                                setUserPresets(userPresets.filter(p => p.id !== preset.id));
                              }
                            }}
                            className="p-2 hover:bg-red-500/20 text-slate-600 hover:text-red-400 rounded-lg transition-colors"
                          >
                            <FiTrash2 size={12} />
                          </button>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {[...layers].sort((a,b) => (b.z_index || 0) - (a.z_index || 0)).map(layer => (
                <div 
                  key={layer.id} 
                  onClick={() => setSelectedLayerId(layer.id)}
                  className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all duration-200 ${selectedLayerId === layer.id ? 'bg-blue-600/10 border-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.1)]' : 'bg-slate-800/50 border-slate-700/50 hover:border-slate-500'}`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded bg-slate-950 flex items-center justify-center p-1 border border-slate-700">
                       <img src={layer.resolved_asset_url || layer.asset_url} alt="" className="max-w-full max-h-full object-contain" />
                    </div>
                    <div>
                      <p className="text-[9px] font-black uppercase text-slate-200">{layer.asset_type}</p>
                      <p className="text-[8px] text-slate-500 tracking-wider">Z-INDEX: {layer.z_index || 0}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                     <button 
                      onClick={(e) => { e.stopPropagation(); handleUpdateLayer(layer.id, { is_visible: !layer.is_visible }); }}
                      className={`p-1.5 rounded-lg transition-colors ${layer.is_visible ? 'text-slate-400 hover:text-white' : 'text-blue-500'}`}
                    >
                      {layer.is_visible ? <FiEye size={12} /> : <FiEyeOff size={12} />}
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleDeleteLayer(layer.id); }}
                      className="p-1.5 hover:bg-red-500/20 text-slate-500 hover:text-red-400 rounded-lg"
                    >
                      <FiTrash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
              {layers.length === 0 && (
                <div className="py-12 text-center">
                  <FiLayers size={32} className="mx-auto text-slate-700 mb-3" />
                  <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">No Layers Added</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Canvas Area */}
      <div className="flex-1 relative bg-slate-950 flex flex-col items-center justify-center p-12 overflow-hidden">
        {/* Workspace Toolbar */}
        <div className="absolute top-8 left-8 right-8 flex justify-between items-center z-10">
          <div className="flex items-center gap-4">
             <div className="bg-slate-900/80 backdrop-blur-md border border-slate-800 rounded-2xl px-4 py-2 flex items-center gap-4">
              <div className="flex items-center gap-2 border-r border-slate-700 pr-4">
                <span className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-300">
                  {car?.model_year} {car?.brand} {car?.model_name}
                </span>
              </div>
              <div className="flex gap-4">
                <label className="text-slate-400 hover:text-white transition-colors cursor-pointer flex items-center gap-1 group" title="Upload Custom Car">
                  <FiPlus size={16} />
                  <span className="text-[8px] font-black uppercase hidden group-hover:block">Upload Base</span>
                  <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
                </label>
                {customBaseImage && (
                  <button 
                    onClick={() => setCustomBaseImage(null)}
                    className="text-red-400 hover:text-red-300 transition-colors flex items-center gap-1 group"
                    title="Reset to Original"
                  >
                    <FiTrash2 size={16} />
                    <span className="text-[8px] font-black uppercase hidden group-hover:block">Reset Base</span>
                  </button>
                )}
                <button 
                  onClick={handleSavePreset}
                  className="text-slate-400 hover:text-blue-400 transition-colors flex items-center gap-1 group" 
                  title="Save as New Preset"
                >
                  <FiSave size={16} />
                  <span className="text-[8px] font-black uppercase hidden group-hover:block">Save Preset</span>
                </button>
                <button className="text-slate-400 hover:text-white transition-colors" title="Settings"><FiSettings size={16} /></button>
              </div>
            </div>
          </div>
<div className="flex gap-2">
  <button
    onClick={() => handleUpdateProjectSharing({ is_public: !activeProject?.is_public })}
    className={`px-4 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${
      activeProject?.is_public
        ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/20"
        : "bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white"
    }`}
    title="Publish or unpublish this build"
  >
    {activeProject?.is_public ? "Shared" : "Private"}
  </button>
  <button
    onClick={handleCopyShareLink}
    className="px-4 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white transition-all"
    title="Copy public build link"
  >
    Copy Link
  </button>
  <button
    onClick={() => {
      if (!activeProject?.is_public) {
        toast.error("Enable Share first");
        return;
      }
      handleUpdateProjectSharing({ show_in_gallery: !activeProject?.show_in_gallery });
    }}
    className={`px-4 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${
      activeProject?.show_in_gallery
        ? "bg-fuchsia-600 text-white shadow-lg shadow-fuchsia-600/20"
        : "bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white"
    }`}
    title="Control whether this shared build appears in the public gallery"
  >
    {activeProject?.show_in_gallery ? "In Gallery" : "Hide Gallery"}
  </button>
  <button 
    onClick={() => setCompareMode(!compareMode)}
    className={`px-4 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all ${compareMode ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/20' : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'}`}
  >
    <FiMaximize className={compareMode ? 'rotate-180' : ''} /> {compareMode ? 'View Build' : 'Compare Original'}
  </button>
  <button 
    onClick={handleExport}
    className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-blue-600/20 transition-all hover:scale-105"
  >
    <FiDownload /> Export Build
  </button>
</div>
        </div>


        {/* The Workspace Canvas */}
        <div 
          ref={containerRef}
          className="relative group p-4 rounded-[40px] bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800/50 shadow-2xl"
        >
          <canvas 
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            onMouseDown={onMouseDown}
            onMouseMove={onMouseMove}
            onMouseUp={onMouseUp}
            onMouseLeave={onMouseUp}
            className="rounded-[32px] cursor-crosshair max-w-full h-auto shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
          />
          
          {/* Canvas Controls Overlay */}
          <div className="absolute bottom-10 right-10 flex flex-col gap-2">
            <button onClick={() => setCanvasScale(prev => Math.min(prev + 0.1, 2))} className="w-10 h-10 bg-slate-800/80 backdrop-blur rounded-xl border border-slate-700 flex items-center justify-center text-slate-300 hover:bg-slate-700 hover:text-white transition-all"><FiPlus /></button>
            <button onClick={() => setCanvasScale(prev => Math.max(prev - 0.1, 0.5))} className="w-10 h-10 bg-slate-800/80 backdrop-blur rounded-xl border border-slate-700 flex items-center justify-center text-slate-300 hover:bg-slate-700 hover:text-white transition-all"><FiMaximize size={14} className="rotate-45" /></button>
          </div>
        </div>

        {/* Property Inspector (Floating) */}
        <AnimatePresence>
          {activeLayer && (
            <motion.div 
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 50, opacity: 0 }}
              className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-slate-900/90 backdrop-blur-2xl border border-slate-800 rounded-[32px] p-6 flex items-center gap-8 shadow-2xl z-20"
            >
              <div className="flex flex-col gap-4 border-r border-slate-800 pr-8">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest">Transform</p>
                  <p className="text-[9px] text-slate-500 font-bold">L{activeLayer.id}</p>
                </div>
                <div className="flex gap-6">
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-[8px] text-slate-500 uppercase font-black tracking-wider">Scale</span>
                      <span className="text-[9px] text-blue-400 font-mono">{(activeLayer.scale || 1).toFixed(2)}x</span>
                    </div>
                    <input 
                      type="range" min="0.1" max="3" step="0.01" 
                      value={activeLayer.scale || 1} 
                      onChange={(e) => handleUpdateLayer(activeLayer.id, { scale: parseFloat(e.target.value) })}
                      className="w-32 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-[8px] text-slate-500 uppercase font-black tracking-wider">Rotation</span>
                      <span className="text-[9px] text-blue-400 font-mono">{activeLayer.rotation || 0}°</span>
                    </div>
                    <input 
                      type="range" min="0" max="360" 
                      value={activeLayer.rotation || 0} 
                      onChange={(e) => handleUpdateLayer(activeLayer.id, { rotation: parseInt(e.target.value) })}
                      className="w-32 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-[8px] text-slate-500 uppercase font-black tracking-wider">Color</span>
                      <span className="text-[9px] text-blue-400 font-mono">{activeLayer.color_hex || '#None'}</span>
                    </div>
                    <input 
                      type="color" 
                      value={activeLayer.color_hex || "#ffffff"} 
                      onChange={(e) => handleUpdateLayer(activeLayer.id, { color_hex: e.target.value })}
                      className="w-12 h-6 bg-transparent border-0 cursor-pointer"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-[8px] text-slate-500 uppercase font-black tracking-wider">Order</span>
                      <span className="text-[9px] text-blue-400 font-mono">{activeLayer.z_index || 0}</span>
                    </div>
                    <input 
                      type="number" 
                      value={activeLayer.z_index || 0} 
                      onChange={(e) => handleUpdateLayer(activeLayer.id, { z_index: parseInt(e.target.value) })}
                      className="w-16 bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-[10px] font-mono text-center focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-[8px] text-slate-500 uppercase font-black tracking-wider">Base Color</span>
                    </div>
                    <input 
                      type="color" 
                      value={activeProject?.base_color_hex || "#0f172a"} 
                      onChange={async (e) => {
                        const newColor = e.target.value;
                        setActiveProject(prev => ({ ...prev, base_color_hex: newColor }));
                        await api.patch(`${ENDPOINTS.VISUAL_PROJECTS}${activeProject.id}/`, { base_color_hex: newColor });
                      }}
                      className="w-12 h-6 bg-transparent border-0 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button 
                  onClick={() => handleUpdateLayer(activeLayer.id, { is_locked: !activeLayer.is_locked })}
                  className={`p-4 rounded-2xl transition-all ${activeLayer.is_locked ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'}`}
                  title={activeLayer.is_locked ? 'Unlock Layer' : 'Lock Layer'}
                >
                  {activeLayer.is_locked ? <FiLock size={18} /> : <FiUnlock size={18} />}
                </button>
                <button 
                  className="p-4 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white rounded-2xl transition-all" 
                  onClick={() => handleDeleteLayer(activeLayer.id)}
                  title="Remove Part"
                >
                  <FiTrash2 size={18} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// -- Helpers --
function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function fitImage(srcW, srcH, boxW, boxH) {
  const ratio = Math.min(boxW / srcW, boxH / srcH);
  const w = srcW * ratio;
  const h = srcH * ratio;
  return { w, h, x: (boxW - w) / 2, y: (boxH - h) / 2 };
}

function LoadingScreen() {
  return (
    <div className="h-[calc(100vh-80px)] w-full bg-slate-950 flex flex-col items-center justify-center gap-6 rounded-3xl border border-slate-800">
      <div className="relative">
        <div className="w-16 h-16 border-4 border-blue-600/20 rounded-full" />
        <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin absolute inset-0" />
      </div>
      <div className="text-center space-y-2">
        <p className="text-xs font-black uppercase tracking-[0.4em] text-white">Initializing Studio</p>
        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest animate-pulse">Loading Assets & Workspace</p>
      </div>
    </div>
  );
}
