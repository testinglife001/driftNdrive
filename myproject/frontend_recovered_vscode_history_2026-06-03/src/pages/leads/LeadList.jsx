import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';

export default function LeadList() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchLeads = async () => {
      try {
        const response = await api.get(ENDPOINTS.LEADS);
        setLeads(response.data.results || response.data);
      } catch (err) {
        setError("Failed to load leads. Ensure you are an admin.");
      } finally {
        setLoading(false);
      }
    };
    fetchLeads();
  }, []);

  if (loading) return <div className="p-10 text-center text-gray-500">Loading Leads...</div>;
  if (error) return <div className="p-10 text-center text-red-500 font-bold">{error}</div>;

  return (
    <div className="max-w-6xl mx-auto p-6 font-sans">
      <header className="mb-8 flex justify-between items-end">
        <div>
          <h1 className="text-2xl font-black text-gray-900 uppercase tracking-tighter">Lead Manager</h1>
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">Customer Inquiries</p>
        </div>
        <div className="bg-blue-50 text-blue-600 px-4 py-2 rounded-lg text-xs font-black uppercase tracking-widest">
          Total: {leads.length}
        </div>
      </header>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <th className="p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Date</th>
              <th className="p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Customer</th>
              <th className="p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Contact</th>
              <th className="p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Interest</th>
              <th className="p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Status</th>
              <th className="p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {leads.length === 0 ? (
              <tr>
                <td colSpan="6" className="p-8 text-center text-gray-400 text-sm">No leads found.</td>
              </tr>
            ) : (
              leads.map((lead) => (
                <tr key={lead.id} className="hover:bg-blue-50/50 transition-colors group">
                  <td className="p-4 text-xs font-bold text-gray-500">
                    {new Date(lead.created_at).toLocaleDateString()}
                  </td>
                  <td className="p-4">
                    <div className="text-sm font-black text-gray-900">{lead.name}</div>
                    <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">{lead.source}</div>
                  </td>
                  <td className="p-4">
                    <div className="text-xs font-bold text-gray-700">{lead.phone}</div>
                    <div className="text-xs text-gray-400">{lead.email || '-'}</div>
                  </td>
                  <td className="p-4">
                    <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider">
                      Car #{lead.car}
                    </span>
                  </td>
                  <td className="p-4">
                    <span className={`px-2 py-1 rounded text-[10px] font-black uppercase tracking-wider ${
                      lead.status === 'new' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {lead.status}
                    </span>
                  </td>
                  <td className="p-4 text-right flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <a 
                      href={`tel:${lead.phone}`}
                      className="bg-blue-600 text-white p-2 rounded-lg hover:bg-blue-700 transition shadow-sm"
                      title="Call"
                    >
                      📞
                    </a>
                    {lead.email && (
                      <a 
                        href={`mailto:${lead.email}`}
                        className="bg-gray-900 text-white p-2 rounded-lg hover:bg-black transition shadow-sm"
                        title="Email"
                      >
                        ✉️
                      </a>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
