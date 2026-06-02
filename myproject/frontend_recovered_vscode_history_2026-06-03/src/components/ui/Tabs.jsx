import React from 'react';
import { Tab } from '@headlessui/react';
import { cn } from '../../utils/cn';

const Tabs = ({ categories, children, className }) => {
  return (
    <Tab.Group>
      <Tab.List className={cn("flex space-x-1 rounded-xl bg-gray-100 p-1", className)}>
        {categories.map((category) => (
          <Tab
            key={category}
            className={({ selected }) =>
              cn(
                'w-full rounded-lg py-2.5 text-[10px] font-black uppercase tracking-widest leading-5 transition-all outline-none',
                selected
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-400 hover:bg-white/[0.12] hover:text-gray-600'
              )
            }
          >
            {category}
          </Tab>
        ))}
      </Tab.List>
      <Tab.Panels className="mt-6">
        {React.Children.map(children, (child, idx) => (
          <Tab.Panel
            key={idx}
            className={cn(
              'rounded-xl bg-white focus:outline-none'
            )}
          >
            {child}
          </Tab.Panel>
        ))}
      </Tab.Panels>
    </Tab.Group>
  );
};

export default Tabs;
