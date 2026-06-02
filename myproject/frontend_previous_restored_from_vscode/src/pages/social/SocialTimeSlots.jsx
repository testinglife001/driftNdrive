import React, { useEffect, useState } from "react";
import socialApi from "../../api/socialApi";

const SocialTimeSlots = () => {
  const [workspaces, setWorkspaces] = useState([]);
  const [platforms, setPlatforms] = useState([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [credentialsId, setCredentialsId] = useState(null);
  const [defaultSlots, setDefaultSlots] = useState("");
  const [platformSlots, setPlatformSlots] = useState({});
  const [presetSlots, setPresetSlots] = useState({
    morning: "",
    afternoon: "",
    evening: "",
  });
  const [saving, setSaving] = useState(false);
  const [platformGlobalSlots, setPlatformGlobalSlots] = useState({});

  useEffect(() => {
    const init = async () => {
      const [wsRes, platRes] = await Promise.all([
        socialApi.getWorkspaces(),
        socialApi.getPlatforms(),
      ]);
      setWorkspaces(wsRes.data || []);
      setPlatforms(platRes.data || []);
      if (wsRes.data?.length) setWorkspaceId(wsRes.data[0].id);
    };
    init();
  }, []);

  useEffect(() => {
    const load = async () => {
      if (!workspaceId) return;
      const res = await socialApi.getWorkspaceCredentials({ workspace: workspaceId });
      const creds = (res.data.results || res.data || [])[0];
      if (creds) {
        setCredentialsId(creds.id);
        setDefaultSlots((creds.default_time_slots || []).join(", "));
        setPlatformSlots(creds.platform_time_slots || {});
        setPresetSlots({
          morning: (creds.preset_time_slots?.morning || []).join(", "),
          afternoon: (creds.preset_time_slots?.afternoon || []).join(", "),
          evening: (creds.preset_time_slots?.evening || []).join(", "),
        });
      } else {
        setCredentialsId(null);
        setDefaultSlots("");
        setPlatformSlots({});
        setPresetSlots({ morning: "", afternoon: "", evening: "" });
      }
    };
    load();
  }, [workspaceId]);

  useEffect(() => {
    const map = {};
    platforms.forEach((p) => {
      map[p.id] = (p.time_slots || []).join(", ");
    });
    setPlatformGlobalSlots(map);
  }, [platforms]);

  const saveWorkspaceSlots = async () => {
    setSaving(true);
    try {
      const payload = {
        workspace: workspaceId,
        default_time_slots: defaultSlots.split(",").map((s) => s.trim()).filter(Boolean),
        platform_time_slots: platformSlots,
        preset_time_slots: {
          morning: presetSlots.morning.split(",").map((s) => s.trim()).filter(Boolean),
          afternoon: presetSlots.afternoon.split(",").map((s) => s.trim()).filter(Boolean),
          evening: presetSlots.evening.split(",").map((s) => s.trim()).filter(Boolean),
        },
      };
      if (credentialsId) {
        await socialApi.updateWorkspaceCredentials(credentialsId, payload);
      } else {
        await socialApi.createWorkspaceCredentials(payload);
      }
      alert("Workspace slots saved.");
    } finally {
      setSaving(false);
    }
  };

  const savePlatformSlots = async (platformId) => {
    const platform = platforms.find((p) => String(p.id) === String(platformId));
    if (!platform) return;
    const slots = (platformGlobalSlots[platformId] || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    await socialApi.updatePlatform(platformId, { time_slots: slots });
    alert("Platform slots saved.");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black text-gray-900 uppercase tracking-tighter">Time Slots</h1>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-1">
          Configure default scheduling slots
        </p>
      </div>

      <div className="bg-white border border-gray-100 rounded-2xl p-4 space-y-4">
        <div>
          <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Workspace</label>
          <select
            value={workspaceId}
            onChange={(e) => setWorkspaceId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
          >
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
            Default Slots (comma-separated)
          </label>
          <input
            value={defaultSlots}
            onChange={(e) => setDefaultSlots(e.target.value)}
            placeholder="09:00, 12:00, 15:00"
            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
          />
        </div>

        <div className="space-y-2">
          <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Preset Slots</div>
          <input
            value={presetSlots.morning}
            onChange={(e) => setPresetSlots((p) => ({ ...p, morning: e.target.value }))}
            placeholder="Morning: 09:00, 10:00, 11:00"
            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
          />
          <input
            value={presetSlots.afternoon}
            onChange={(e) => setPresetSlots((p) => ({ ...p, afternoon: e.target.value }))}
            placeholder="Afternoon: 13:00, 15:00, 17:00"
            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
          />
          <input
            value={presetSlots.evening}
            onChange={(e) => setPresetSlots((p) => ({ ...p, evening: e.target.value }))}
            placeholder="Evening: 19:00, 20:00, 21:00"
            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
          />
        </div>

        <div className="space-y-3">
          <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Platform Overrides</div>
          {platforms.map((p) => (
            <div key={p.id} className="flex items-center gap-3">
              <div className="w-32 text-xs font-bold">{p.username}</div>
              <input
                value={(platformSlots[p.code] || []).join(", ")}
                onChange={(e) =>
                  setPlatformSlots((prev) => ({
                    ...prev,
                    [p.code]: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                  }))
                }
                placeholder="09:00, 12:00, 18:00"
                className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
            </div>
          ))}
        </div>

        <button
          onClick={saveWorkspaceSlots}
          disabled={saving}
          className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-black uppercase tracking-widest"
        >
          Save Workspace Slots
        </button>
      </div>

      <div className="bg-white border border-gray-100 rounded-2xl p-4 space-y-3">
        <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Global Platform Slots</div>
        {platforms.map((p) => (
          <div key={p.id} className="flex items-center gap-3">
            <div className="w-32 text-xs font-bold">{p.username}</div>
            <input
              value={platformGlobalSlots[p.id] || ""}
              onChange={(e) =>
                setPlatformGlobalSlots((prev) => ({ ...prev, [p.id]: e.target.value }))
              }
              placeholder="09:00, 12:00, 18:00"
              className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-sm"
            />
            <button
              onClick={() => savePlatformSlots(p.id)}
              className="px-3 py-2 rounded-xl bg-gray-100 text-xs font-black uppercase"
            >
              Save
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default SocialTimeSlots;
