import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Sparkles, 
  Image as ImageIcon, 
  Video, 
  Calendar, 
  Send, 
  Clock,
  CheckCircle2,
  AlertCircle,
  X,
  Plus,
  Copy,
  Wand2
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../ui/Card';
import Button from '../../ui/Button';
import Input from '../../ui/Input';
import Select from '../../ui/Select';
import Badge from '../../ui/Badge';
import socialApi from '../../../api/socialApi';
import accountsApi from '../../../api/accountsApi';
import { useForm } from 'react-hook-form';
import JoditEditor from 'jodit-react';
import 'jodit/es2015/jodit.min.css';
import EditorJSNotes from '../notes/EditorJSNotes';
import { generateVariationsLocal, hasSpintax } from '../../../utils/spintax';
import { useAuth } from '../../../context/AuthContext';
import { cn } from '../../../utils/cn';

export default function SocialPostEditor({ initialData, onSuccess }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [workspaces, setWorkspaces] = useState([]);
  const [members, setMembers] = useState([]);
  const [captionHtml, setCaptionHtml] = useState(initialData?.caption || "");
  const [notesData, setNotesData] = useState(initialData?.notes || {});
  const [timeSlotsOverride, setTimeSlotsOverride] = useState(
    Array.isArray(initialData?.time_slots_override) ? initialData.time_slots_override.join(", ") : ""
  );
  const [timeSlotsError, setTimeSlotsError] = useState("");
  const [comments, setComments] = useState([]);
  const [revisions, setRevisions] = useState([]);
  const [newComment, setNewComment] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGeneratingVariations, setIsGeneratingVariations] = useState(false);
  const [variations, setVariations] = useState([]);
  const [variationError, setVariationError] = useState("");
  const [savingVariation, setSavingVariation] = useState(false);
  const [selectedVariation, setSelectedVariation] = useState("");
  const [templateSource, setTemplateSource] = useState(initialData?.caption_template || "");
  const [platformVariants, setPlatformVariants] = useState(initialData?.platform_variants || {});
  const [contentType, setContentType] = useState("single-image");
  const [generatedContent, setGeneratedContent] = useState([]);
  const [contentWarnings, setContentWarnings] = useState([]);
  const [aiKeywords, setAiKeywords] = useState([]);
  const [aiHashtags, setAiHashtags] = useState([]);
  const [bestTime, setBestTime] = useState({ best_slot: "20:00", top_slots: [], source: "fallback" });
  const [attachments, setAttachments] = useState(initialData?.media_details || []);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [autosaveStatus, setAutosaveStatus] = useState("");
  const [draftId, setDraftId] = useState(initialData?.id || null);
  const [presences, setPresences] = useState([]);
  const [lastEditAt, setLastEditAt] = useState(initialData?.last_edit_at || null);
  const [liveSyncStatus, setLiveSyncStatus] = useState("");
  const [cursorMarkers, setCursorMarkers] = useState([]);
  const [selectionHighlights, setSelectionHighlights] = useState([]);
  const [tooltip, setTooltip] = useState({ visible: false, text: "", color: "#111827", x: 0, y: 0 });
  const [tooltipDelayMs, setTooltipDelayMs] = useState(() => {
    const stored = user?.ui_preferences?.tooltip_delay_ms;
    return typeof stored === "number" ? stored : 1000;
  });
  const [tooltipFadeMs, setTooltipFadeMs] = useState(() => {
    const stored = user?.ui_preferences?.tooltip_fade_ms;
    return typeof stored === "number" ? stored : 150;
  });
  const autoVariationRef = useRef(false);
  const autosaveTimerRef = useRef(null);
  const presenceTimerRef = useRef(null);
  const pollTimerRef = useRef(null);
  const wsRef = useRef(null);
  const wsReconnectTimerRef = useRef(null);
  const wsReconnectAttemptRef = useRef(0);
  const wsShouldReconnectRef = useRef(true);
  const lastEditAtRef = useRef(initialData?.last_edit_at || null);
  const editorRef = useRef(null);
  const tooltipTimerRef = useRef(null);
  const prefsSaveTimerRef = useRef(null);
  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm({
    defaultValues: initialData || {
      status: 'draft',
      scheduled_at: ''
    }
  });

  const captionValue = watch('caption');
  const titleValue = watch('title');
  const workspaceValue = watch('workspace');
  const accountValue = watch('account');
  const postId = initialData?.id || draftId;
  const currentUserId = user?.id || user?.user_id;
  const colorPalette = ["#2563eb", "#7c3aed", "#db2777", "#16a34a", "#ea580c", "#0ea5e9"];

  const getCaretRect = (root, offset) => {
    if (!root) return null;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let current = walker.nextNode();
    let count = 0;
    while (current) {
      const nextCount = count + current.textContent.length;
      if (offset <= nextCount) {
        const range = document.createRange();
        const localOffset = Math.max(0, offset - count);
        range.setStart(current, Math.min(localOffset, current.textContent.length));
        range.setEnd(current, Math.min(localOffset, current.textContent.length));
        const rects = range.getClientRects();
        if (rects.length) return rects[0];
        return range.getBoundingClientRect();
      }
      count = nextCount;
      current = walker.nextNode();
    }
    return null;
  };

  const getRangeRects = (root, start, end) => {
    if (!root || start === end) return [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let current = walker.nextNode();
    let count = 0;
    const range = document.createRange();
    let hasStart = false;
    let hasEnd = false;
    while (current) {
      const nextCount = count + current.textContent.length;
      if (!hasStart && start <= nextCount) {
        range.setStart(current, Math.max(0, start - count));
        hasStart = true;
      }
      if (!hasEnd && end <= nextCount) {
        range.setEnd(current, Math.max(0, end - count));
        hasEnd = true;
        break;
      }
      count = nextCount;
      current = walker.nextNode();
    }
    if (!hasStart) return [];
    if (!hasEnd) range.setEnd(range.endContainer, range.endContainer.length || 0);
    return Array.from(range.getClientRects());
  };

  const computeOffsetFromRange = (root, range, fromStart = true) => {
    if (!root) return 0;
    const temp = range.cloneRange();
    temp.selectNodeContents(root);
    if (fromStart) {
      temp.setEnd(range.startContainer, range.startOffset);
    } else {
      temp.setEnd(range.endContainer, range.endOffset);
    }
    return temp.toString().length;
  };

  useEffect(() => {
    lastEditAtRef.current = lastEditAt;
  }, [lastEditAt]);

  const buildCursorMarkers = () => {
    const editorInstance = editorRef.current?.editor;
    const editorRoot = editorInstance?.editor;
    if (!editorRoot) return [];
    const editorRect = editorRoot.getBoundingClientRect();
    return (presences || [])
      .filter((p) => String(p.user) !== String(currentUserId))
      .map((p, idx) => {
        const rect = getCaretRect(editorRoot, Number(p.cursor_position || 0));
        if (!rect) return null;
        return {
          id: p.id || `${p.user}-${idx}`,
          user: p.user,
          user_email: p.user_email,
          color: colorPalette[idx % colorPalette.length],
          top: rect.top - editorRect.top + editorRoot.scrollTop,
          left: rect.left - editorRect.left,
        };
      })
      .filter(Boolean);
  };

  const buildSelectionHighlights = () => {
    const editorInstance = editorRef.current?.editor;
    const editorRoot = editorInstance?.editor;
    if (!editorRoot) return [];
    const editorRect = editorRoot.getBoundingClientRect();
    const highlights = [];
    (presences || [])
      .filter((p) => String(p.user) !== String(currentUserId))
      .forEach((p, idx) => {
        const ranges = Array.isArray(p.selection_ranges) && p.selection_ranges.length
          ? p.selection_ranges
          : [{ start: p.selection_start, end: p.selection_end }];
        ranges.forEach((range, rangeIdx) => {
          const start = Number(range.start || 0);
          const end = Number(range.end || 0);
          if (start === end) return;
          const rects = getRangeRects(editorRoot, Math.min(start, end), Math.max(start, end));
          rects.forEach((rect, rectIdx) => {
            highlights.push({
              id: `${p.id}-${rangeIdx}-${rectIdx}`,
              color: colorPalette[idx % colorPalette.length],
              top: rect.top - editorRect.top + editorRoot.scrollTop,
              left: rect.left - editorRect.left,
              width: rect.width,
              height: rect.height || 14,
              user_email: p.user_email,
            });
          });
        });
      });
    return highlights;
  };

  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

  const handleTooltipMove = (event, label, color) => {
    if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current);
    const editorInstance = editorRef.current?.editor;
    const editorRoot = editorInstance?.editor;
    if (!editorRoot) return;
    const rect = editorRoot.getBoundingClientRect();
    const padding = 8;
    const maxX = rect.width - padding;
    const maxY = rect.height - padding;
    const x = clamp(event.clientX - rect.left + editorRoot.scrollLeft, padding, maxX);
    const y = clamp(event.clientY - rect.top + editorRoot.scrollTop, padding, maxY);
    setTooltip({ visible: true, text: label, color, x, y });
  };

  const hideTooltip = () => {
    if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current);
    tooltipTimerRef.current = setTimeout(() => {
      setTooltip((prev) => ({ ...prev, visible: false }));
    }, tooltipDelayMs);
  };

  useEffect(() => {
    if (Number.isNaN(tooltipDelayMs) || tooltipDelayMs < 0) return;
    if (prefsSaveTimerRef.current) clearTimeout(prefsSaveTimerRef.current);
    prefsSaveTimerRef.current = setTimeout(async () => {
      try {
        const existing = user?.ui_preferences || {};
        await accountsApi.updateProfile({
          ui_preferences: { ...existing, tooltip_delay_ms: tooltipDelayMs },
        });
      } catch {
        // ignore
      }
    }, 500);
  }, [tooltipDelayMs]);

  useEffect(() => {
    if (Number.isNaN(tooltipFadeMs) || tooltipFadeMs < 0) return;
    if (prefsSaveTimerRef.current) clearTimeout(prefsSaveTimerRef.current);
    prefsSaveTimerRef.current = setTimeout(async () => {
      try {
        const existing = user?.ui_preferences || {};
        await accountsApi.updateProfile({
          ui_preferences: { ...existing, tooltip_fade_ms: tooltipFadeMs },
        });
      } catch {
        // ignore
      }
    }, 500);
  }, [tooltipFadeMs]);

  const stripHtml = (html) => {
    if (!html) return "";
    const div = document.createElement("div");
    div.innerHTML = html;
    return (div.textContent || div.innerText || "").trim();
  };

  useEffect(() => {
    fetchAccounts();
    fetchWorkspaces();
  }, []);

  useEffect(() => {
    refreshBestTime(workspaceValue, accountValue);
  }, [workspaceValue, accountValue]);

  useEffect(() => {
    if (initialData?.id) {
      fetchComments(initialData.id);
      fetchRevisions(initialData.id);
    }
  }, [initialData?.id]);

  useEffect(() => {
    if (initialData?.caption && captionHtml !== initialData.caption) {
      setCaptionHtml(initialData.caption);
    }
    if (initialData?.caption_template && templateSource !== initialData.caption_template) {
      setTemplateSource(initialData.caption_template);
    }
    if (initialData?.notes) {
      setNotesData(initialData.notes);
    }
    if (Array.isArray(initialData?.time_slots_override)) {
      setTimeSlotsOverride(initialData.time_slots_override.join(", "));
    }
    if (initialData?.assigned_to) {
      setValue('assigned_to', initialData.assigned_to);
    }
    if (initialData?.platform_variants) {
      setPlatformVariants(initialData.platform_variants);
    }
    if (initialData?.id) {
      setDraftId(initialData.id);
    }
    if (initialData?.content_type) {
      setContentType(initialData.content_type);
    }
    if (initialData?.generated_assets) {
      setGeneratedContent(initialData.generated_assets);
    }
    if (initialData?.media_details) {
      setAttachments(initialData.media_details);
    }
    if (initialData?.workspace) {
      setValue('workspace', initialData.workspace);
      fetchMembers(initialData.workspace);
    }
  }, [initialData, setValue]);

  useEffect(() => {
    if (!postId) return;
    const poll = async () => {
      try {
        const postRes = await socialApi.getPost(postId);
        const serverPost = postRes.data;
        const serverEditAt = serverPost?.last_edit_at || null;
        if (serverEditAt && serverEditAt !== lastEditAtRef.current && serverPost?.last_edit_by !== currentUserId) {
          setLiveSyncStatus("Synced remote updates");
          setLastEditAt(serverEditAt);
          if (serverPost.title) setValue("title", serverPost.title);
          if (serverPost.caption) {
            setCaptionHtml(serverPost.caption);
            setValue("caption", serverPost.caption);
          }
          if (serverPost.platform_variants) setPlatformVariants(serverPost.platform_variants);
          if (serverPost.content_type) setContentType(serverPost.content_type);
          if (serverPost.generated_assets) setGeneratedContent(serverPost.generated_assets);
          if (serverPost.notes) setNotesData(serverPost.notes);
        }
      } catch {
        // ignore polling errors
      }
    };
    pollTimerRef.current = setInterval(poll, 8000);
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [postId, currentUserId, setValue]);

  useEffect(() => {
    if (!postId) return;
    wsShouldReconnectRef.current = true;
    const token = localStorage.getItem("access_token");
    const host = import.meta.env.VITE_WS_BASE_URL || `${window.location.hostname}:8000`;
    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    const wsUrl = `${protocol}://${host}/ws/social/posts/${postId}/?token=${token || ""}`;

    const connect = () => {
      if (!wsShouldReconnectRef.current) return;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        wsReconnectAttemptRef.current = 0;
        setLiveSyncStatus("Realtime connected");
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "presence_list") {
            setPresences(msg.data || []);
          }
          if (msg.type === "presence_update") {
            setPresences((prev) => {
              const next = prev.filter((p) => p.user !== msg.data.user);
              if (msg.data.event === "leave") return next;
              return [...next, msg.data];
            });
          }
          if (msg.type === "post_updated") {
            const serverPost = msg.data || {};
            const serverEditAt = serverPost?.last_edit_at || null;
            if (serverEditAt && serverEditAt !== lastEditAtRef.current && serverPost?.last_edit_by !== currentUserId) {
              setLiveSyncStatus("Live update received");
              setLastEditAt(serverEditAt);
              if (serverPost.title) setValue("title", serverPost.title);
              if (serverPost.caption) {
                setCaptionHtml(serverPost.caption);
                setValue("caption", serverPost.caption);
              }
              if (serverPost.platform_variants) setPlatformVariants(serverPost.platform_variants);
              if (serverPost.content_type) setContentType(serverPost.content_type);
              if (serverPost.generated_assets) setGeneratedContent(serverPost.generated_assets);
              if (serverPost.notes) setNotesData(serverPost.notes);
            }
          }
        } catch {
          // ignore
        }
      };

      ws.onclose = () => {
        wsRef.current = null;
        if (!wsShouldReconnectRef.current) return;
        const attempt = Math.min(wsReconnectAttemptRef.current + 1, 6);
        wsReconnectAttemptRef.current = attempt;
        const delay = Math.min(800 * (2 ** attempt), 12000);
        setLiveSyncStatus(`Realtime reconnecting in ${Math.round(delay / 1000)}s`);
        if (wsReconnectTimerRef.current) clearTimeout(wsReconnectTimerRef.current);
        wsReconnectTimerRef.current = setTimeout(connect, delay);
      };
    };

    connect();
    return () => {
      wsShouldReconnectRef.current = false;
      if (wsReconnectTimerRef.current) clearTimeout(wsReconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [postId, currentUserId, setValue]);

  useEffect(() => {
    if (initialData?.id) return;
    const saved = localStorage.getItem("social_draft_local");
    if (!saved) return;
    try {
      const parsed = JSON.parse(saved);
      if (parsed.title) setValue("title", parsed.title);
      if (parsed.workspace) setValue("workspace", parsed.workspace);
      if (parsed.account) setValue("account", parsed.account);
      if (parsed.caption) {
        setCaptionHtml(parsed.caption);
        setValue("caption", parsed.caption);
      }
    } catch {
      // ignore
    }
  }, [initialData?.id, setValue]);

  useEffect(() => {
    if (autoVariationRef.current) return;
    const base = stripHtml(captionHtml);
    if (!base) return;
    autoVariationRef.current = true;
    handleGenerateVariations(true);
  }, [captionHtml]);

  const normalizeList = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.results)) return payload.results;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.data?.results)) return payload.data.results;
    return [];
  };

  const fetchAccounts = async () => {
    try {
      const res = await socialApi.getAccounts();
      setAccounts(normalizeList(res.data));
    } catch (error) {
      console.error("Error fetching accounts:", error);
      setAccounts([]);
    }
  };

  const fetchWorkspaces = async () => {
    try {
      const res = await socialApi.getWorkspaces();
      setWorkspaces(normalizeList(res.data));
    } catch (error) {
      console.error("Error fetching workspaces:", error);
      setWorkspaces([]);
    }
  };

  const fetchMembers = async (workspaceId) => {
    if (!workspaceId) return;
    try {
      const res = await socialApi.getWorkspaceMembers(workspaceId);
      setMembers(normalizeList(res.data));
    } catch (error) {
      console.error("Error fetching team members:", error);
      setMembers([]);
    }
  };

  const refreshBestTime = async (workspaceId, accountId) => {
    try {
      const res = await socialApi.getAutomationBestTime({
        workspace: workspaceId || undefined,
        account: accountId || undefined,
        days: 60,
      });
      setBestTime(res.data || { best_slot: "20:00", top_slots: [], source: "fallback" });
    } catch {
      setBestTime({ best_slot: "20:00", top_slots: [], source: "fallback" });
    }
  };

  const fetchComments = async (postId) => {
    try {
      const res = await socialApi.getPostComments({ post: postId });
      setComments(normalizeList(res.data));
    } catch (error) {
      console.error("Error fetching comments:", error);
      setComments([]);
    }
  };

  const fetchRevisions = async (postId) => {
    try {
      const res = await socialApi.getPostRevisions({ post: postId });
      setRevisions(normalizeList(res.data));
    } catch (error) {
      console.error("Error fetching revisions:", error);
      setRevisions([]);
    }
  };

  const handleGenerateAI = async () => {
    const title = watch('title');
    if (!title) return alert("Please enter a title first for better AI results.");
    
    try {
      setIsGenerating(true);
      const res = await socialApi.getAutomationAiRecommendations({
        title,
        caption: stripHtml(captionHtml),
        workspace: watch('workspace') || undefined,
        account: watch('account') || undefined,
      });
      const data = res?.data || {};
      const next = data.suggested_caption || "";
      if (next) {
        setCaptionHtml(next);
        setValue('caption', next);
      }
      setAiKeywords(Array.isArray(data.keywords) ? data.keywords : []);
      setAiHashtags(Array.isArray(data.hashtags) ? data.hashtags : []);
      if (data.schedule) {
        setBestTime(data.schedule);
      }
    } catch (error) {
      console.error("AI generation failed:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  const isValidSlot = (val) => /^([01]\d|2[0-3]):[0-5]\d$/.test(val);

  const validateSlotsInput = (input) => {
    if (!input.trim()) {
      setTimeSlotsError("");
      return true;
    }
    const raw = input.split(",").map((s) => s.trim()).filter(Boolean);
    const invalid = raw.filter((s) => !isValidSlot(s));
    if (invalid.length) {
      setTimeSlotsError(`Invalid slot(s): ${invalid.join(", ")}`);
      return false;
    }
    setTimeSlotsError("");
    return true;
  };

  const handleGenerateVariations = async (silent = false, preferServer = false) => {
    const base = stripHtml(captionHtml);
    if (!base) {
      if (!silent) setVariationError("Please add a caption first.");
      return;
    }
    try {
      setIsGeneratingVariations(true);
      if (!silent) setVariationError("");
      setTemplateSource(base);
      if (initialData?.id && (preferServer || !silent)) {
        const res = await socialApi.generateVariations(initialData.id, {
          caption: base,
          count: 5,
        });
        setVariations(res.data?.variations || []);
      } else {
        const local = generateVariationsLocal(base, 5);
        if (!hasSpintax(base) && local.length <= 1) {
          if (!silent) {
            setVariationError("Add Spintax like {Best|Great|Amazing} for multiple variations.");
          }
        }
        setVariations(local);
      }
    } catch (error) {
      console.error("Variation generation failed:", error);
      if (!silent) setVariationError("Failed to generate variations.");
    } finally {
      setIsGeneratingVariations(false);
    }
  };

  const detectMediaType = (file) => {
    if (!file || !file.type) return "image";
    if (file.type.startsWith("video")) return "video";
    if (file.type.startsWith("image")) return "image";
    return "file";
  };

  const handleMediaUpload = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    if (!postId) {
      setMediaError("Save the post first to attach media.");
      return;
    }
    setMediaError("");
    setMediaUploading(true);
    try {
      const uploads = await Promise.all(
        files.map((file, index) => {
          const form = new FormData();
          form.append("file", file);
          form.append("post", postId);
          form.append("media_type", detectMediaType(file));
          form.append("order", attachments.length + index);
          return socialApi.uploadPostMedia(form);
        })
      );
      const next = uploads.map((res) => res.data).filter(Boolean);
      setAttachments((prev) => [...prev, ...next]);
    } catch (error) {
      console.error("Media upload failed:", error);
      setMediaError("Failed to upload media.");
    } finally {
      setMediaUploading(false);
      event.target.value = "";
    }
  };

  const handleDeleteMedia = async (mediaId) => {
    if (!mediaId) return;
    try {
      await socialApi.deletePostMedia(mediaId);
      setAttachments((prev) => prev.filter((m) => m.id !== mediaId));
    } catch (error) {
      console.error("Media delete failed:", error);
    }
  };

  const handleCopyVariation = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch (error) {
      console.error("Copy failed:", error);
    }
  };

  const handleApplyVariation = (text) => {
    setCaptionHtml(text);
    setValue('caption', text);
    setSelectedVariation(text);
  };

  const contentTypes = [
    "single-image",
    "multi-image",
    "carousel",
    "slideshow",
    "banner",
    "story",
    "reel",
    "short-video",
    "video",
    "ads",
    "marketing",
    "marketplace",
  ];

  const handleGenerateContent = async () => {
    const postId = initialData?.id || draftId;
    if (!postId) return alert("Save a draft first.");
    try {
      const res = await socialApi.generateContent(postId, { content_type: contentType });
      setGeneratedContent(res.data?.generated_assets || []);
    } catch (err) {
      console.error("Generate content failed", err);
    }
  };

  const handleValidateContent = async () => {
    const postId = initialData?.id || draftId;
    if (!postId) return;
    const res = await socialApi.validateContent(postId);
    setContentWarnings(res.data?.warnings || []);
  };

  const accountsList = Array.isArray(accounts) ? accounts : [];
  const workspacesList = Array.isArray(workspaces) ? workspaces : [];
  const membersList = Array.isArray(members) ? members : [];

  const availablePlatforms = useMemo(() => {
    const map = new Map();
    accountsList.forEach((acc) => {
      const code = (acc.platform_code || acc.platform_name || "").toLowerCase();
      if (!code) return;
      map.set(code, { code, name: acc.platform_name || acc.platform_code || code });
    });
    return Array.from(map.values());
  }, [accountsList]);

  const updateVariant = (code, field, value) => {
    setPlatformVariants((prev) => ({
      ...prev,
      [code]: { ...(prev[code] || {}), [field]: value },
    }));
  };

  const handleSaveSelectedVariation = async () => {
    if (!selectedVariation) {
      setVariationError("Select a variation first.");
      return;
    }
    if (!initialData?.id) {
      setVariationError("Save the post first to store variations.");
      return;
    }
    try {
      setSavingVariation(true);
      await socialApi.updatePost(initialData.id, {
        caption: selectedVariation,
        caption_template: hasSpintax(templateSource) ? templateSource : (initialData?.caption_template || null),
      });
      setCaptionHtml(selectedVariation);
      setValue('caption', selectedVariation);
    } catch (error) {
      console.error("Failed to save variation:", error);
      setVariationError("Failed to save variation.");
    } finally {
      setSavingVariation(false);
    }
  };

  const validateDraft = () => {
    const warnings = [];
    if (!titleValue) warnings.push("Title is required.");
    if (!workspaceValue) warnings.push("Workspace is required.");
    if (!accountValue) warnings.push("Account is required.");
    if (!captionHtml) warnings.push("Caption is required.");
    if (captionHtml && stripHtml(captionHtml).length < 40) warnings.push("Caption is too short.");
    return warnings;
  };

  useEffect(() => {
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(async () => {
      const warnings = validateDraft();
      if (warnings.length) {
        setAutosaveStatus("Draft saved locally");
        localStorage.setItem(
          "social_draft_local",
          JSON.stringify({
            title: titleValue,
            caption: captionHtml,
            workspace: workspaceValue,
            account: accountValue,
          })
        );
        return;
      }
      const payload = {
        title: titleValue,
        caption: captionHtml,
        workspace: workspaceValue,
        account: accountValue,
        status: "draft",
        content_type: contentType,
        caption_template: hasSpintax(templateSource) ? templateSource : null,
        notes: notesData,
        time_slots_override: timeSlotsOverride.split(",").map((s) => s.trim()).filter(Boolean),
        platform_variants: platformVariants,
        generated_assets: generatedContent,
      };
      try {
        if (!draftId) {
          const res = await socialApi.createPost(payload);
          setDraftId(res.data.id);
          setAutosaveStatus("Draft created");
        } else {
          await socialApi.updatePost(draftId, payload);
          setAutosaveStatus("Draft autosaved");
        }
        setLastEditAt(new Date().toISOString());
      } catch {
        setAutosaveStatus("Autosave failed");
      }
    }, 1200);
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [titleValue, captionHtml, workspaceValue, accountValue, notesData, platformVariants, timeSlotsOverride]);

  useEffect(() => {
    if (!postId) return;
    if (presenceTimerRef.current) clearTimeout(presenceTimerRef.current);
    presenceTimerRef.current = setTimeout(async () => {
      try {
        const editorInstance = editorRef.current?.editor;
        const editorRoot = editorInstance?.editor;
        let cursor_position = stripHtml(captionHtml).length;
        let selection_start = cursor_position;
        let selection_end = cursor_position;
        let selection_ranges = [];
        if (editorRoot) {
          const selection = window.getSelection();
          if (selection && selection.rangeCount > 0) {
            for (let i = 0; i < selection.rangeCount; i += 1) {
              const range = selection.getRangeAt(i);
              if (!editorRoot.contains(range.startContainer)) continue;
              const start = computeOffsetFromRange(editorRoot, range, true);
              const end = computeOffsetFromRange(editorRoot, range, false);
              selection_ranges.push({ start, end });
            }
            if (selection_ranges.length) {
              selection_start = selection_ranges[0].start;
              selection_end = selection_ranges[selection_ranges.length - 1].end;
              cursor_position = selection_end;
            }
          }
        }
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: "cursor", cursor_position, selection_start, selection_end, selection_ranges }));
        } else {
          await socialApi.updatePostPresence(postId, { cursor_position, selection_start, selection_end, selection_ranges });
        }
      } catch {
        // ignore
      }
    }, 600);
    return () => {
      if (presenceTimerRef.current) clearTimeout(presenceTimerRef.current);
    };
  }, [captionHtml, postId]);

  useEffect(() => {
    const markers = buildCursorMarkers();
    const selections = buildSelectionHighlights();
    setCursorMarkers(markers);
    setSelectionHighlights(selections);
  }, [presences, captionHtml]);

  useEffect(() => {
    return () => {
      if (postId) socialApi.leavePostPresence(postId);
    };
  }, [postId]);

  const onSubmit = async (data) => {
    try {
      if (!validateSlotsInput(timeSlotsOverride)) {
        alert("Fix time slot format before saving.");
        return;
      }
      const parsedSlots = timeSlotsOverride
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const normalizedStatus = data.status || "draft";
      const payload = {
        ...data,
        workspace: data.workspace ? Number(data.workspace) : undefined,
        account: data.account ? Number(data.account) : undefined,
        assigned_to: data.assigned_to ? Number(data.assigned_to) : null,
        status: normalizedStatus,
        scheduled_at: normalizedStatus === "scheduled" && data.scheduled_at ? data.scheduled_at : null,
        caption: captionHtml,
        caption_template: hasSpintax(templateSource) ? templateSource : (data.caption_template || null),
        notes: notesData,
        time_slots_override: parsedSlots,
        content_type: contentType,
        platform_variants: platformVariants,
        generated_assets: generatedContent,
      };
      const postId = initialData?.id || draftId;
      if (postId) {
        await socialApi.updatePost(postId, payload);
      } else {
        await socialApi.createPost(payload);
      }
      if (onSuccess) onSuccess();
    } catch (error) {
      console.error("Error saving post:", error);
      const detail = error?.response?.data ? JSON.stringify(error.response.data) : "Failed to save post. Please check your data.";
      alert(detail);
    }
  };

  const handleWorkspaceChange = (e) => {
    const value = e.target.value;
    setValue('workspace', value);
    fetchMembers(value);
    refreshBestTime(value, watch('account'));
  };

  const handleAccountChange = (e) => {
    const value = e.target.value;
    setValue('account', value);
    refreshBestTime(watch('workspace'), value);
  };

  const handleAddComment = async () => {
    if (!initialData?.id || !newComment.trim()) return;
    try {
      await socialApi.createPostComment({
        post: initialData.id,
        body: newComment.trim(),
      });
      setNewComment("");
      fetchComments(initialData.id);
    } catch (error) {
      alert("Failed to add comment.");
    }
  };

  const joditConfig = useMemo(() => ({
    readonly: false,
    minHeight: 200,
    toolbarAdaptive: false,
    buttons: [
      "bold", "italic", "underline", "strikethrough", "|",
      "ul", "ol", "|",
      "link", "image", "|",
      "align", "undo", "redo"
    ]
  }), []);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-3 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Post Content</CardTitle>
              <CardDescription>Compose your social media message</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <Input 
                data-tour="social-post-title"
                label="Post Title (Internal Reference)" 
                placeholder="e.g. Toyota Harrier 2021 Arrival"
                error={errors.title?.message}
                {...register('title', { required: 'Title is required' })}
              />

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">
                    Caption
                  </label>
                  <Button 
                    type="button"
                    variant="ghost" 
                    size="sm" 
                    className="text-blue-600 h-6 gap-1 px-2"
                    data-tour="social-ai-generate"
                    onClick={handleGenerateAI}
                    isLoading={isGenerating}
                  >
                    <Sparkles size={12} />
                    AI Generate
                  </Button>
                </div>
                <div className="rounded-lg border border-gray-100 bg-white">
                  <div className="relative">
                    <JoditEditor
                      ref={editorRef}
                      value={captionHtml}
                      config={joditConfig}
                      onBlur={(value) => {
                        setCaptionHtml(value);
                        setValue('caption', value);
                      }}
                    />
                    {selectionHighlights.map((h) => (
                      <div
                        key={h.id}
                        className="absolute z-[5] rounded group"
                        style={{
                          top: h.top,
                          left: h.left,
                          width: h.width,
                          height: h.height,
                          backgroundColor: h.color,
                          opacity: 0.18,
                        }}
                        onMouseMove={(e) => handleTooltipMove(e, h.user_email || "Editor", h.color)}
                        onMouseLeave={hideTooltip}
                      >
                      </div>
                    ))}
                    {tooltip.visible && (
                      <div
                        className="absolute z-20 pointer-events-none"
                        style={{ top: tooltip.y + 12, left: tooltip.x + 12 }}
                      >
                        <span
                          className="px-2 py-0.5 rounded-full text-[9px] font-black text-white shadow transition-opacity"
                          style={{ backgroundColor: tooltip.color, transitionDuration: `${tooltipFadeMs}ms` }}
                        >
                          {tooltip.text}
                        </span>
                      </div>
                    )}
                    {cursorMarkers.map((m) => (
                      <div
                        key={m.id}
                        className="absolute z-10"
                        style={{ top: m.top, left: m.left }}
                      >
                        <div className="h-5 w-0.5" style={{ backgroundColor: m.color }} />
                        <div
                          className="mt-1 px-2 py-0.5 rounded text-[9px] font-black text-white"
                          style={{ backgroundColor: m.color }}
                        >
                          {m.user_email || `User ${m.user}`}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex justify-end">
                   <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">
                     {captionValue?.length || 0} characters
                   </span>
                </div>
                {liveSyncStatus && (
                  <div className="text-[10px] font-black uppercase tracking-widest text-emerald-600">
                    {liveSyncStatus}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-[11px] font-black text-gray-900 uppercase tracking-widest">
                      Spintax Variations
                    </h4>
                    <p className="text-[10px] text-gray-500">
                      Generate 5 unique captions to avoid duplicates.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleGenerateVariations}
                    isLoading={isGeneratingVariations}
                    className="gap-2"
                  >
                    <Wand2 size={14} />
                    Preview 5
                  </Button>
                </div>

                {variationError && (
                  <div className="text-[10px] font-bold text-red-600">{variationError}</div>
                )}

                {variations.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="gap-2 text-gray-600"
                        onClick={() => handleGenerateVariations(false, true)}
                        isLoading={isGeneratingVariations}
                      >
                        <Wand2 size={12} />
                        Refresh
                      </Button>
                    </div>
                    {selectedVariation && (
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="gap-2"
                          onClick={handleSaveSelectedVariation}
                          isLoading={savingVariation}
                        >
                          Save Selected Variation
                        </Button>
                      </div>
                    )}
                    {variations.map((v, idx) => (
                      <div key={`${v}-${idx}`} className="p-3 rounded-lg bg-white border border-gray-100">
                        <div className="text-sm text-gray-800">{v}</div>
                        <div className="flex gap-2 mt-3">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="gap-2 text-gray-600"
                            onClick={() => handleCopyVariation(v)}
                          >
                            <Copy size={12} />
                            Copy
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            className="gap-2"
                            onClick={() => handleApplyVariation(v)}
                          >
                            Apply to Caption
                          </Button>
                          <Button
                            type="button"
                            variant={selectedVariation === v ? "default" : "ghost"}
                            size="sm"
                            className="gap-2"
                            onClick={() => {
                              const ok = window.confirm("Use this variation? Click OK to select it.");
                              if (ok) {
                                setSelectedVariation(v);
                              }
                            }}
                          >
                            {selectedVariation === v ? "Selected" : "Select"}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-gray-100 bg-white p-4 space-y-3" data-tour="social-platform-variants">
                <div>
                  <h4 className="text-[11px] font-black text-gray-900 uppercase tracking-widest">
                    Cross-Platform Variants
                  </h4>
                  <p className="text-[10px] text-gray-500">
                    Override captions per platform for enterprise publishing.
                  </p>
                </div>

                {availablePlatforms.length === 0 ? (
                  <div className="text-[10px] text-gray-400">Connect an account to enable variants.</div>
                ) : (
                  <div className="space-y-3">
                    {availablePlatforms.map((p) => (
                      <div key={p.code} className="rounded-xl border border-gray-100 p-3">
                        <div className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                          {p.name}
                        </div>
                        <textarea
                          rows={3}
                          value={platformVariants?.[p.code]?.caption || ""}
                          onChange={(e) => updateVariant(p.code, "caption", e.target.value)}
                          placeholder={`Caption override for ${p.name}`}
                          className="mt-2 w-full rounded-lg border border-gray-100 bg-gray-50/50 px-3 py-2 text-sm"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-[11px] font-black text-gray-900 uppercase tracking-widest">
                      Content Generator
                    </h4>
                    <p className="text-[10px] text-gray-500">
                      Generate content variations for different formats.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" variant="secondary" size="sm" onClick={handleGenerateContent}>
                      Generate
                    </Button>
                    <Button type="button" variant="secondary" size="sm" onClick={handleValidateContent}>
                      Validate
                    </Button>
                  </div>
                </div>
                <select
                  value={contentType}
                  onChange={(e) => setContentType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                >
                  {contentTypes.map((t) => (
                    <option key={t} value={t}>
                      {t.replace("-", " ")}
                    </option>
                  ))}
                </select>
                {contentWarnings.length > 0 && (
                  <div className="text-[10px] font-bold text-amber-700">
                    {contentWarnings.map((w, idx) => (
                      <div key={idx}>{w}</div>
                    ))}
                  </div>
                )}

                {generatedContent.length > 0 && (
                  <div className="space-y-2">
                    {generatedContent.map((g, idx) => (
                      <div key={`${g.label || g.type}-${idx}`} className="rounded-lg border border-gray-100 bg-white p-3">
                        <div className="text-[10px] font-black uppercase text-gray-500">{g.label || g.type}</div>
                        <input
                          value={g.url || ""}
                          onChange={(e) =>
                            setGeneratedContent((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, url: e.target.value } : item))
                            )
                          }
                          placeholder="Asset URL (image/video)"
                          className="mt-2 w-full rounded-lg border border-gray-100 bg-gray-50/50 px-3 py-2 text-sm"
                        />
                        <textarea
                          value={g.notes || ""}
                          onChange={(e) =>
                            setGeneratedContent((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, notes: e.target.value } : item))
                            )
                          }
                          placeholder="Notes"
                          className="mt-2 w-full rounded-lg border border-gray-100 bg-gray-50/50 px-3 py-2 text-sm"
                        />
                        <div className="mt-2 text-[10px] text-gray-400">
                          Add media assets (banner, carousel, slideshow, reel, story, video) later.
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">
                  Notes (EditorJS)
                </label>
                <EditorJSNotes
                  initialData={notesData}
                  onSave={async (data) => setNotesData(data)}
                  autosaveMs={5000}
                />
                {autosaveStatus && (
                  <div className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                    {autosaveStatus}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Media Attachments</CardTitle>
              <CardDescription>Upload photos or videos for your post</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <label className="aspect-square rounded-xl border-2 border-dashed border-gray-100 flex flex-col items-center justify-center gap-2 cursor-pointer hover:bg-gray-50 hover:border-blue-200 transition-all group">
                  <Plus size={20} className="text-gray-300 group-hover:text-blue-500" />
                  <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Add Media</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,video/*"
                    onChange={handleMediaUpload}
                    className="hidden"
                  />
                </label>
                {mediaUploading && <div className="text-[10px] text-gray-500">Uploading...</div>}
                {mediaError && <div className="text-[10px] text-red-600">{mediaError}</div>}
                {attachments.length === 0 && (
                  <div className="text-[10px] text-gray-500">No media attached yet.</div>
                )}
                {attachments.length > 0 && (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {attachments.map((item) => (
                      <div key={item.id} className="rounded-xl border border-gray-100 p-2 space-y-2">
                        <div className="text-[10px] font-black uppercase text-gray-500">
                          {item.media_type || "media"}
                        </div>
                        <div className="text-[11px] text-gray-700 break-all">
                          {item.file || item.media_url || "media attached"}
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleDeleteMedia(item.id)}
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Publishing Settings</CardTitle>
              <CardDescription>Choose platform and schedule</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="rounded-xl border border-gray-100 bg-gray-50 p-3 space-y-2">
                <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Tooltip Preferences</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <label className="text-xs text-gray-600 flex items-center gap-2">
                    <span>Hide delay (ms)</span>
                    <input
                      type="number"
                      min="0"
                      value={tooltipDelayMs}
                      onChange={(e) => setTooltipDelayMs(Number(e.target.value))}
                      className="w-24 rounded-lg border border-gray-200 px-2 py-1 text-xs"
                    />
                  </label>
                  <label className="text-xs text-gray-600 flex items-center gap-2">
                    <span>Fade duration (ms)</span>
                    <input
                      type="number"
                      min="0"
                      value={tooltipFadeMs}
                      onChange={(e) => setTooltipFadeMs(Number(e.target.value))}
                      className="w-24 rounded-lg border border-gray-200 px-2 py-1 text-xs"
                    />
                  </label>
                </div>
              </div>
              <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
                <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Live Editors</div>
                {presences.length === 0 && (
                  <div className="text-xs text-gray-500 mt-1">No active editors.</div>
                )}
                {presences.length > 0 && (
                  <div className="mt-2 space-y-1 text-xs text-gray-600">
                    {presences.map((p) => (
                      <div key={p.id} className="flex items-center justify-between">
                        <span className="font-semibold">{p.user_email || `User #${p.user}`}</span>
                        <span className="text-[10px] text-gray-400">Cursor {p.cursor_position}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <Select 
                label="Workspace" 
                error={errors.workspace?.message}
                {...register('workspace', { required: 'Select a workspace' })}
                onChange={handleWorkspaceChange}
              >
                <option value="">Select Workspace</option>
                {workspacesList.map(ws => (
                  <option key={ws.id} value={ws.id}>
                    {ws.name}
                  </option>
                ))}
              </Select>

              <Select 
                label="Target Account" 
                error={errors.account?.message}
                {...register('account', { required: 'Select an account' })}
                onChange={handleAccountChange}
              >
                <option value="">Select Account</option>
                {accountsList.map(acc => (
                  <option key={acc.id} value={acc.id}>
                    {acc.username} ({acc.platform_name})
                  </option>
                ))}
              </Select>

              <Select
                label="Assigned To"
                data-tour="social-assign"
                {...register('assigned_to')}
              >
                <option value="">Unassigned</option>
                {membersList.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.user_email || `Member #${m.id}`} ({m.role})
                  </option>
                ))}
              </Select>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">
                  Time Slot Overrides (HH:MM, comma-separated)
                </label>
                <input
                  value={timeSlotsOverride}
                  onChange={(e) => {
                    const next = e.target.value;
                    setTimeSlotsOverride(next);
                    validateSlotsInput(next);
                  }}
                  placeholder="09:00, 12:00, 15:00"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                />
                {timeSlotsError && (
                  <div className="text-[10px] font-bold text-red-600 mt-1">{timeSlotsError}</div>
                )}
              </div>

              <div className="space-y-4">
                 <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Posting Schedule</p>
                 <div className="grid grid-cols-2 gap-2">
                    <button 
                      type="button"
                      onClick={() => setValue('status', 'draft')}
                      className={cn(
                        "p-3 rounded-xl border text-left transition-all",
                        watch('status') === 'draft' ? "bg-blue-50 border-blue-200 ring-2 ring-blue-500/10" : "bg-white border-gray-100"
                      )}
                    >
                       <Clock size={16} className={cn("mb-2", watch('status') === 'draft' ? "text-blue-600" : "text-gray-400")} />
                       <h5 className="text-[10px] font-black uppercase tracking-tight">Draft</h5>
                    </button>
                    <button 
                      type="button"
                      onClick={() => setValue('status', 'review')}
                      className={cn(
                        "p-3 rounded-xl border text-left transition-all",
                        watch('status') === 'review' ? "bg-purple-50 border-purple-200 ring-2 ring-purple-500/10" : "bg-white border-gray-100"
                      )}
                    >
                       <AlertCircle size={16} className={cn("mb-2", watch('status') === 'review' ? "text-purple-600" : "text-gray-400")} />
                       <h5 className="text-[10px] font-black uppercase tracking-tight">Review</h5>
                    </button>
                    <button 
                      type="button"
                      onClick={() => setValue('status', 'approved')}
                      className={cn(
                        "p-3 rounded-xl border text-left transition-all",
                        watch('status') === 'approved' ? "bg-emerald-50 border-emerald-200 ring-2 ring-emerald-500/10" : "bg-white border-gray-100"
                      )}
                    >
                       <CheckCircle2 size={16} className={cn("mb-2", watch('status') === 'approved' ? "text-emerald-600" : "text-gray-400")} />
                       <h5 className="text-[10px] font-black uppercase tracking-tight">Approved</h5>
                    </button>
                    <button 
                      type="button"
                      onClick={() => setValue('status', 'scheduled')}
                      className={cn(
                        "p-3 rounded-xl border text-left transition-all",
                        watch('status') === 'scheduled' ? "bg-amber-50 border-amber-200 ring-2 ring-amber-500/10" : "bg-white border-gray-100"
                      )}
                    >
                       <Calendar size={16} className={cn("mb-2", watch('status') === 'scheduled' ? "text-amber-500" : "text-gray-400")} />
                       <h5 className="text-[10px] font-black uppercase tracking-tight">Schedule</h5>
                    </button>
                  </div>
              </div>

              {watch('status') === 'scheduled' && (
                <div className="animate-in slide-in-from-top-2 duration-300">
                  <Input 
                    label="Scheduled Time" 
                    type="datetime-local" 
                    {...register('scheduled_at', { required: watch('status') === 'scheduled' })}
                  />
                </div>
              )}
            </CardContent>
            <CardFooter>
              <div className="flex flex-col gap-2">
                <Button type="submit" className="w-full h-11 gap-2" data-tour="social-save-post">
                   <Send size={16} />
                   {watch('status') === 'scheduled' ? 'Schedule Post' : 'Save as Draft'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full h-11"
                  onClick={() => {
                    const postId = initialData?.id || draftId;
                    if (postId) navigate(`/dashboard/social/posts/${postId}/preview`);
                  }}
                >
                   Preview Post
                </Button>
              </div>
            </CardFooter>
          </Card>

          <Card className="bg-gray-50 border-gray-100 border-dashed">
            <CardContent className="p-4 flex items-start gap-3">
              <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                 <Clock size={16} />
              </div>
              <div>
                <h6 className="text-[10px] font-black uppercase tracking-tight text-gray-900">Best Time to Post</h6>
                <p className="text-[10px] text-gray-500 font-medium leading-relaxed mt-1">
                   Recommended slot: <span className="text-blue-600 font-bold">{bestTime?.best_slot || "20:00"}</span>{" "}
                   ({bestTime?.source === "engagement_metrics" ? "from engagement history" : "fallback default"}).
                </p>
                {Array.isArray(bestTime?.top_slots) && bestTime.top_slots.length > 0 && (
                  <div className="text-[10px] text-gray-500 mt-1">
                    Top slots: {bestTime.top_slots.slice(0, 3).map((s) => s.slot).join(", ")}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {(aiKeywords.length > 0 || aiHashtags.length > 0) && (
            <Card>
              <CardHeader>
                <CardTitle>AI Recommendations</CardTitle>
                <CardDescription>Keywords and hashtags based on current draft</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {aiKeywords.length > 0 && (
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Keywords</div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {aiKeywords.slice(0, 10).map((k) => (
                        <Badge key={k} variant="secondary">{k}</Badge>
                      ))}
                    </div>
                  </div>
                )}
                {aiHashtags.length > 0 && (
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Hashtags</div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {aiHashtags.slice(0, 10).map((h) => (
                        <Badge key={h}>{h}</Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {initialData?.id && (
            <Card>
              <CardHeader>
                <CardTitle>Comments</CardTitle>
                <CardDescription>Team feedback & approvals</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {comments.length === 0 && (
                    <div className="text-[11px] text-gray-500">No comments yet.</div>
                  )}
                  {comments.map((c) => (
                    <div key={c.id} className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                      <div className="text-[10px] font-black text-gray-500 uppercase">
                        {c.author_email || "User"}
                      </div>
                      <div className="text-sm text-gray-800 mt-1">{c.body}</div>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Add a comment..."
                    className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-sm"
                  />
                  <Button type="button" onClick={handleAddComment}>
                    Send
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {initialData?.id && (
            <Card>
              <CardHeader>
                <CardTitle>Revision History</CardTitle>
                <CardDescription>Recent changes</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 max-h-64 overflow-y-auto">
                {revisions.length === 0 && (
                  <div className="text-[11px] text-gray-500">No revisions yet.</div>
                )}
                {revisions.map((r) => (
                  <div key={r.id} className="p-3 rounded-xl border border-gray-100">
                    <div className="text-[10px] font-black uppercase text-gray-500">
                      {r.change_type} • {new Date(r.created_at).toLocaleString()}
                    </div>
                    <pre className="text-[10px] text-gray-700 whitespace-pre-wrap mt-2">
                      {JSON.stringify(r.snapshot, null, 2)}
                    </pre>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </form>
  );
}
