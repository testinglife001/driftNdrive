import React from 'react';

const AIProcessingLoader = ({ message = "AI is crafting your unique content..." }) => (
  <div className="flex flex-col items-center justify-center p-12 bg-white rounded-3xl border border-blue-50 shadow-2xl shadow-blue-500/10">
    <div className="relative w-24 h-24 mb-8">
      {/* Outer ring */}
      <div className="absolute inset-0 border-t-4 border-l-4 border-blue-600 rounded-full animate-spin"></div>
      {/* Inner ring */}
      <div className="absolute inset-3 border-r-4 border-b-4 border-blue-300 rounded-full animate-spin-reverse"></div>
      {/* Center icon */}
      <div className="absolute inset-0 flex items-center justify-center text-4xl animate-pulse">✨</div>
    </div>
    
    <div className="text-center space-y-2">
      <h3 className="text-sm font-black text-gray-900 uppercase tracking-[0.2em] animate-pulse">
        {message}
      </h3>
      <p className="text-[9px] font-bold text-blue-500 uppercase tracking-[0.3em]">
        Searching for the perfect narrative...
      </p>
    </div>

    {/* Style override for reverse spin */}
    <style jsx>{`
      @keyframes spin-reverse {
        to { transform: rotate(-360deg); }
      }
      .animate-spin-reverse {
        animation: spin-reverse 2s linear infinite;
      }
    `}</style>
  </div>
);

export default AIProcessingLoader;
