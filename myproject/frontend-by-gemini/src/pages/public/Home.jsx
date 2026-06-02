import { Link } from "react-router-dom";

export default function Home() {
  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="relative h-[80vh] flex items-center justify-center bg-gray-900 overflow-hidden">
        {/* Background Overlay */}
        <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-gradient-to-r from-gray-900 via-gray-900/40 to-transparent z-10" />
          <img 
            src="https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&q=80&w=1920" 
            alt="Luxury Car" 
            className="w-full h-full object-cover opacity-60 scale-105 transition-transform duration-[10s] hover:scale-100"
          />
        </div>

        {/* Content */}
        <div className="container mx-auto px-6 relative z-20 text-white">
          <div className="max-w-2xl">
            <span className="inline-block px-4 py-1 bg-blue-600 rounded-full text-[10px] font-black uppercase tracking-[0.2em] mb-6 animate-fade-in">
              Premium Vehicle Marketplace
            </span>
            <h1 className="text-6xl md:text-8xl font-black tracking-tighter mb-8 leading-[0.9]">
              DRIVE THE<br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-blue-600">FUTURE</span>
            </h1>
            <p className="text-lg text-gray-300 mb-10 max-w-lg leading-relaxed font-medium">
              Dhaka's most exclusive collection of premium vehicles, now powered by AI marketing tools for sellers.
            </p>
            <div className="flex flex-wrap gap-6">
              <Link 
                to="/inventory" 
                className="bg-blue-600 hover:bg-blue-700 text-white px-10 py-5 rounded-2xl font-black text-xs uppercase tracking-widest transition shadow-2xl shadow-blue-600/30"
              >
                Browse Inventory
              </Link>
              <Link 
                to="/register" 
                className="bg-white/10 backdrop-blur-md hover:bg-white/20 text-white border border-white/10 px-10 py-5 rounded-2xl font-black text-xs uppercase tracking-widest transition"
              >
                Become An Author
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Stats */}
      <section className="bg-white py-20 border-b border-gray-100">
        <div className="container mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12 text-center">
            <div className="space-y-4">
              <h3 className="text-5xl font-black text-gray-900 tracking-tighter">500+</h3>
              <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">Premium Listings</p>
            </div>
            <div className="space-y-4">
              <h3 className="text-5xl font-black text-blue-600 tracking-tighter">10k+</h3>
              <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">Active Buyers</p>
            </div>
            <div className="space-y-4">
              <h3 className="text-5xl font-black text-gray-900 tracking-tighter">AI-READY</h3>
              <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">Marketing Hub</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
