import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function Navbar() {
  const { isAuthenticated, logout, user } = useAuth();

  return (
    <nav className="bg-white/80 backdrop-blur-md border-b border-gray-100 sticky top-0 z-50 transition-all duration-300 shadow-sm">
      <div className="container mx-auto px-4 py-2 flex justify-between items-center">
        
        {/* Logo */}
        <Link to="/" className="text-lg font-black text-blue-600 tracking-tighter flex items-center gap-1 group">
          <span className="bg-blue-600 text-white px-1.5 py-0.5 rounded group-hover:rotate-3 transition-transform">D</span>
          <span className="text-gray-900 group-hover:text-blue-600 transition-colors uppercase">Wheels</span>
        </Link>

        {/* Desktop Menu */}
        <div className="hidden md:flex items-center space-x-6">
          <NavLink 
            to="/inventory" 
            className={({ isActive }) => 
              `font-bold text-[11px] uppercase tracking-widest transition-all ${isActive ? 'text-blue-600' : 'text-gray-500 hover:text-blue-500'}`
            }
          >
            Inventory
          </NavLink>

          {isAuthenticated && (
            <div className="flex items-center gap-3 border-l pl-4 border-gray-100">
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-gray-300">
                Automobile
              </span>
              <NavLink
                to="/dashboard/automobile"
                className={({ isActive }) =>
                  `text-[11px] font-bold uppercase tracking-widest transition-all ${
                    isActive ? "text-blue-600" : "text-gray-500 hover:text-blue-500"
                  }`
                }
              >
                Hub
              </NavLink>
              <NavLink
                to="/dashboard/automobile/create"
                className={({ isActive }) =>
                  `text-[11px] font-bold uppercase tracking-widest transition-all ${
                    isActive ? "text-blue-600" : "text-gray-500 hover:text-blue-500"
                  }`
                }
              >
                Create
              </NavLink>
            </div>
          )}
          
          {isAuthenticated ? (
            <div className="flex items-center gap-4 border-l pl-6 border-gray-100">
              {/* Add Car Button - Slick & Colorful */}
              <Link 
                to="/dashboard/cars/add" 
                className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest hover:shadow-lg hover:shadow-blue-500/30 transition-all transform hover:-translate-y-0.5 active:scale-95"
              >
                + Add Car
              </Link>

              <Link to="/dashboard" className="text-[11px] font-bold text-gray-700 hover:text-blue-600 transition flex items-center gap-2">
                <span className="bg-gray-100 text-gray-600 w-6 h-6 rounded-full flex items-center justify-center text-[10px] uppercase border border-gray-200">
                  {user?.first_name?.[0] || 'U'}
                </span>
                Account
              </Link>
              <button 
                onClick={logout}
                className="text-gray-400 hover:text-red-500 transition px-2"
                title="Logout"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-4 border-l pl-6 border-gray-100">
              <Link to="/login" className="text-[11px] font-bold text-gray-500 hover:text-blue-600 transition uppercase tracking-widest">
                Login
              </Link>
              <Link 
                to="/register" 
                className="bg-gray-900 text-white px-5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest hover:bg-black transition shadow-sm"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
