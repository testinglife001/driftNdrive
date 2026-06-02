import React from 'react';
import { cn } from '../../utils/cn';

const Skeleton = ({ className, ...props }) => {
  return (
    <div
      className={cn('animate-pulse rounded-md bg-gray-200/60 dark:bg-gray-800/60', className)}
      {...props}
    />
  );
};

export { Skeleton };
