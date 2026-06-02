import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../api/axios";
import { ENDPOINTS } from "../../api/endpoints";
import toast from "react-hot-toast";

export default function SharedBuildView() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [forking, setForking] = useState(false);

  useEffect(() => {
    const run = async () => {
      try {
        const res = await api.get(ENDPOINTS.VISUAL_PROJECT_SHARED(token));
        setProject(res.data);
      } catch (err) {
        toast.error("Shared build not found");
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [token]);

  const handleFork = async () => {
    if (forking) return;
    setForking(true);
    try {
      const res = await api.post(ENDPOINTS.VISUAL_PROJECT_FORK(token), {});
      toast.success("Build forked");
      navigate(`/dashboard/cars/${res.data.car}/modification-studio`);
    } catch (err) {
      toast.error("Login required to fork this build");
    } finally {
      setForking(false);
    }
  };

  if (loading) {
    return <div className="p-10 text-sm text-slate-300">Loading shared build...</div>;
  }
  if (!project) {
    return <div className="p-10 text-sm text-red-400">Shared build unavailable.</div>;
  }

  return (
    <div className="max-w-4xl mx-auto p-6 md:p-10 text-slate-100">
      <h1 className="text-2xl font-black">{project.name}</h1>
      <p className="text-sm text-slate-400 mt-2">
        {project.car ? `Car ID: ${project.car}` : "Shared project"}
      </p>
      <p className="text-xs text-slate-500 mt-1">Layers: {project.layers?.length || 0}</p>
      <div className="mt-6 flex items-center gap-3">
        <button
          onClick={handleFork}
          disabled={forking}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-xs font-bold uppercase tracking-wider"
        >
          {forking ? "Forking..." : "Fork This Build"}
        </button>
        <Link to="/build-gallery" className="text-xs text-blue-400 hover:text-blue-300">
          Open Gallery
        </Link>
      </div>
    </div>
  );
}
