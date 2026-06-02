import React, { useEffect, useMemo, useRef, useState } from "react";
import toast, { Toaster } from "react-hot-toast";
import api from "../../../api/axios";
import { ENDPOINTS } from "../../../api/endpoints";

const cloneLayers = (layers) => layers.map((layer) => ({ ...layer }));
const LAYER_BASE_SIZE = 180;
const HISTORY_BATCH_MS = 350;

const inferLayerType = (template) => {
  const modName = (template.modification_name || "").toLowerCase();
  const anchor = (template.anchor_key || "").toLowerCase();
  if (modName.includes("spoiler")) return "spoiler";
  if (modName.includes("body kit")) return "body_kit";
  if (modName.includes("rim")) return "rim";
  if (modName.includes("wheel")) return "wheel";
  if (modName.includes("interior") || anchor.includes("seat") || anchor.includes("dashboard")) return "interior";
  if (modName.includes("paint") || modName.includes("wrap") || template.asset_type === "color_mask") return "paint";
  if (modName.includes("dent")) return "dent";
  if (modName.includes("exhaust") || modName.includes("lighting")) return "exterior";
  return "sticker";
};

export default function VisualStudio({ carId, initialImageUrl, onClose }) {
  const [projects, setProjects] = useState([]);
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [layers, setLayers] = useState([]);
  const [assetTemplates, setAssetTemplates] = useState([]);
  const [anchorPresets, setAnchorPresets] = useState({});
  const [selectedLayerId, setSelectedLayerId] = useState(null);
  const [snapshots, setSnapshots] = useState([]);
  const [exportsList, setExportsList] = useState([]);
  const [snapshotDiffs, setSnapshotDiffs] = useState({});
  const [baseColorHex, setBaseColorHex] = useState("#ffffff");
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const canvasRef = useRef(null);
  const activeActionRef = useRef(null);
  const historyBatchRef = useRef({ timer: null, active: false });

  const selectedLayer = useMemo(
    () => layers.find((layer) => layer.id === selectedLayerId) || null,
    [layers, selectedLayerId]
  );
  const activeProject = useMemo(
    () => projects.find((project) => project.id === activeProjectId) || null,
    [projects, activeProjectId]
  );
  const availableTemplates = useMemo(() => {
    const view = activeProject?.view_type || "side";
    return assetTemplates.filter((tpl) => tpl.default_view === view || !tpl.default_view);
  }, [assetTemplates, activeProject]);
  const groupedTemplates = useMemo(() => {
    const grouped = {};
    for (const tpl of availableTemplates) {
      const category = tpl.category_name || "Uncategorized";
      const modification = tpl.modification_name || "General";
      if (!grouped[category]) grouped[category] = {};
      if (!grouped[category][modification]) grouped[category][modification] = [];
      grouped[category][modification].push(tpl);
    }
    return grouped;
  }, [availableTemplates]);

  const pushHistory = (snapshot) => {
    setHistory((prev) => [...prev.slice(-29), cloneLayers(snapshot)]);
    setRedoStack([]);
  };

  const beginHistoryBatch = () => {
    if (!historyBatchRef.current.active) {
      pushHistory(layers);
      historyBatchRef.current.active = true;
    }
    if (historyBatchRef.current.timer) {
      clearTimeout(historyBatchRef.current.timer);
    }
    historyBatchRef.current.timer = setTimeout(() => {
      historyBatchRef.current.active = false;
      historyBatchRef.current.timer = null;
    }, HISTORY_BATCH_MS);
  };

  const clampLayerPosition = (layer, xPos, yPos) => {
    if (!canvasRef.current) {
      return { x: Math.round(xPos), y: Math.round(yPos) };
    }
    const rect = canvasRef.current.getBoundingClientRect();
    const halfW = (LAYER_BASE_SIZE * (layer.scale || 1)) / 2;
    const halfH = (LAYER_BASE_SIZE * (layer.scale || 1)) / 2;
    const maxX = Math.max(0, rect.width / 2 - halfW);
    const maxY = Math.max(0, rect.height / 2 - halfH);
    return {
      x: Math.round(Math.max(-maxX, Math.min(maxX, xPos))),
      y: Math.round(Math.max(-maxY, Math.min(maxY, yPos))),
    };
  };

  const loadProjects = async () => {
    const res = await api.get(ENDPOINTS.VISUAL_PROJECTS, { params: { car: carId } });
    const list = res.data?.results || res.data || [];
    setProjects(list);
    if (list.length > 0) {
      setActiveProjectId((prev) => prev || list[0].id);
      setBaseColorHex(list[0].base_color_hex || "#ffffff");
    }
    return list;
  };

  const loadLayers = async (projectId) => {
    if (!projectId) return;
    const res = await api.get(ENDPOINTS.VISUAL_MODS, { params: { car: carId, project: projectId } });
    const list = (res.data?.results || res.data || []).sort((a, b) => a.z_index - b.z_index);
    setLayers(list);
    setSelectedLayerId(list[0]?.id || null);
    setHistory([]);
    setRedoStack([]);
  };

  const loadSnapshots = async (projectId) => {
    if (!projectId) return;
    const res = await api.get(ENDPOINTS.VISUAL_PROJECT_SNAPSHOTS, { params: { project: projectId } });
    setSnapshots(res.data?.results || res.data || []);
  };

  const loadExports = async (projectId) => {
    if (!projectId) return;
    const res = await api.get(ENDPOINTS.VISUAL_PROJECT_EXPORTS, { params: { project: projectId } });
    setExportsList(res.data?.results || res.data || []);
  };

  useEffect(() => {
    (async () => {
      try {
        const list = await loadProjects();
        if (list[0]) await loadLayers(list[0].id);
      } catch {
        toast.error("Failed to load visual studio data.");
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carId]);

  useEffect(() => {
    if (!activeProjectId) return;
    const project = projects.find((p) => p.id === activeProjectId);
    setBaseColorHex(project?.base_color_hex || "#ffffff");
    loadLayers(activeProjectId);
    loadSnapshots(activeProjectId);
    loadExports(activeProjectId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProjectId]);

  useEffect(() => {
    (async () => {
      try {
        const templatesRes = await api.get(ENDPOINTS.MOD_ASSET_TEMPLATES, { params: { active: 1 } });
        const anchorsRes = await api.get(ENDPOINTS.VISUAL_ANCHOR_PRESETS);
        
        const templates = templatesRes.data?.results || templatesRes.data || [];
        setAssetTemplates(templates);
        setAnchorPresets(anchorsRes.data || {});

        // Preload assets
        templates.forEach((tpl) => {
          const url = tpl.resolved_asset_url || tpl.image_url;
          if (url) {
            const img = new Image();
            img.src = url;
          }
        });
      } catch {
        toast.error("Failed to load asset library.");
      }
    })();
  }, []);

  const createProject = async () => {
    try {
      const name = `Build ${projects.length + 1}`;
      const res = await api.post(ENDPOINTS.VISUAL_PROJECTS, {
        car: Number(carId),
        name,
        view_type: "side",
        status: "draft",
        base_color_hex: "#ffffff",
      });
      const next = [res.data, ...projects];
      setProjects(next);
      setActiveProjectId(res.data.id);
      setLayers([]);
      setSelectedLayerId(null);
      toast.success("New visual build created.");
    } catch {
      toast.error("Failed to create project.");
    }
  };

  const saveProjectColor = async (color) => {
    if (!activeProjectId) return;
    try {
      await api.patch(`${ENDPOINTS.VISUAL_PROJECTS}${activeProjectId}/`, { base_color_hex: color });
    } catch {
      toast.error("Failed to save base color.");
    }
  };

  const createSnapshot = async () => {
    if (!activeProjectId) return;
    try {
      await api.post(ENDPOINTS.VISUAL_PROJECT_SNAPSHOTS, {
        project: activeProjectId,
        name: `Snapshot ${new Date().toLocaleString()}`,
      });
      await loadSnapshots(activeProjectId);
      toast.success("Snapshot saved.");
    } catch {
      toast.error("Failed to save snapshot.");
    }
  };

  const restoreSnapshot = async (snapshotId) => {
    if (!activeProjectId) return;
    try {
      const diffRes = await api.get(`${ENDPOINTS.VISUAL_PROJECT_SNAPSHOTS}${snapshotId}/diff/`);
      const d = diffRes.data || {};
      const proceed = window.confirm(
        `Restore snapshot?\n\nCurrent layers: ${d.project_layer_count ?? "-"}\nSnapshot layers: ${d.snapshot_layer_count ?? "-"}\nAdded: ${d.added ?? 0}\nRemoved: ${d.removed ?? 0}\nChanged: ${d.changed ?? 0}`
      );
      if (!proceed) return;
      const restoreRes = await api.post(`${ENDPOINTS.VISUAL_PROJECT_SNAPSHOTS}${snapshotId}/restore/`);
      await loadLayers(activeProjectId);
      await loadProjects();
      await loadSnapshots(activeProjectId);
      const s = restoreRes.data?.summary;
      if (s) {
        toast.success(`Restored (${s.before_layer_count} -> ${s.after_layer_count} layers).`);
      } else {
        toast.success("Snapshot restored.");
      }
    } catch {
      toast.error("Failed to restore snapshot.");
    }
  };

  const previewSnapshotDiff = async (snapshotId) => {
    try {
      const res = await api.get(`${ENDPOINTS.VISUAL_PROJECT_SNAPSHOTS}${snapshotId}/diff/`);
      setSnapshotDiffs((prev) => ({ ...prev, [snapshotId]: res.data || {} }));
    } catch {
      toast.error("Failed to load snapshot diff.");
    }
  };

  const exportCurrentView = async () => {
    if (!canvasRef.current || !activeProjectId) return;
    setLoading(true); // Indicate processing
    try {
      const frame = canvasRef.current.getBoundingClientRect();
      const exportCanvas = document.createElement("canvas");
      exportCanvas.width = frame.width;
      exportCanvas.height = frame.height;
      const ctx = exportCanvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable");

      const loadImage = (src) =>
        new Promise((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => resolve(img);
          img.onerror = () => {
            console.error("Failed to load image:", src);
            reject(new Error("Failed to load image"));
          };
          img.src = src;
        });

      // Draw base car
      const base = await loadImage(initialImageUrl);
      ctx.drawImage(base, 0, 0, exportCanvas.width, exportCanvas.height);

      // Apply base color overlay
      ctx.fillStyle = baseColorHex;
      ctx.globalAlpha = 0.2;
      ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
      ctx.globalAlpha = 1.0;

      // Draw active layers
      const visibleLayers = layers.filter((l) => l.is_visible !== false).sort((a, b) => a.z_index - b.z_index);
      for (const layer of visibleLayers) {
        if (!layer.asset_url) continue;
        const img = await loadImage(layer.asset_url);
        ctx.save();
        ctx.translate(exportCanvas.width / 2 + layer.x_pos, exportCanvas.height / 2 + layer.y_pos);
        ctx.rotate((layer.rotation * Math.PI) / 180);
        ctx.scale(layer.scale, layer.scale);
        ctx.drawImage(img, -LAYER_BASE_SIZE / 2, -LAYER_BASE_SIZE / 2, LAYER_BASE_SIZE, LAYER_BASE_SIZE * (img.height / img.width));
        ctx.restore();
      }

      // Convert to blob and upload
      const blob = await new Promise((resolve) => exportCanvas.toBlob(resolve, "image/png"));
      const form = new FormData();
      form.append("project", String(activeProjectId));
      form.append("image_file", blob, `export-${Date.now()}.png`);
      form.append("download_name", `car-mod-${carId}.png`);
      
      await api.post(ENDPOINTS.VISUAL_PROJECT_EXPORTS, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      
      await loadExports(activeProjectId);
      toast.success("Successfully exported modification preview!");
    } catch (err) {
      console.error(err);
      toast.error("Export failed. Ensure all assets are loaded.");
    } finally {
      setLoading(false);
    }
  };

  const addLayer = async (assetTemplate) => {
    if (!activeProjectId) {
      toast.error("Create a build first.");
      return;
    }
    try {
      pushHistory(layers);
      const viewType = activeProject?.view_type || "side";
      const anchor = anchorPresets?.[viewType]?.[assetTemplate.anchor_key] || null;
      const defaultX = assetTemplate.default_x || anchor?.x || 0;
      const defaultY = assetTemplate.default_y || anchor?.y || 0;
      const defaultScale = assetTemplate.default_scale || anchor?.scale || 1;
      const payload = {
        car: Number(carId),
        project: activeProjectId,
        asset_type: inferLayerType(assetTemplate),
        asset_url: assetTemplate.resolved_asset_url || assetTemplate.image_url,
        x_pos: defaultX,
        y_pos: defaultY,
        scale: defaultScale,
        rotation: assetTemplate.default_rotation || 0,
        z_index: assetTemplate.default_z_index ?? layers.length,
        is_visible: true,
        is_locked: false,
      };
      const res = await api.post(ENDPOINTS.VISUAL_MODS, payload);
      const next = [...layers, res.data].sort((a, b) => a.z_index - b.z_index);
      setLayers(next);
      setSelectedLayerId(res.data.id);
    } catch {
      toast.error("Failed to add layer.");
    }
  };

  const persistLayer = async (id, patch) => {
    try {
      const res = await api.patch(`${ENDPOINTS.VISUAL_MODS}${id}/`, patch);
      setLayers((prev) => prev.map((layer) => (layer.id === id ? res.data : layer)));
    } catch {
      toast.error("Failed to save layer changes.");
    }
  };

  const updateLayerLocal = (id, patch) => {
    setLayers((prev) => prev.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)));
  };

  const deleteLayer = async (id) => {
    try {
      pushHistory(layers);
      await api.delete(`${ENDPOINTS.VISUAL_MODS}${id}/`);
      const next = layers.filter((layer) => layer.id !== id);
      setLayers(next);
      setSelectedLayerId(next[0]?.id || null);
    } catch {
      toast.error("Failed to delete layer.");
    }
  };

  const applyZReorder = async (updatedLayers) => {
    setLayers(updatedLayers);
    try {
      await Promise.all(
        updatedLayers.map((layer) =>
          api.patch(`${ENDPOINTS.VISUAL_MODS}${layer.id}/`, { z_index: layer.z_index })
        )
      );
    } catch {
      toast.error("Failed to update layer order.");
    }
  };

  const moveLayerZ = (direction) => {
    if (!selectedLayer) return;
    const sorted = [...layers].sort((a, b) => a.z_index - b.z_index);
    const idx = sorted.findIndex((layer) => layer.id === selectedLayer.id);
    if (idx === -1) return;
    const swapWith = direction === "up" ? idx + 1 : idx - 1;
    if (swapWith < 0 || swapWith >= sorted.length) return;
    pushHistory(layers);
    const a = sorted[idx];
    const b = sorted[swapWith];
    const aZ = a.z_index;
    a.z_index = b.z_index;
    b.z_index = aZ;
    applyZReorder(sorted.sort((x, y) => x.z_index - y.z_index));
  };

  const syncSnapshot = async (snapshot) => {
    try {
      await Promise.all(
        snapshot.map((layer) =>
          api.patch(`${ENDPOINTS.VISUAL_MODS}${layer.id}/`, {
            x_pos: layer.x_pos,
            y_pos: layer.y_pos,
            scale: layer.scale,
            rotation: layer.rotation,
            z_index: layer.z_index,
            is_visible: layer.is_visible,
            is_locked: layer.is_locked,
          })
        )
      );
    } catch {
      toast.error("Failed to sync history snapshot.");
    }
  };

  const undo = async () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, cloneLayers(layers)]);
    setLayers(cloneLayers(previous));
    await syncSnapshot(previous);
  };

  const redo = async () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setHistory((prev) => [...prev, cloneLayers(layers)]);
    setLayers(cloneLayers(next));
    await syncSnapshot(next);
  };

  const startAction = (e, layer, mode) => {
    e.stopPropagation();
    e.preventDefault();
    if (!canvasRef.current || layer.is_locked) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const pointerX = e.clientX - rect.left;
    const pointerY = e.clientY - rect.top;
    const centerX = rect.width / 2 + layer.x_pos;
    const centerY = rect.height / 2 + layer.y_pos;
    pushHistory(layers);
    activeActionRef.current = {
      mode,
      layerId: layer.id,
      startPointerX: pointerX,
      startPointerY: pointerY,
      startX: layer.x_pos,
      startY: layer.y_pos,
      startScale: layer.scale,
      startRotation: layer.rotation,
      centerX,
      centerY,
      startDistance: Math.hypot(pointerX - centerX, pointerY - centerY),
      startAngle: Math.atan2(pointerY - centerY, pointerX - centerX),
    };
  };

  useEffect(() => {
    const onMove = (e) => {
      const action = activeActionRef.current;
      if (!action || !canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      if (action.mode === "drag") {
        const dx = px - action.startPointerX;
        const dy = py - action.startPointerY;
        const layer = layers.find((item) => item.id === action.layerId);
        if (!layer) return;
        const bounded = clampLayerPosition(layer, action.startX + dx, action.startY + dy);
        updateLayerLocal(action.layerId, {
          x_pos: bounded.x,
          y_pos: bounded.y,
        });
      } else if (action.mode === "scale") {
        const dist = Math.hypot(px - action.centerX, py - action.centerY);
        const ratio = action.startDistance ? dist / action.startDistance : 1;
        const nextScale = Math.max(0.2, Math.min(4, Number((action.startScale * ratio).toFixed(2))));
        updateLayerLocal(action.layerId, { scale: nextScale });
      } else if (action.mode === "rotate") {
        const angle = Math.atan2(py - action.centerY, px - action.centerX);
        const delta = ((angle - action.startAngle) * 180) / Math.PI;
        const nextRotation = Math.round(action.startRotation + delta);
        updateLayerLocal(action.layerId, { rotation: nextRotation });
      }
    };

    const onUp = async () => {
      const action = activeActionRef.current;
      if (!action) return;
      const layer = layers.find((item) => item.id === action.layerId);
      activeActionRef.current = null;
      if (!layer) return;
      await persistLayer(layer.id, {
        x_pos: layer.x_pos,
        y_pos: layer.y_pos,
        scale: layer.scale,
        rotation: layer.rotation,
      });
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [layers]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!selectedLayer) return;
      if (selectedLayer.is_locked) return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.isContentEditable) return;

      let dx = 0;
      let dy = 0;
      if (e.key === "ArrowLeft") dx = -1;
      if (e.key === "ArrowRight") dx = 1;
      if (e.key === "ArrowUp") dy = -1;
      if (e.key === "ArrowDown") dy = 1;
      if (dx === 0 && dy === 0) return;
      e.preventDefault();

      const step = e.shiftKey ? 10 : 1;
      beginHistoryBatch();
      const bounded = clampLayerPosition(
        selectedLayer,
        selectedLayer.x_pos + dx * step,
        selectedLayer.y_pos + dy * step
      );
      updateLayerLocal(selectedLayer.id, { x_pos: bounded.x, y_pos: bounded.y });
      persistLayer(selectedLayer.id, { x_pos: bounded.x, y_pos: bounded.y });
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedLayer, layers]);

  // Performance monitor
  useEffect(() => {
    const startTime = performance.now();
    return () => {
      const endTime = performance.now();
      if (endTime - startTime > 100) {
        console.log(`[Perf] Component render/update took: ${(endTime - startTime).toFixed(2)}ms`);
      }
    };
  });

  if (loading) {
    return <div className="p-6 text-sm text-gray-500">Loading visual studio...</div>;
  }

  return (
    <div className="bg-white rounded-2xl shadow-2xl h-[90vh] flex flex-col overflow-hidden">
      <Toaster position="top-right" />
      <div className="p-4 border-b flex items-center justify-between">
        <h3 className="text-lg font-black">Visual Studio (Phase 1 + 2)</h3>
        <div className="flex items-center gap-2">
          <button onClick={undo} disabled={history.length === 0} className="px-3 py-2 rounded-lg bg-gray-100 text-xs font-bold disabled:opacity-50">
            Undo
          </button>
          <button onClick={redo} disabled={redoStack.length === 0} className="px-3 py-2 rounded-lg bg-gray-100 text-xs font-bold disabled:opacity-50">
            Redo
          </button>
          <button onClick={createProject} className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold">
            New Build
          </button>
          <button onClick={createSnapshot} className="px-3 py-2 rounded-lg bg-amber-100 text-amber-800 text-xs font-bold">
            Save Snapshot
          </button>
          <button onClick={exportCurrentView} className="px-3 py-2 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-bold">
            Export PNG
          </button>
          <button onClick={onClose} className="px-3 py-2 rounded-lg bg-gray-100 text-xs font-bold">
            Close
          </button>
        </div>
      </div>

      <div className="grid grid-cols-12 flex-1 min-h-0">
        <div className="col-span-3 border-r p-4 overflow-auto">
          <p className="text-xs font-bold mb-2">Builds</p>
          <div className="space-y-2">
            {projects.map((project) => (
              <button
                key={project.id}
                onClick={() => setActiveProjectId(project.id)}
                className={`w-full text-left p-2 rounded-lg text-sm ${
                  activeProjectId === project.id ? "bg-indigo-100 text-indigo-700" : "bg-gray-50"
                }`}
              >
                {project.name}
              </button>
            ))}
          </div>
          <hr className="my-4" />
          <p className="text-xs font-bold mb-2">Snapshots</p>
          <div className="space-y-2 mb-4">
            {snapshots.length === 0 && <p className="text-xs text-gray-500">No snapshots yet.</p>}
            {snapshots.slice(0, 8).map((snap) => (
              <div key={snap.id} className="rounded-lg bg-amber-50 p-2">
                <p className="text-xs font-semibold text-amber-900">{snap.name}</p>
                <p className="text-[10px] text-amber-700">Layers: {snap.layer_count ?? "-"}</p>
                {snapshotDiffs[snap.id] && (
                  <p className="text-[10px] text-amber-700">
                    +{snapshotDiffs[snap.id].added || 0} / -{snapshotDiffs[snap.id].removed || 0} / ~{snapshotDiffs[snap.id].changed || 0}
                  </p>
                )}
                <div className="mt-1 flex gap-1">
                  <button
                    onClick={() => previewSnapshotDiff(snap.id)}
                    className="px-2 py-1 rounded bg-amber-100 text-[10px] font-bold hover:bg-amber-200"
                  >
                    Diff
                  </button>
                  <button
                    onClick={() => restoreSnapshot(snap.id)}
                    className="px-2 py-1 rounded bg-amber-200 text-[10px] font-bold hover:bg-amber-300"
                  >
                    Restore
                  </button>
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs font-bold mb-2">Exports</p>
          <div className="space-y-2">
            {exportsList.length === 0 && <p className="text-xs text-gray-500">No exports yet.</p>}
            {exportsList.slice(0, 8).map((item) => (
              <a
                key={item.id}
                href={item.image_url}
                target="_blank"
                rel="noreferrer"
                download={item.download_name || `visual-export-${item.id}.png`}
                className="block p-2 rounded-lg bg-emerald-50 text-left text-xs hover:bg-emerald-100"
              >
                {item.download_name || `Export #${item.id}`}
              </a>
            ))}
          </div>
          <hr className="my-4" />
          <p className="text-xs font-bold mb-2">Assets</p>
          <div className="space-y-3">
            {Object.keys(groupedTemplates).length === 0 && (
              <p className="text-xs text-gray-500">No templates for this view type.</p>
            )}
            {Object.entries(groupedTemplates).map(([categoryName, mods]) => (
              <div key={categoryName} className="space-y-2">
                <p className="text-[10px] font-black uppercase tracking-wide text-indigo-600">{categoryName}</p>
                {Object.entries(mods).map(([modName, templates]) => (
                  <div key={`${categoryName}-${modName}`} className="space-y-1">
                    <p className="text-[10px] font-bold text-gray-600">{modName}</p>
                    {templates.map((asset) => (
                      <button
                        key={asset.id}
                        onClick={() => addLayer(asset)}
                        className="w-full p-2 rounded-lg bg-gray-50 text-left text-xs hover:bg-gray-100"
                      >
                        {asset.name}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="col-span-6 p-4 overflow-auto bg-gray-50">
          <div ref={canvasRef} className="relative mx-auto w-full max-w-3xl aspect-video rounded-xl overflow-hidden border bg-white">
            <img src={initialImageUrl} alt="Car" className="absolute inset-0 w-full h-full object-contain" />
            <div className="absolute inset-0" style={{ background: baseColorHex, mixBlendMode: "multiply", opacity: 0.15 }} />
            {layers
              .filter((layer) => layer.is_visible !== false)
              .slice()
              .sort((a, b) => a.z_index - b.z_index)
              .map((layer) => (
                <div
                  key={layer.id}
                  onMouseDown={(e) => startAction(e, layer, "drag")}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedLayerId(layer.id);
                  }}
                  className={`absolute ${layer.is_locked ? "cursor-not-allowed" : "cursor-move"}`}
                  style={{
                    left: `calc(50% + ${layer.x_pos}px)`,
                    top: `calc(50% + ${layer.y_pos}px)`,
                    transform: `translate(-50%, -50%) rotate(${layer.rotation}deg) scale(${layer.scale})`,
                    transformOrigin: "center center",
                    zIndex: layer.z_index,
                    width: LAYER_BASE_SIZE,
                    opacity: layer.is_locked ? 0.8 : 1,
                  }}
                >
                  <img
                    src={layer.asset_url}
                    alt={layer.asset_type}
                    className={`w-full object-contain select-none ${selectedLayerId === layer.id ? "ring-2 ring-indigo-500" : ""}`}
                    draggable={false}
                  />
                  {selectedLayerId === layer.id && !layer.is_locked && (
                    <>
                      <button
                        type="button"
                        onMouseDown={(e) => startAction(e, layer, "scale")}
                        className="absolute -right-2 -bottom-2 w-4 h-4 rounded-full bg-green-500 border border-white"
                        title="Resize"
                      />
                      <button
                        type="button"
                        onMouseDown={(e) => startAction(e, layer, "rotate")}
                        className="absolute left-1/2 -translate-x-1/2 -top-4 w-4 h-4 rounded-full bg-blue-500 border border-white"
                        title="Rotate"
                      />
                    </>
                  )}
                </div>
              ))}
          </div>
        </div>

        <div className="col-span-3 border-l p-4 overflow-auto">
          <p className="text-xs font-bold mb-2">Base Color</p>
          <input
            type="color"
            value={baseColorHex}
            onChange={(e) => {
              const color = e.target.value;
              setBaseColorHex(color);
              saveProjectColor(color);
            }}
            className="w-full h-10"
          />
          <hr className="my-4" />
          <p className="text-xs font-bold mb-2">Selected Layer</p>
          {!selectedLayer ? (
            <p className="text-xs text-gray-500">Select a layer to edit.</p>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    pushHistory(layers);
                    const next = !selectedLayer.is_visible;
                    updateLayerLocal(selectedLayer.id, { is_visible: next });
                    persistLayer(selectedLayer.id, { is_visible: next });
                  }}
                  className="px-2 py-2 rounded bg-gray-100 text-xs font-bold"
                >
                  {selectedLayer.is_visible ? "Hide" : "Show"}
                </button>
                <button
                  onClick={() => {
                    pushHistory(layers);
                    const next = !selectedLayer.is_locked;
                    updateLayerLocal(selectedLayer.id, { is_locked: next });
                    persistLayer(selectedLayer.id, { is_locked: next });
                  }}
                  className="px-2 py-2 rounded bg-gray-100 text-xs font-bold"
                >
                  {selectedLayer.is_locked ? "Unlock" : "Lock"}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => moveLayerZ("down")} className="px-2 py-2 rounded bg-gray-100 text-xs font-bold">
                  Send Back
                </button>
                <button onClick={() => moveLayerZ("up")} className="px-2 py-2 rounded bg-gray-100 text-xs font-bold">
                  Bring Front
                </button>
              </div>
              <label className="block text-xs">
                X Position
                <input
                  type="number"
                  value={selectedLayer.x_pos}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    const bounded = clampLayerPosition(selectedLayer, val, selectedLayer.y_pos);
                    updateLayerLocal(selectedLayer.id, { x_pos: bounded.x });
                    persistLayer(selectedLayer.id, { x_pos: bounded.x });
                  }}
                  className="w-full mt-1 border rounded px-2 py-1"
                />
              </label>
              <label className="block text-xs">
                Y Position
                <input
                  type="number"
                  value={selectedLayer.y_pos}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    const bounded = clampLayerPosition(selectedLayer, selectedLayer.x_pos, val);
                    updateLayerLocal(selectedLayer.id, { y_pos: bounded.y });
                    persistLayer(selectedLayer.id, { y_pos: bounded.y });
                  }}
                  className="w-full mt-1 border rounded px-2 py-1"
                />
              </label>
              <label className="block text-xs">
                Scale
                <input
                  type="number"
                  min="0.2"
                  max="4"
                  step="0.1"
                  value={selectedLayer.scale}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    updateLayerLocal(selectedLayer.id, { scale: val });
                    persistLayer(selectedLayer.id, { scale: val });
                  }}
                  className="w-full mt-1 border rounded px-2 py-1"
                />
              </label>
              <label className="block text-xs">
                Rotation
                <input
                  type="number"
                  min="-360"
                  max="360"
                  value={selectedLayer.rotation}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    updateLayerLocal(selectedLayer.id, { rotation: val });
                    persistLayer(selectedLayer.id, { rotation: val });
                  }}
                  className="w-full mt-1 border rounded px-2 py-1"
                />
              </label>
              <button
                onClick={() => deleteLayer(selectedLayer.id)}
                className="w-full px-3 py-2 rounded-lg bg-red-100 text-red-700 text-xs font-bold"
              >
                Delete Layer
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
