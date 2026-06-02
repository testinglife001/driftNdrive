import { useEffect, useMemo, useState } from "react";
import api from "../../api/axios";
import { appendIfPresent, getMissingRequired, isEmptyValue, parseListInput } from "../../utils/formUtils";

const normalizeDateInput = (value) => {
  if (!value) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 16);
  const str = String(value);
  if (str.includes("T")) return str.slice(0, 16);
  return str;
};

const buildOptionLabel = (item, labelKey) => {
  if (!item) return "";
  if (labelKey && item[labelKey] !== undefined) return String(item[labelKey]);
  if (item.name) return String(item.name);
  if (item.slug) return String(item.slug);
  if (item.title) return String(item.title);
  return `#${item.id || ""}`;
};

const normalizeList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.results)) return payload.data.results;
  return [];
};

export default function ModelAdmin({ title, endpoint, fields, listFields = [], idField = "id" }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({});
  const [selectedId, setSelectedId] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [optionMap, setOptionMap] = useState({});

  const editableFields = useMemo(() => fields.filter((f) => !f.readOnly), [fields]);
  const requiredFields = useMemo(() => fields.filter((f) => f.required).map((f) => f.name), [fields]);
  const itemsList = Array.isArray(items) ? items : (items ? [items] : []);

  const fetchItems = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get(endpoint);
      setItems(normalizeList(res.data));
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load items.");
    } finally {
      setLoading(false);
    }
  };

  const loadOptions = async () => {
    const optionFields = fields.filter((f) => f.optionsEndpoint);
    if (!optionFields.length) return;
    const nextMap = {};
    await Promise.all(
      optionFields.map(async (field) => {
        try {
          const res = await api.get(field.optionsEndpoint);
          const data = normalizeList(res.data);
          nextMap[field.name] = data.map((item) => ({
            value: item.id,
            label: buildOptionLabel(item, field.optionLabelKey),
          }));
        } catch (err) {
          nextMap[field.name] = [];
        }
      })
    );
    setOptionMap(nextMap);
  };

  useEffect(() => {
    fetchItems();
    loadOptions();
  }, [endpoint]);

  const resetForm = () => {
    const next = {};
    fields.forEach((field) => {
      if (field.type === "checkbox") next[field.name] = false;
      else if (field.type === "multiselect") next[field.name] = [];
      else next[field.name] = "";
    });
    setForm(next);
    setSelectedId(null);
  };

  useEffect(() => {
    resetForm();
  }, [endpoint]);

  const handleSelect = (item) => {
    const next = {};
    fields.forEach((field) => {
      const value = item[field.name];
      if (field.type === "multiselect") {
        next[field.name] = Array.isArray(value) ? value : [];
      } else if (field.type === "checkbox") {
        next[field.name] = Boolean(value);
      } else if (field.type === "datetime") {
        next[field.name] = normalizeDateInput(value);
      } else if (field.type === "json" && value && typeof value === "object") {
        next[field.name] = JSON.stringify(value, null, 2);
      } else {
        next[field.name] = value ?? "";
      }
    });
    setForm(next);
    setSelectedId(item[idField]);
  };

  const handleChange = (e, field) => {
    if (field.type === "checkbox") {
      setForm({ ...form, [field.name]: e.target.checked });
      return;
    }
    if (field.type === "file") {
      setForm({ ...form, [field.name]: e.target.files?.[0] || null });
      return;
    }
    if (field.type === "multiselect") {
      const selected = Array.from(e.target.selectedOptions).map((opt) => Number(opt.value));
      setForm({ ...form, [field.name]: selected });
      return;
    }
    setForm({ ...form, [field.name]: e.target.value });
  };

  const buildPayload = () => {
    const missing = getMissingRequired(form, requiredFields);
    if (missing.length) {
      setError(`Missing required fields: ${missing.join(", ")}`);
      return null;
    }

    const payload = { ...form };

    editableFields.forEach((field) => {
      if (field.type === "list") {
        const parsed = parseListInput(payload[field.name]);
        if (parsed.error) {
          setError(parsed.error);
          return;
        }
        payload[field.name] = parsed.value;
      }
      if (field.type === "json") {
        if (isEmptyValue(payload[field.name])) {
          payload[field.name] = null;
        } else {
          try {
            payload[field.name] = JSON.parse(payload[field.name]);
          } catch (err) {
            setError(`Invalid JSON for ${field.label || field.name}.`);
            return;
          }
        }
      }
    });

    const cleaned = {};
    editableFields.forEach((field) => {
      const value = payload[field.name];
      if (isEmptyValue(value)) return;
      cleaned[field.name] = value;
    });

    return cleaned;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const payload = buildPayload();
    if (!payload) return;

    const hasFile = editableFields.some((field) => field.type === "file" && payload[field.name]);
    setSaving(true);
    try {
      if (hasFile) {
        const formData = new FormData();
        editableFields.forEach((field) => {
          appendIfPresent(formData, field.name, payload[field.name]);
        });
        if (selectedId) {
          await api.put(`${endpoint}${selectedId}/`, formData, {
            headers: { "Content-Type": "multipart/form-data" },
          });
        } else {
          await api.post(endpoint, formData, {
            headers: { "Content-Type": "multipart/form-data" },
          });
        }
      } else {
        if (selectedId) {
          await api.put(`${endpoint}${selectedId}/`, payload);
        } else {
          await api.post(endpoint, payload);
        }
      }
      await fetchItems();
      resetForm();
    } catch (err) {
      setError(err.response?.data ? JSON.stringify(err.response.data) : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this item?")) return;
    setSaving(true);
    setError("");
    try {
      await api.delete(`${endpoint}${id}/`);
      await fetchItems();
      resetForm();
    } catch (err) {
      setError(err.response?.data ? JSON.stringify(err.response.data) : "Delete failed.");
    } finally {
      setSaving(false);
    }
  };

  const listColumns = listFields.length ? listFields : fields.slice(0, 4).map((f) => f.name);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-slate-100 uppercase tracking-widest">{title}</h2>
          <p className="text-[10px] text-slate-400 uppercase tracking-[0.25em]">Admin CRUD</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={resetForm}
            className="px-4 py-2 rounded-xl bg-white/5 text-[10px] uppercase tracking-widest text-slate-200"
          >
            New
          </button>
          <button
            type="button"
            onClick={fetchItems}
            className="px-4 py-2 rounded-xl bg-white/5 text-[10px] uppercase tracking-widest text-slate-200"
          >
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="bg-red-500/10 border border-red-500/30 text-red-200 text-xs p-3 rounded-xl">{error}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-slate-900/60 border border-white/5 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between">
            <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400">Records</p>
            {loading && <span className="text-[10px] text-slate-500">Loading...</span>}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/5 text-slate-400 uppercase text-[10px] tracking-widest">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  {listColumns.map((col) => (
                    <th key={col} className="px-4 py-3">{col}</th>
                  ))}
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {itemsList.map((item) => (
                  <tr key={item[idField]} className="hover:bg-white/5">
                    <td className="px-4 py-3 text-slate-300">{item[idField]}</td>
                    {listColumns.map((col) => (
                      <td key={col} className="px-4 py-3 text-slate-200">
                        {typeof item[col] === "boolean" ? (item[col] ? "true" : "false") : String(item[col] ?? "")}
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleSelect(item)}
                        className="px-3 py-1 rounded-lg bg-blue-500/20 text-blue-200 text-[10px] uppercase tracking-widest mr-2"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(item[idField])}
                        className="px-3 py-1 rounded-lg bg-red-500/20 text-red-200 text-[10px] uppercase tracking-widest"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
                {!itemsList.length && !loading && (
                  <tr>
                    <td colSpan={listColumns.length + 2} className="px-6 py-8 text-center text-slate-500">
                      No records yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="bg-slate-900/60 border border-white/5 rounded-2xl p-6 space-y-4">
          <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400">Editor</p>
          {fields.map((field) => (
            <div key={field.name} className="space-y-1">
              <label className="text-[10px] uppercase tracking-widest text-slate-400">
                {field.label || field.name}{field.required ? "*" : ""}
              </label>
              {field.type === "textarea" && (
                <textarea
                  value={form[field.name] ?? ""}
                  onChange={(e) => handleChange(e, field)}
                  disabled={field.readOnly}
                  rows={field.rows || 4}
                  className="w-full rounded-lg bg-slate-950/60 border border-white/5 px-3 py-2 text-xs text-slate-100"
                />
              )}
              {field.type === "select" && (
                <select
                  value={form[field.name] ?? ""}
                  onChange={(e) => handleChange(e, field)}
                  disabled={field.readOnly}
                  className="w-full rounded-lg bg-slate-950/60 border border-white/5 px-3 py-2 text-xs text-slate-100"
                >
                  <option value="">--</option>
                  {(field.options || optionMap[field.name] || []).map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              )}
              {field.type === "multiselect" && (
                <select
                  multiple
                  value={form[field.name] ?? []}
                  onChange={(e) => handleChange(e, field)}
                  disabled={field.readOnly}
                  className="w-full rounded-lg bg-slate-950/60 border border-white/5 px-3 py-2 text-xs text-slate-100"
                >
                  {(field.options || optionMap[field.name] || []).map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              )}
              {field.type === "checkbox" && (
                <input
                  type="checkbox"
                  checked={Boolean(form[field.name])}
                  onChange={(e) => handleChange(e, field)}
                  disabled={field.readOnly}
                  className="h-4 w-4"
                />
              )}
              {field.type === "file" && (
                <input
                  type="file"
                  onChange={(e) => handleChange(e, field)}
                  disabled={field.readOnly}
                  className="w-full text-xs text-slate-300"
                />
              )}
              {field.type === "datetime" && (
                <input
                  type="datetime-local"
                  value={form[field.name] ?? ""}
                  onChange={(e) => handleChange(e, field)}
                  disabled={field.readOnly}
                  className="w-full rounded-lg bg-slate-950/60 border border-white/5 px-3 py-2 text-xs text-slate-100"
                />
              )}
              {field.type === "number" && (
                <input
                  type="number"
                  value={form[field.name] ?? ""}
                  onChange={(e) => handleChange(e, field)}
                  disabled={field.readOnly}
                  className="w-full rounded-lg bg-slate-950/60 border border-white/5 px-3 py-2 text-xs text-slate-100"
                />
              )}
              {!field.type && (
                <input
                  type="text"
                  value={form[field.name] ?? ""}
                  onChange={(e) => handleChange(e, field)}
                  disabled={field.readOnly}
                  className="w-full rounded-lg bg-slate-950/60 border border-white/5 px-3 py-2 text-xs text-slate-100"
                />
              )}
              {field.type === "text" && (
                <input
                  type="text"
                  value={form[field.name] ?? ""}
                  onChange={(e) => handleChange(e, field)}
                  disabled={field.readOnly}
                  className="w-full rounded-lg bg-slate-950/60 border border-white/5 px-3 py-2 text-xs text-slate-100"
                />
              )}
            </div>
          ))}
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2 rounded-xl bg-blue-500 text-white text-[10px] uppercase tracking-widest disabled:opacity-50"
          >
            {saving ? "Saving..." : selectedId ? "Update" : "Create"}
          </button>
        </form>
      </div>
    </div>
  );
}
