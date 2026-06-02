import React from 'react';
import { cn } from '../../utils/cn';

const PageContainer = ({ 
  children, 
  className, 
  title, 
  subtitle, 
  actions,
  maxWidth = 'max-w-5xl'
}) => {
  return (
    <div className={cn("space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700", className)}>
      {(title || actions) && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            {title && (
              <h1 className="text-3xl font-black text-gray-900 tracking-tighter uppercase leading-none">
                {title}
              </h1>
            )}
            {subtitle && (
              <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-2">
                {subtitle}
              </p>
            )}
          </div>
          {actions && (
            <div className="flex items-center gap-3">
              {actions}
            </div>
          )}
        </div>
      )}
      
      <div className={cn(maxWidth, "mx-auto")}>
        {children}
      </div>
    </div>
  );
};

export default PageContainer;
