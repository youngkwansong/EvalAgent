import React from 'react';
import { cn } from '@/lib/utils';

interface InputProps {
  className?: string;
  label?: string;
  [key: string]: any;
}

export function Input({ className, label, ...props }: InputProps) {
  return (
    <div className="space-y-2">
      {label && <label className="text-sm font-medium text-zinc-700">{label}</label>}
      <input 
        className={cn(
          "flex h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm ring-offset-white file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )} 
        {...props} 
      />
    </div>
  );
}

interface SliderProps {
  className?: string;
  label?: string;
  valueDisplay?: string | number;
  [key: string]: any;
}

export function Slider({ className, label, valueDisplay, ...props }: SliderProps) {
  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center">
        {label && <label className="text-sm font-medium text-zinc-700">{label}</label>}
        {valueDisplay !== undefined && <span className="text-xs font-mono text-zinc-500">{valueDisplay}</span>}
      </div>
      <input 
        type="range"
        className={cn(
          "w-full h-2 bg-zinc-200 rounded-lg appearance-none cursor-pointer accent-zinc-900",
          className
        )} 
        {...props} 
      />
    </div>
  );
}
