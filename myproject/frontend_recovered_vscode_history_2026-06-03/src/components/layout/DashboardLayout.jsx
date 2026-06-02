import { NavLink, Outlet, Link, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useState, useEffect } from "react";
import { 
  LayoutDashboard, 
  Heart, 
  ArrowLeftRight, 
  History, 
  User, 
  Car, 
  PlusCircle, 
  FileText, 
  PlusSquare, 
  Settings, 
  Users, 
  ShieldCheck, 
  MessageSquare, 
  Zap, 
  LogOut,
  ChevronLeft,
  Menu,
  Box,
  Share2,
  TrendingUp,
  Briefcase,
  Layers
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const location = useLocation();

  const navItems = [
    { label: "Overview", path: "/dashboard", icon: LayoutDashboard },
    { label: "Favorites", path: "/dashboard/favorites", icon: Heart },
    { label: "Compare", path: "/dashboard/compare", icon: ArrowLeftRight },
    { label: "History", path: "/dashboard/compare-history", icon: History },
    { label: "Profile", path: "/dashboard/profile", icon: User },
  ];

  const opsItems = [
    { label: "My Listings", path: "/dashboard/cars", icon: Car },
    { label: "Add New Car", path: "/dashboard/cars/add", icon: PlusCircle },
    { label: "Vehicle Ads", path: "/dashboard/vehicle-ads", icon: FileText },
    { label: "New Vehicle Ad", path: "/dashboard/vehicle-ads/new", icon: PlusSquare },
    { label: "Automobile Hub", path: "/dashboard/automobile", icon: Box },
    { label: "Automation Queue", path: "/dashboard/automobile/queue-admin", icon: Briefcase },
    { label: "Group Blaster", path: "/dashboard/marketing/groups", icon: Share2 },
    { label: "Magic Ad Gen", path: "/dashboard/marketing/create", icon: Zap },
    { label: "Marketing Hub", path: "/dashboard/marketing", icon: TrendingUp },
    { label: "Marketing Admin", path: "/dashboard/marketing/admin", icon: Settings },
    { label: "Lead Manager", path: "/dashboard/leads", icon: MessageSquare },
    { label: "Lead Admin", path: "/dashboard/leads/admin", icon: ShieldCheck },
    { label: "Collaboration", path: "/dashboard/collaboration", icon: Users },
    { label: "Engagement Admin", path: "/dashboard/engagement-admin", icon: Layers },
  ];

  const NavItem = ({ item }) => (
    <li>
      <NavLink
        to={item.path}
        end={item.path === "/dashboard"}
      >
        {({ isActive }) => (
          <div className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group relative ${
            isActive
              ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20"
              : "text-slate-400 hover:bg-white/5 hover:text-white"
          }`}>
            <item.icon size={18} className={`shrink-0 transition-transform duration-200 group-hover:scale-110`} />
            {!isCollapsed && (
              <span className="font-black text-[10px] uppercase tracking-[0.15em] truncate">{item.label}</span>
            )}
            {isActive && !isCollapsed && (
              <motion.div 
                layoutId="active-pill"
                className="absolute left-0 w-1 h-4 bg-white rounded-r-full"
              />
            )}
          </div>
        )}
      </NavLink>
    </li>
  );

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden font-sans">
      <motion.aside 
        initial={false}
        animate={{ width: isCollapsed ? 80 : 260 }}
        className="bg-slate-900/80 border-r border-white/5 flex flex-col relative z-20"
      >
        <div className="p-6 flex items-center justify-between overflow-hidden">
          <AnimatePresence mode="wait">
            {!isCollapsed && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
              >
                <Link to="/" className="text-xs font-black tracking-[0.3em] uppercase text-white whitespace-nowrap">
                  Dhaka Wheels
                </Link>
              </motion.div>
            )}
          </AnimatePresence>
          <button 
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1.5 hover:bg-white/10 rounded-lg transition-colors text-slate-400 hover:text-white"
          >
            {isCollapsed ? <Menu size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>

        {!isCollapsed && (
          <div className="px-4 mb-6">
            <div className="rounded-2xl bg-gradient-to-br from-blue-500/20 via-slate-900 to-purple-500/10 border border-white/5 p-4">
              <p className="text-[9px] font-black uppercase tracking-[0.3em] text-slate-500">Ops Console</p>
              <p className="text-xs font-black text-white mt-1">Inventory & Growth</p>
            </div>
          </div>
        )}

        <nav className="flex-1 px-3 space-y-6 overflow-y-auto scrollbar-hide py-2">
          <div>
            {!isCollapsed && (
              <p className="px-3 text-[9px] font-black text-slate-600 uppercase tracking-[0.25em] mb-3">Personal</p>
            )}
            <ul className="space-y-1.5">
              {navItems.map((item) => <NavItem key={item.path} item={item} />)}
            </ul>
          </div>

          {(user?.role === 'admin' || user?.role === 'author') && (
            <div>
              {!isCollapsed && (
                <p className="px-3 text-[9px] font-black text-slate-600 uppercase tracking-[0.25em] mb-3">Operations</p>
              )}
              <ul className="space-y-1.5">
                {opsItems.map((item) => <NavItem key={item.path} item={item} />)}
              </ul>
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-white/5 bg-slate-900/50">
          <button
            onClick={logout}
            className={`w-full flex items-center gap-3 py-2.5 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-xl transition-all font-black text-[10px] uppercase tracking-widest ${isCollapsed ? 'justify-center' : 'px-3'}`}
          >
            <LogOut size={18} />
            {!isCollapsed && <span>Logout</span>}
          </button>
        </div>
      </motion.aside>

      <main className="flex-1 overflow-y-auto relative bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.05),transparent_40%)]">
        {/* Top Header/Breadcrumb area could go here */}
        <div className="max-w-7xl mx-auto p-6 md:p-10">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

