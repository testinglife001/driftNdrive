import React, { useEffect, useRef, useState } from "react";
import EditorJS from "@editorjs/editorjs";
import Header from "@editorjs/header";
import List from "@editorjs/list";
import Checklist from "@editorjs/checklist";
import LinkTool from "@editorjs/link";
import ImageTool from "@editorjs/image";
import { ENDPOINTS } from "../../../api/endpoints";
const EditorJSNotes = ({ initialData, onSave, autosaveMs = 6000 }) => {
  const holderRef = useRef(null);
  const editorRef = useRef(null);
  const autosaveRef = useRef(null);
  const lastSavedRef = useRef("");
  const dirtyRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("Idle");

  useEffect(() => {
    if (!holderRef.current) return;

    const token = localStorage.getItem("access_token");
    const authHeader = token ? `Bearer ${token}` : "";

    const editor = new EditorJS({
      holder: holderRef.current,
      data: initialData || {},
      tools: {
        header: Header,
        list: List,
        checklist: Checklist,
        linkTool: {
          class: LinkTool,
          config: {
            endpoint: ENDPOINTS.SOCIAL_EDITORJS_LINK,
            headers: {
              ...(authHeader ? { Authorization: authHeader } : {}),
            },
          },
        },
        image: {
          class: ImageTool,
          config: {
            endpoints: {
              byFile: ENDPOINTS.SOCIAL_EDITORJS_IMAGE,
              byUrl: ENDPOINTS.SOCIAL_EDITORJS_IMAGE,
            },
            additionalRequestHeaders: {
              ...(authHeader ? { Authorization: authHeader } : {}),
            },
          },
        },
      },
      autofocus: true,
      onChange: () => {
        dirtyRef.current = true;
        setStatus("Unsaved changes");
      },
    });

    editorRef.current = editor;

    return () => {
      if (autosaveRef.current) {
        clearInterval(autosaveRef.current);
        autosaveRef.current = null;
      }
      if (editorRef.current && editorRef.current.destroy) {
        editorRef.current.destroy();
        editorRef.current = null;
      }
    };
  }, [initialData]);

  useEffect(() => {
    if (!editorRef.current) return;
    if (autosaveRef.current) clearInterval(autosaveRef.current);

    autosaveRef.current = setInterval(async () => {
      if (!dirtyRef.current || saving) return;
      try {
        const data = await editorRef.current.save();
        const serialized = JSON.stringify(data || {});
        if (serialized === lastSavedRef.current) {
          dirtyRef.current = false;
          setStatus("Saved");
          return;
        }
        setSaving(true);
        await onSave?.(data);
        lastSavedRef.current = serialized;
        dirtyRef.current = false;
        setStatus("Saved");
      } catch (err) {
        setStatus("Auto-save failed");
      } finally {
        setSaving(false);
      }
    }, autosaveMs);

    return () => {
      if (autosaveRef.current) {
        clearInterval(autosaveRef.current);
        autosaveRef.current = null;
      }
    };
  }, [autosaveMs, onSave, saving]);

  const handleSave = async () => {
    if (!editorRef.current) return;
    setSaving(true);
    try {
      const data = await editorRef.current.save();
      await onSave?.(data);
      lastSavedRef.current = JSON.stringify(data || {});
      dirtyRef.current = false;
      setStatus("Saved");
    } catch (err) {
      setStatus("Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="text-xs font-black uppercase tracking-widest text-gray-400">
          Notes Editor
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[10px] text-gray-500">{status}</span>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[10px] font-black uppercase tracking-widest disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
      <div className="prose max-w-none">
        <div ref={holderRef} />
      </div>
    </div>
  );
};

export default EditorJSNotes;
