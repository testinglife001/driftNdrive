import { NavLink, Outlet } from "react-router-dom";

const links = [
  { label: "Facebook Pages", to: "facebook-pages" },
  { label: "Products", to: "products" },
  { label: "Product Images", to: "product-images" },
  { label: "Generated Posts", to: "generated-posts" },
  { label: "Post Images", to: "post-images" },
  { label: "Stories", to: "stories" },
  { label: "Reels", to: "reels" },
  { label: "Banner Videos", to: "banner-videos" },
  { label: "Ad Accounts", to: "ad-accounts" },
  { label: "Ad Campaigns", to: "ad-campaigns" },
  { label: "Catalogs", to: "catalogs" },
  { label: "Catalog Listings", to: "catalog-listings" },
  { label: "Facebook Groups", to: "facebook-groups" },
  { label: "Group Post Queue", to: "group-post-queue" },
];

export default function MarketingAdminLayout() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      <aside className="lg:col-span-1 bg-white/90 border border-rose-100 rounded-2xl p-4 space-y-3">
        <p className="text-[10px] uppercase tracking-[0.35em] text-amber-500">Marketing Admin</p>
        <nav className="space-y-2">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `block px-3 py-2 rounded-xl text-[10px] uppercase tracking-widest font-black ${
                  isActive ? "bg-rose-600 text-white" : "bg-rose-50 text-rose-700"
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
