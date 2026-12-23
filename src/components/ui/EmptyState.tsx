'use client';

import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  action,
}) => (
  <div className="surface-card p-8 text-center flex flex-col items-center justify-center gap-2.5">
    <div className="w-12 h-12 rounded-2xl bg-[#EEF3F0] text-[#0F7A4A] flex items-center justify-center">
      <Icon className="w-6 h-6" />
    </div>
    <h4 className="text-base font-bold text-[#1C2421]">{title}</h4>
    <p className="text-sm text-[#5A6C63] max-w-sm">{description}</p>
    {action && <div className="mt-1">{action}</div>}
  </div>
);
