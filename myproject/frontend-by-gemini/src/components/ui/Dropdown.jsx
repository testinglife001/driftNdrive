import React from 'react';
import { Menu, Transition } from '@headlessui/react';
import { Fragment } from 'react';
import { cn } from '../../utils/cn';
import { ChevronDown } from 'lucide-react';

const Dropdown = ({ 
  trigger, 
  items, 
  align = 'right', 
  className,
  triggerClassName
}) => {
  const alignmentClasses = {
    left: 'left-0 origin-top-left',
    right: 'right-0 origin-top-right',
  };

  return (
    <Menu as="div" className={cn("relative inline-block text-left", className)}>
      <div>
        <Menu.Button className={cn(
          "inline-flex w-full justify-center items-center gap-2 rounded-lg bg-white px-4 py-2 text-[11px] font-black uppercase tracking-widest text-gray-700 border border-gray-200 hover:bg-gray-50 transition-all",
          triggerClassName
        )}>
          {trigger}
          <ChevronDown className="-mr-1 ml-1 h-4 w-4 text-gray-400" aria-hidden="true" />
        </Menu.Button>
      </div>

      <Transition
        as={Fragment}
        enter="transition ease-out duration-100"
        enterFrom="transform opacity-0 scale-95"
        enterTo="transform opacity-100 scale-100"
        leave="transition ease-in duration-75"
        leaveFrom="transform opacity-100 scale-100"
        leaveTo="transform opacity-0 scale-95"
      >
        <Menu.Items className={cn(
          "absolute mt-2 w-56 rounded-xl bg-white shadow-[0_10px_40px_-10px_rgba(0,0,0,0.1)] ring-1 ring-black ring-opacity-5 focus:outline-none z-50 overflow-hidden border border-gray-100",
          alignmentClasses[align]
        )}>
          <div className="py-1">
            {items.map((item, index) => (
              <Menu.Item key={index}>
                {({ active }) => (
                  <button
                    onClick={item.onClick}
                    className={cn(
                      active ? 'bg-gray-50 text-blue-600' : 'text-gray-700',
                      'group flex w-full items-center gap-3 px-4 py-3 text-[10px] font-bold uppercase tracking-wider transition-colors border-b last:border-none border-gray-50'
                    )}
                  >
                    {item.icon && <span className={cn("transition-colors", active ? "text-blue-600" : "text-gray-400")}>{item.icon}</span>}
                    {item.label}
                  </button>
                )}
              </Menu.Item>
            ))}
          </div>
        </Menu.Items>
      </Transition>
    </Menu>
  );
};

export default Dropdown;
