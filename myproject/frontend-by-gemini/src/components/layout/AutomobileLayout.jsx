import { NavLink, Outlet } from "react-router-dom";

const navItems = [
  { label: "Overview", path: "/dashboard/automobile" },
  { label: "Create", path: "/dashboard/automobile/create" },
];

export default function AutomobileLayout() {
  const NavItem = ({ item }) => (
    <NavLink
      to={item.path}
      end={item.path === "/dashboard/automobile"}
      className={({ isActive }) =>
        `block rounded-lg px-3 py-2 text-sm font-semibold transition ${
          isActive
            ? "bg-blue-600 text-white shadow-sm"
            : "text-gray-600 hover:bg-gray-50 hover:text-blue-600"
        }`
      }
    >
      {item.label}
    </NavLink>
  );

  return (
    <div className="rounded-3xl border border-slate-100 bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.08),transparent_45%),linear-gradient(180deg,rgba(255,255,255,1),rgba(248,250,252,1))] p-6">
      <div className="grid grid-cols-[240px_1fr] gap-6">
      <aside className="rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm backdrop-blur">
        <div className="mb-4">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-gray-300">
            Automobile Hub
          </p>
          <h2 className="mt-2 text-lg font-black text-gray-900">Automation</h2>
        </div>
        <nav className="space-y-2">
          {navItems.map((item) => (
            <NavItem key={item.path} item={item} />
          ))}
        </nav>
        <div className="mt-6 border-t border-gray-100 pt-4 text-xs text-gray-500">
          Tip: Use AI generation before posting to groups.
        </div>
      </aside>

      <section className="space-y-6">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white/90 px-6 py-4 shadow-sm backdrop-blur">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.2em] text-gray-300">
              Automobile
            </p>
            <h1 className="text-xl font-black text-gray-900">
              Content Automation
            </h1>
          </div>
          <div className="text-xs text-gray-500">
            Generate • Regenerate • Group Tools
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-sm backdrop-blur">
          <Outlet />
        </div>
      </section>
      </div>
    </div>
  );
}
