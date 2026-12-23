'use client';

import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string;
  sublabel?: string;
  icon?: LucideIcon;
  tone?: 'neutral' | 'emerald' | 'amber' | 'red';
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = 'neutral',
}) => {
  const toneClasses = {
    neutral: 'bg-white border-[#DCE5E0] text-[#1C2421]',
    emerald: 'bg-[#F0F7F3] border-[#CFE5D9] text-[#0F7A4A]',
    amber: 'bg-[#FFF9ED] border-[#F0DCAD] text-[#B7791F]',
    red: 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]',
  }[tone];

  return (
    <div className={`rounded-2xl p-4 border shadow-[0_2px_10px_-6px_rgba(0,0,0,0.08)] ${toneClasses}`}>
      <div className="flex items-center justify-between gap-2 text-xs text-[#5A6C63] font-medium">
        <span>{label}</span>
        {Icon && <Icon className="w-4 h-4 opacity-75 shrink-0" />}
      </div>
      <div className="text-xl font-bold mt-1 leading-tight">{value}</div>
      {sublabel && <div className="text-xs text-[#5A6C63] mt-1">{sublabel}</div>}
    </div>
  );
};
