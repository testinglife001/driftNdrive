import React from 'react';
import { Card, CardContent } from '../../ui/Card';
import { cn } from '../../../utils/cn';
import { TrendingUp, TrendingDown } from 'lucide-react';

const SocialAnalyticsCard = ({ 
  title, 
  value, 
  trend, 
  trendValue, 
  icon: Icon, 
  color = 'bg-blue-600' 
}) => {
  const isPositive = trend === 'up';

  return (
    <Card className="relative overflow-hidden group">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-1">{title}</p>
            <h3 className="text-2xl font-black text-gray-900 tracking-tighter">{value}</h3>
          </div>
          <div className={cn("p-3 rounded-xl transition-transform duration-300 group-hover:scale-110 shadow-lg", color)}>
            <Icon size={20} className="text-white" />
          </div>
        </div>
        
        <div className="mt-4 flex items-center gap-2">
          <div className={cn(
            "flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg text-[9px] font-black uppercase",
            isPositive ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"
          )}>
            {isPositive ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
            {trendValue}%
          </div>
          <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">vs last period</span>
        </div>
      </CardContent>
      
      {/* Decorative background element */}
      <div className="absolute -right-4 -bottom-4 opacity-[0.03] group-hover:opacity-[0.05] transition-opacity">
         <Icon size={100} />
      </div>
    </Card>
  );
};

export default SocialAnalyticsCard;
