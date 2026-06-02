import React from 'react';
import { cn } from '../../utils/cn';

const Loader = ({ className, size = 'md', variant = 'primary' }) => {
  const sizes = {
    sm: 'w-4 h-4 border-2',
    md: 'w-8 h-8 border-3',
    lg: 'w-12 h-12 border-4',
  };

  const variants = {
    primary: 'border-blue-600 border-t-transparent',
    secondary: 'border-gray-400 border-t-transparent',
    white: 'border-white border-t-transparent',
  };

  return (
    <div className={cn('flex flex-col items-center justify-center gap-4', className)}>
      <div className={cn(
        'rounded-full animate-spin',
        sizes[size],
        variants[variant]
      )} />
      {size === 'lg' && (
        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] animate-pulse">
          Processing...
        </p>
      )}
    </div>
  );
};

const FullPageLoader = () => (
  <div className="fixed inset-0 bg-white/80 backdrop-blur-sm z-50 flex items-center justify-center">
    <Loader size="lg" />
  </div>
);

export { Loader, FullPageLoader };
