import React, { useState, useEffect } from 'react';
import api from '../../../api/axios';
import { ENDPOINTS } from '../../../api/endpoints';
import { Settings, Check, ChevronRight, Plus, Trash2, Edit3, X, Save, Info, Copy, CheckCircle2 } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

export default function ModificationWizard({ carId, onComplete }) {
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [activeMods, setActiveMods] = useState([]);
  const [editingMod, setEditingMod] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isCopying, setIsCopying] = useState(false);

  useEffect(() => {
    fetchData();
  }, [carId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [catRes, modRes] = await Promise.all([
        api.get(ENDPOINTS.MOD_CATEGORIES),
        api.get(ENDPOINTS.CAR_MODS, { params: { car: carId } })
      ]);
      setCategories(catRes.data);
      setActiveMods(modRes.data);
    } catch (err) {
      toast.error("Failed to load studio data");
    } finally {
      setLoading(false);
    }
  };

  const handleAddMod = async (modId) => {
    try {
      const res = await api.post(ENDPOINTS.CAR_MODS, {
        car: carId,
        modification: modId,
      });
      setActiveMods([...activeMods, res.data]);
      setEditingMod(res.data);
      toast.success("Modification added");
    } catch (err) {
      toast.error("Failed to add modification");
    }
  };

  const handleUpdateMod = async (id, data) => {
    try {
      const res = await api.patch(`${ENDPOINTS.CAR_MODS}${id}/`, data);
      setActiveMods(activeMods.map(m => m.id === id ? res.data : m));
      toast.success("Details updated");
    } catch (err) {
      toast.error("Validation error: details too long");
    }
  };

  const handleRemoveMod = async (id) => {
    if (!window.confirm("Uninstall this upgrade?")) return;
    try {
      await api.delete(`${ENDPOINTS.CAR_MODS}${id}/`);
      setActiveMods(activeMods.filter(m => m.id !== id));
      if (editingMod?.id === id) setEditingMod(null);
      toast.success("Modification uninstalled");
    } catch (err) {
      toast.error("Failed to uninstall");
    }
  };

  if (loading) return (
    <div className="h-[500px] flex items-center justify-center bg-white">
      <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl flex flex-col h-[85vh] w-[900px]">
      <Toaster position="top-right" />
      
      {/* Header */}
      <div className="p-6 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h3 className="text-xl font-black text-gray-900 uppercase tracking-tighter">Modification Studio</h3>
          <p className="text-xs text-gray-400 font-bold uppercase tracking-widest mt-1">Enterprise Configuration</p>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={onComplete}
            className="bg-gray-900 text-white px-6 py-2.5 rounded-xl font-black uppercase text-xs hover:bg-black transition-all flex items-center gap-2"
          >
            <Check className="w-4 h-4" /> Save & Close
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <div className="w-64 border-r border-gray-100 bg-gray-50/50 overflow-y-auto p-3">
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => { setSelectedCategory(cat); setEditingMod(null); }}
              className={`w-full text-left p-4 rounded-xl mb-2 transition-all ${
                selectedCategory?.id === cat.id ? 'bg-white shadow-sm ring-1 ring-indigo-100' : 'hover:bg-white/50'
              }`}
            >
              <p className={`font-black text-xs uppercase ${selectedCategory?.id === cat.id ? 'text-indigo-600' : 'text-gray-700'}`}>{cat.name}</p>
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-8">
          {editingMod ? (
            <div className="space-y-6 max-w-lg">
              <h4 className="font-black text-xl uppercase tracking-tighter">{editingMod.modification_name}</h4>
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase">Brand</label>
                <input 
                  defaultValue={editingMod.brand_name}
                  className="w-full mt-2 bg-gray-50 border border-gray-200 rounded-lg p-3 text-sm font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                  onBlur={(e) => handleUpdateMod(editingMod.id, { brand_name: e.target.value })}
                />
              </div>
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase">Notes</label>
                <textarea 
                  defaultValue={editingMod.notes}
                  className="w-full mt-2 bg-gray-50 border border-gray-200 rounded-lg p-3 text-sm font-bold h-32 outline-none focus:ring-2 focus:ring-indigo-500"
                  onBlur={(e) => handleUpdateMod(editingMod.id, { notes: e.target.value })}
                />
              </div>
              <button onClick={() => setEditingMod(null)} className="text-indigo-600 font-black text-xs uppercase flex items-center gap-1">
                <ChevronRight className="w-4 h-4 rotate-180" /> Back to Build
              </button>
            </div>
          ) : selectedCategory ? (
            <div className="grid grid-cols-2 gap-4">
              <ModLibraryList categoryId={selectedCategory.id} onAdd={handleAddMod} activeMods={activeMods} />
            </div>
          ) : (
            <div>
              <div className="flex justify-between items-center mb-6">
                <h4 className="font-black text-lg uppercase tracking-tighter">Current Build</h4>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {activeMods.map(mod => (
                  <div key={mod.id} className="p-4 bg-white border border-gray-200 rounded-xl flex justify-between items-center shadow-sm">
                    <div>
                      <p className="font-black text-sm">{mod.modification_name}</p>
                      <p className="text-[10px] text-gray-500">{mod.brand_name || 'No brand'}</p>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => setEditingMod(mod)} className="p-2 hover:bg-gray-100 rounded-lg"><Edit3 className="w-4 h-4 text-indigo-600" /></button>
                      <button onClick={() => handleRemoveMod(mod.id)} className="p-2 hover:bg-red-50 rounded-lg"><Trash2 className="w-4 h-4 text-red-500" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ModLibraryList({ categoryId, onAdd, activeMods }) {
  const [mods, setMods] = useState([]);
  
  useEffect(() => {
    api.get(ENDPOINTS.MODIFICATIONS, { params: { category: categoryId } }).then(res => setMods(res.data));
  }, [categoryId]);

  return mods.map(mod => {
    const isInstalled = activeMods.some(am => am.modification === mod.id);
    return (
      <div key={mod.id} className="p-4 border border-gray-100 rounded-xl flex justify-between items-center bg-gray-50">
        <p className="font-bold text-sm">{mod.name}</p>
        <button onClick={() => !isInstalled && onAdd(mod.id)} className={`p-2 rounded-lg ${isInstalled ? 'bg-green-100' : 'bg-white border'}`}>
          {isInstalled ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <Plus className="w-4 h-4" />}
        </button>
      </div>
    );
  });
}
