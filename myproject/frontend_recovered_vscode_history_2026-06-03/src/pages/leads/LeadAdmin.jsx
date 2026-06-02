import { useEffect, useState } from "react";
import api from "../../api/axios";
import { ENDPOINTS } from "../../api/endpoints";
import { appendIfPresent, getMissingRequired, isEmptyValue } from "../../utils/formUtils";

const statusOptions = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "qualified", label: "Qualified" },
  { value: "closed", label: "Closed" },
  { value: "lost", label: "Lost" },
];

const normalizeList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.results)) return payload.data.results;
  return [];
};

export default function LeadAdmin() {
  const [leads, setLeads] = useState([]);
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState({
    car: "",
    name: "",
    phone: "",
    email: "",
    message: "",
    source: "website",
    status: "new",
    created_at: "",
  });
  const leadsList = Array.isArray(leads) ? leads : [];

  const fetchLeads = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get(ENDPOINTS.LEADS_ADMIN);
      setLeads(normalizeList(res.data));
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load leads.");
    } finally {
      setLoading(false);
    }
  };

  const fetchCars = async () => {
    try {
      const res = await api.get(ENDPOINTS.CARS);
      const data = normalizeList(res.data);
      setCars(data);
    } catch (err) {
      setCars([]);
    }
  };

  useEffect(() => {
    fetchLeads();
    fetchCars();
  }, []);

  const resetForm = () => {
    setSelectedId(null);
    setForm({
      car: "",
      name: "",
      phone: "",
      email: "",
      message: "",
      source: "website",
      status: "new",
      created_at: "",
    });
  };

  const handleSelect = (lead) => {
    setSelectedId(lead.id);
    setForm({
      car: lead.car ?? "",
      name: lead.name ?? "",
      phone: lead.phone ?? "",
      email: lead.email ?? "",
      message: lead.message ?? "",
      source: lead.source ?? "website",
      status: lead.status ?? "new",
      created_at: lead.created_at ?? "",
    });
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const missing = getMissingRequired(form, ["car", "name", "phone"]);
    if (missing.length) {
      setError(`Missing required fields: ${missing.join(", ")}`);
      return;
    }
    setSaving(true);
    try {
      const payload = new FormData();
      appendIfPresent(payload, "car", form.car);
      appendIfPresent(payload, "name", form.name);
      appendIfPresent(payload, "phone", form.phone);
      if (!isEmptyValue(form.email)) appendIfPresent(payload, "email", form.email);
      if (!isEmptyValue(form.message)) appendIfPresent(payload, "message", form.message);
      if (!isEmptyValue(form.source)) appendIfPresent(payload, "source", form.source);
      if (!isEmptyValue(form.status)) appendIfPresent(payload, "status", form.status);

      if (selectedId) {
        await api.put(`${ENDPOINTS.LEADS_ADMIN}${selectedId}/`, payload, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      } else {
        await api.post(ENDPOINTS.LEADS_ADMIN, payload, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      }
      await fetchLeads();
      resetForm();
    } catch (err) {
      setError(err.response?.data ? JSON.stringify(err.response.data) : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this lead?")) return;
    setSaving(true);
    setError("");
    try {
      await api.delete(`${ENDPOINTS.LEADS_ADMIN}${id}/`);
      await fetchLeads();
      resetForm();
    } catch (err) {
      setError(err.response?.data ? JSON.stringify(err.response.data) : "Delete failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-slate-100 uppercase tracking-widest">Lead Admin</h2>
          <p className="text-[10px] text-slate-400 uppercase tracking-[0.25em]">Model Screen</p>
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
            onClick={fetchLeads}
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
            <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400">Leads</p>
            {loading && <span className="text-[10px] text-slate-500">Loading...</span>}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/5 text-slate-400 uppercase text-[10px] tracking-widest">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Car</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {leadsList.map((lead) => (
                  <tr key={lead.id} className="hover:bg-white/5">
                    <td className="px-4 py-3 text-slate-300">{lead.id}</td>
                    <td className="px-4 py-3 text-slate-200">{lead.name}</td>
                    <td className="px-4 py-3 text-slate-200">{lead.phone}</td>
                    <td className="px-4 py-3 text-slate-200">{lead.car}</td>
                    <td className="px-4 py-3 text-slate-200">{lead.status}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleSelect(lead)}
                        className="px-3 py-1 rounded-lg bg-blue-500/20 text-blue-200 text-[10px] uppercase tracking-widest mr-2"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(lead.id)}
                        className="px-3 py-1 rounded-lg bg-red-500/20 text-red-200 text-[10px] uppercase tracking-widest"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
                {!leadsList.length && !loading && (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                      No leads found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="bg-slate-900/60 border border-white/5 rounded-2xl p-6 space-y-4">
          <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400">Lead Editor</p>
          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-widest text-slate-400">Car*</label>
            <select
              name="car"
              value={form.car}
              onChange={handleChange}
              className="w-full rounded-lg bg-slate-950/60 border border-white/5 px-3 py-2 text-xs text-slate-100"
            >
              <option value="">--</option>
              {cars.map((car) => (
                <option key={car.id} value={car.id}>
                  {car.title || `${car.model_year} ${car.brand} ${car.model_name}`}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-widest text-slate-400">Name*</label>
            <input
              name="name"
              value={form.name}
              onChange={handleChange}
              className="w-full rounded-lg bg-slate-950/60 border border-white/5 px-3 py-2 text-xs text-slate-100"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-widest text-slate-400">Phone*</label>
            <input
              name="phone"
              value={form.phone}
              onChange={handleChange}
              className="w-full rounded-lg bg-slate-950/60 border border-white/5 px-3 py-2 text-xs text-slate-100"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-widest text-slate-400">Email</label>
            <input
              name="email"
              value={form.email}
              onChange={handleChange}
              className="w-full rounded-lg bg-slate-950/60 border border-white/5 px-3 py-2 text-xs text-slate-100"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-widest text-slate-400">Message</label>
            <textarea
              name="message"
              value={form.message}
              onChange={handleChange}
              rows={3}
              className="w-full rounded-lg bg-slate-950/60 border border-white/5 px-3 py-2 text-xs text-slate-100"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-widest text-slate-400">Source</label>
            <input
              name="source"
              value={form.source}
              onChange={handleChange}
              className="w-full rounded-lg bg-slate-950/60 border border-white/5 px-3 py-2 text-xs text-slate-100"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-widest text-slate-400">Status</label>
            <select
              name="status"
              value={form.status}
              onChange={handleChange}
              className="w-full rounded-lg bg-slate-950/60 border border-white/5 px-3 py-2 text-xs text-slate-100"
            >
              {statusOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2 rounded-xl bg-blue-500 text-white text-[10px] uppercase tracking-widest disabled:opacity-50"
          >
            {saving ? "Saving..." : selectedId ? "Update Lead" : "Create Lead"}
          </button>
        </form>
      </div>
    </div>
  );
}
