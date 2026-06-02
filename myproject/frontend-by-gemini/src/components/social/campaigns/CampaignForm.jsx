import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import Input from '../../ui/Input';
import Button from '../../ui/Button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../ui/Card';
import { useEffect } from 'react';
import socialApi from '../../../api/socialApi';

const CampaignForm = ({ initialData, onSubmit, onCancel, loading }) => {
  const { register, handleSubmit, watch, formState: { errors } } = useForm({
    defaultValues: initialData || {
      is_active: true
    }
  });
  const [platforms, setPlatforms] = useState([]);
  const [workspaces, setWorkspaces] = useState([]);
  const [timeSlots, setTimeSlots] = useState(
    Array.isArray(initialData?.time_slots) ? initialData.time_slots : []
  );
  const [platformSlots, setPlatformSlots] = useState(initialData?.platform_time_slots || {});
  const [customSlot, setCustomSlot] = useState("");

  const [presets, setPresets] = useState({
    morning: ["09:00", "10:00", "11:00"],
    afternoon: ["13:00", "15:00", "17:00"],
    evening: ["19:00", "20:00", "21:00"],
  });

  useEffect(() => {
    const load = async () => {
      const [platRes, wsRes] = await Promise.all([
        socialApi.getPlatforms(),
        socialApi.getWorkspaces(),
      ]);
      setPlatforms(platRes.data || []);
      setWorkspaces(wsRes.data || []);
    };
    load();
  }, []);

  const workspaceId = watch('workspace');

  useEffect(() => {
    if (!workspaceId) return;
    const loadPresets = async () => {
      const res = await socialApi.getWorkspaceCredentials({ workspace: workspaceId });
      const creds = (res.data.results || res.data || [])[0];
      if (creds?.preset_time_slots) {
        setPresets({
          morning: creds.preset_time_slots.morning || presets.morning,
          afternoon: creds.preset_time_slots.afternoon || presets.afternoon,
          evening: creds.preset_time_slots.evening || presets.evening,
        });
      }
    };
    loadPresets();
  }, [workspaceId]);

  const toggleSlot = (slot, list, setter) => {
    if (list.includes(slot)) {
      setter(list.filter((s) => s !== slot));
    } else {
      setter([...list, slot]);
    }
  };

  const addCustomSlot = () => {
    const val = customSlot.trim();
    if (!val) return;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(val)) return;
    if (!timeSlots.includes(val)) setTimeSlots([...timeSlots, val]);
    setCustomSlot("");
  };

  return (
    <form onSubmit={handleSubmit((data) => onSubmit({ ...data, time_slots: timeSlots, platform_time_slots: platformSlots }))}>
      <Card>
        <CardHeader>
          <CardTitle>{initialData ? 'Edit Campaign' : 'Create New Campaign'}</CardTitle>
          <CardDescription>Organize your social posts into marketing campaigns</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Input 
            label="Campaign Name" 
            placeholder="e.g. Ramadan 2026 Special"
            error={errors.name?.message}
            {...register('name', { required: 'Name is required' })}
          />

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">
              Workspace
            </label>
            <select
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
              {...register('workspace', { required: 'Workspace is required' })}
            >
              <option value="">Select Workspace</option>
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>{ws.name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">
              Description
            </label>
            <textarea
              className="w-full min-h-[100px] rounded-lg border border-gray-100 bg-gray-50/50 px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-medium"
              placeholder="What is the goal of this campaign?"
              {...register('description')}
            ></textarea>
          </div>

          <div className="grid grid-cols-2 gap-4">
             <Input 
               label="Start Date" 
               type="date"
               {...register('start_date')}
             />
             <Input 
               label="End Date" 
               type="date"
               {...register('end_date')}
             />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">
              Campaign Time Slots
            </label>
            <div className="flex flex-wrap gap-2">
              {["09:00","10:00","11:00","13:00","15:00","17:00","19:00","20:00","21:00"].map((slot) => (
                <button
                  type="button"
                  key={slot}
                  onClick={() => toggleSlot(slot, timeSlots, setTimeSlots)}
                  className={`px-2 py-1 rounded-full text-[10px] font-black uppercase ${
                    timeSlots.includes(slot) ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
            <div className="flex gap-2 mt-2">
              <button type="button" className="px-3 py-1.5 rounded-xl bg-gray-100 text-xs font-black" onClick={() => setTimeSlots(presets.morning)}>Morning</button>
              <button type="button" className="px-3 py-1.5 rounded-xl bg-gray-100 text-xs font-black" onClick={() => setTimeSlots(presets.afternoon)}>Afternoon</button>
              <button type="button" className="px-3 py-1.5 rounded-xl bg-gray-100 text-xs font-black" onClick={() => setTimeSlots(presets.evening)}>Evening</button>
              <button type="button" className="px-3 py-1.5 rounded-xl bg-gray-100 text-xs font-black" onClick={() => setTimeSlots([])}>Clear</button>
            </div>
            <div className="flex gap-2 mt-2">
              <input
                className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-sm"
                placeholder="Add slot (HH:MM)"
                value={customSlot}
                onChange={(e) => setCustomSlot(e.target.value)}
              />
              <button type="button" className="px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-black" onClick={addCustomSlot}>
                Add
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">
              Platform Time Slots
            </div>
            {platforms.map((p) => {
              const slots = platformSlots[p.code] || [];
              return (
                <div key={p.id} className="space-y-2">
                  <div className="text-xs font-bold">{p.username}</div>
                  <div className="flex flex-wrap gap-2">
                    {["09:00","10:00","11:00","13:00","15:00","17:00","19:00","20:00","21:00"].map((slot) => (
                      <button
                        type="button"
                        key={slot}
                        onClick={() =>
                          setPlatformSlots((prev) => ({
                            ...prev,
                            [p.code]: slots.includes(slot)
                              ? slots.filter((s) => s !== slot)
                              : [...slots, slot],
                          }))
                        }
                        className={`px-2 py-1 rounded-full text-[10px] font-black uppercase ${
                          slots.includes(slot) ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button type="button" className="px-3 py-1.5 rounded-xl bg-gray-100 text-xs font-black" onClick={() => setPlatformSlots((prev) => ({ ...prev, [p.code]: presets.morning }))}>Morning</button>
                    <button type="button" className="px-3 py-1.5 rounded-xl bg-gray-100 text-xs font-black" onClick={() => setPlatformSlots((prev) => ({ ...prev, [p.code]: presets.afternoon }))}>Afternoon</button>
                    <button type="button" className="px-3 py-1.5 rounded-xl bg-gray-100 text-xs font-black" onClick={() => setPlatformSlots((prev) => ({ ...prev, [p.code]: presets.evening }))}>Evening</button>
                    <button type="button" className="px-3 py-1.5 rounded-xl bg-gray-100 text-xs font-black" onClick={() => setPlatformSlots((prev) => ({ ...prev, [p.code]: [] }))}>Clear</button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl">
             <input 
               type="checkbox" 
               id="is_active" 
               className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
               {...register('is_active')}
             />
             <label htmlFor="is_active" className="text-[10px] font-black text-gray-700 uppercase tracking-widest cursor-pointer">
               Campaign is currently active
             </label>
          </div>
        </CardContent>
        <CardFooter className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
          <Button type="submit" isLoading={loading}>
            {initialData ? 'Update Campaign' : 'Create Campaign'}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
};

export default CampaignForm;
