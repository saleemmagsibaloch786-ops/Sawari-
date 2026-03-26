import React from 'react';
import { motion } from 'motion/react';
import { Bus } from 'lucide-react';

interface LoadingSpinnerProps {
  fullScreen?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export default function LoadingSpinner({ fullScreen = false, size = 'md' }: LoadingSpinnerProps) {
  const sizes = {
    sm: 'w-12 h-12',
    md: 'w-20 h-20',
    lg: 'w-28 h-28'
  };

  const iconSizes = {
    sm: 14,
    md: 20,
    lg: 28
  };

  const containerClasses = fullScreen 
    ? "fixed inset-0 bg-slate-900/40 backdrop-blur-md z-[100] flex items-center justify-center"
    : "flex items-center justify-center p-8";

  return (
    <div className={containerClasses}>
      <div className={`relative ${sizes[size]} flex items-center justify-center`}>
        {/* Road Surface (The Ring) */}
        <div className="absolute inset-0 border-[10px] border-slate-800 rounded-full shadow-inner" />
        
        {/* Road Center Line */}
        <div className="absolute inset-0 border border-dashed border-white/10 rounded-full m-[4px]" />
        
        {/* Moving Bus (Attached to the "Clock Hand") */}
        <motion.div
          className="absolute inset-0"
          animate={{ rotate: 360 }}
          transition={{
            duration: 3,
            repeat: Infinity,
            ease: "linear"
          }}
        >
          {/* The Bus positioned exactly in the middle of the road track */}
          <div 
            className="absolute left-1/2 -translate-x-1/2"
            style={{ top: '5px', transform: 'translate(-50%, -50%)' }}
          >
            <Bus 
              size={iconSizes[size]} 
              className="text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.8)]" 
            />
          </div>
        </motion.div>

        {/* Center Hub */}
        <div className="w-3 h-3 bg-slate-800 rounded-full flex items-center justify-center shadow-lg">
          <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
        </div>
      </div>
    </div>
  );
}
