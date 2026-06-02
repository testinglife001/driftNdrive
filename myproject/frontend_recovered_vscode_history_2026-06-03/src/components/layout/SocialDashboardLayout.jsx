import { NavLink, Outlet, Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function SocialDashboardLayout() {
  const { logout } = useAuth();

  const socialItems = [
    { label: "Social Hub", path: "/dashboard/social", icon: "SOC" },
    { label: "Organizations", path: "/dashboard/social/organizations", icon: "ORG" },
    { label: "Workspaces", path: "/dashboard/social/workspaces", icon: "WORK" },
    { label: "Platforms", path: "/dashboard/social/platforms", icon: "PLAT" },
    { label: "Accounts", path: "/dashboard/social/accounts", icon: "ACCT" },
    { label: "Post Manager", path: "/dashboard/social/posts", icon: "POST" },
    { label: "Calendar", path: "/dashboard/social/calendar", icon: "CAL" },
    { label: "Campaigns", path: "/dashboard/social/campaigns", icon: "CAMP" },
    { label: "Media Library", path: "/dashboard/social/media", icon: "MEDIA" },
    { label: "Analytics", path: "/dashboard/social/analytics", icon: "ANALY" },
    { label: "Notes", path: "/dashboard/social/notes", icon: "NOTE" },
    { label: "Workflow", path: "/dashboard/social/workflow", icon: "FLOW" },
    { label: "My Tasks", path: "/dashboard/social/my-tasks", icon: "TASK" },
    { label: "Publish Calendar", path: "/dashboard/social/publish-calendar", icon: "PUB" },
    { label: "Publisher Console", path: "/dashboard/social/publisher", icon: "LIVE" },
    { label: "Policy History", path: "/dashboard/social/policy-history", icon: "POL" },
    { label: "Policy Editor", path: "/dashboard/social/policy-editor", icon: "PED" },
    { label: "Publish Logs", path: "/dashboard/social/logs", icon: "LOGS" },
    { label: "Compliance Console", path: "/dashboard/social/compliance", icon: "CMP" },
    { label: "Tour", path: "/dashboard/social/tour", icon: "TOUR" },
    { label: "Post History", path: "/dashboard/social/post-history", icon: "HIS" },
    { label: "Gantt Chart", path: "/dashboard/social/gantt", icon: "GANT" },
    { label: "Time Slots", path: "/dashboard/social/time-slots", icon: "SLOT" },
  ];

  const NavItem = ({ item }) => (
    <li>
      <NavLink
        to={item.path}
        end={item.path === "/dashboard/social"}
        className={({ isActive }) =>
          `flex items-center gap-2.5 px-3 py-2 rounded-lg transition-all duration-200 group ${
            isActive
              ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
              : "text-gray-500 hover:bg-gray-50 hover:text-blue-600"
          }`
        }
      >
        <span className={`text-base transition-transform duration-200 group-hover:scale-110`}>{item.icon}</span>
        <span className="font-bold text-[11px] uppercase tracking-wider">{item.label}</span>
      </NavLink>
    </li>
  );

  return (
    <div className="flex h-screen bg-gray-50/50 overflow-hidden font-sans">
      <aside className="w-56 bg-white border-r border-gray-100 flex flex-col shadow-[1px_0_10px_rgba(0,0,0,0.02)]">
        <div className="p-6 space-y-3">
          <Link to="/" className="text-sm font-black text-blue-600 tracking-tighter flex items-center gap-1.5 group">
            <span className="bg-blue-600 text-white px-1 py-0.5 rounded-md text-xs">D</span>
            <span className="text-gray-900 group-hover:text-blue-600 transition-colors uppercase">Wheels</span>
          </Link>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-gray-100 text-[9px] font-black uppercase tracking-widest text-gray-400 hover:text-gray-700"
          >
            Back to Ops
          </Link>
        </div>

        <nav className="flex-1 px-3 space-y-6 overflow-y-auto scrollbar-hide">
          <div>
            <p className="px-3 text-[9px] font-black text-gray-300 uppercase tracking-[0.2em] mb-3">Social Manager</p>
            <ul className="space-y-1">
              {socialItems.map((item) => <NavItem key={item.path} item={item} />)}
            </ul>
          </div>
        </nav>

        <div className="p-4 border-t border-gray-50">
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 py-2 text-red-500 hover:bg-red-50 rounded-lg transition-all font-bold text-[10px] uppercase tracking-widest"
          >
            <span>OUT</span>
            Logout
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto bg-slate-50/30 p-6 md:p-10">
        <div className="max-w-6xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
