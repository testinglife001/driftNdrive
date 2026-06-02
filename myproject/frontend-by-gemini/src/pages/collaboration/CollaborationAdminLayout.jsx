import { NavLink, Outlet } from "react-router-dom";

const links = [
  { label: "Organizations", to: "organizations" },
  { label: "Workspaces", to: "workspaces" },
  { label: "Workspace Roles", to: "workspace-roles" },
  { label: "Team Members", to: "team-members" },
  { label: "Invites", to: "workspace-invites" },
  { label: "Tasks", to: "tasks" },
  { label: "Task Comments", to: "task-comments" },
  { label: "Activity Logs", to: "activity-logs" },
];

export default function CollaborationAdminLayout() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      <aside className="lg:col-span-1 bg-slate-900/70 border border-white/5 rounded-2xl p-4 space-y-3">
        <p className="text-[10px] uppercase tracking-[0.35em] text-slate-400">Collaboration Admin</p>
        <nav className="space-y-2">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `block px-3 py-2 rounded-xl text-[10px] uppercase tracking-widest font-black ${
                  isActive ? "bg-white text-slate-900" : "bg-white/5 text-slate-300"
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="lg:col-span-3">
        <Outlet />
      </div>
    </div>
  );
}
