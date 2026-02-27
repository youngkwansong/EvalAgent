import React from 'react';
import { cn } from '@/lib/utils';
import { motion } from 'motion/react';

interface CardProps {
  className?: string;
  children?: React.ReactNode;
  [key: string]: any;
}

export function Card({ className, ...props }: CardProps) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("bg-white rounded-xl border border-zinc-200 shadow-sm overflow-hidden", className)} 
      {...props} 
    />
  );
}

export function CardHeader({ className, ...props }: CardProps) {
  return <div className={cn("px-6 py-4 border-b border-zinc-100", className)} {...props} />;
}

export function CardTitle({ className, ...props }: { className?: string; children?: React.ReactNode; [key: string]: any }) {
  return <h3 className={cn("text-lg font-semibold text-zinc-900", className)} {...props} />;
}

export function CardContent({ className, ...props }: CardProps) {
  return <div className={cn("p-6", className)} {...props} />;
}
