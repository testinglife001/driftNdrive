import React, { useEffect, useState } from "react";
import socialApi from "../../api/socialApi";
import { useAuth } from "../../context/AuthContext";

const SocialMyTasks = () => {
  const { user } = useAuth();
  const [teamMemberId, setTeamMemberId] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadMember = async () => {
      if (!user?.id) return;
      try {
        const res = await socialApi.getTeamMembers({ user: user.id });
        const member = (res.data || [])[0];
        if (member) setTeamMemberId(member.id);
      } catch (err) {
        setError("Failed to load team membership.");
      }
    };
    loadMember();
  }, [user?.id]);

  useEffect(() => {
    const loadTasks = async () => {
      if (!teamMemberId) return;
      setLoading(true);
      try {
        const params = { assigned_to: teamMemberId };
        if (status) params.status = status;
        const res = await socialApi.getTasks(params);
        setTasks(res.data.results || res.data || []);
      } catch (err) {
        setError("Failed to load assigned tasks.");
      } finally {
        setLoading(false);
      }
    };
    loadTasks();
  }, [teamMemberId, status]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black text-gray-900 uppercase tracking-tighter">My Tasks</h1>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-1">
          Posts assigned to you
        </p>
      </div>

      <div className="flex gap-3">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-4 py-2 rounded-xl border border-gray-200 text-sm"
        >
          <option value="">All Status</option>
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="review">Review</option>
          <option value="done">Done</option>
        </select>
      </div>

      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
        {loading && <div className="p-6 text-sm text-gray-500">Loading...</div>}
        {error && <div className="p-6 text-sm text-red-600">{error}</div>}
        {!loading && !error && tasks.length === 0 && (
          <div className="p-6 text-sm text-gray-500">No assigned tasks.</div>
        )}
        {!loading && !error && tasks.length > 0 && (
          <div className="divide-y divide-gray-100">
            {tasks.map((task) => (
              <div key={task.id} className="p-4 flex items-center justify-between">
                <div>
                  <div className="text-sm font-black text-gray-900">{task.title || "Untitled"}</div>
                  <div className="text-[11px] text-gray-500 line-clamp-1">{task.description || "--"}</div>
                  <div className="text-[10px] text-gray-400 mt-2 uppercase">
                    Status: {task.status}
                  </div>
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest text-blue-600">
                  Assigned
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default SocialMyTasks;
