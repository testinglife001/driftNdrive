import React from 'react';
import { cn } from '../../../utils/cn';

const SocialChart = ({ 
  data = [], 
  height = 200, 
  color = '#2563eb' 
}) => {
  // Simple CSS-based bar chart if Recharts is not available
  // In a real project, we would use Recharts or Chart.js
  
  const max = Math.max(...data.map(d => d.value), 1);

  return (
    <div className="w-full flex items-end gap-2 px-2" style={{ height: `${height}px` }}>
      {data.map((item, index) => {
        const percentage = (item.value / max) * 100;
        return (
          <div key={index} className="flex-1 flex flex-col items-center gap-2 group">
            <div 
              className="w-full rounded-t-lg transition-all duration-500 relative group-hover:opacity-80"
              style={{ 
                height: `${percentage}%`, 
                backgroundColor: color,
                opacity: 0.7 + (percentage / 300) 
              }}
            >
               <div className="absolute -top-6 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-[8px] font-black px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10">
                  {item.value}
               </div>
            </div>
            <span className="text-[8px] font-black text-gray-400 uppercase tracking-tighter truncate w-full text-center">
               {item.label}
            </span>
          </div>
        );
      })}
    </div>
  );
};

export default SocialChart;
