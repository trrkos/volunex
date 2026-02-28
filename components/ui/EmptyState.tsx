import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

export type EmptyStateProps = {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
};

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  action,
  className,
}) => {
  return (
    <div
      className={cn(
        'text-center py-20 bg-white rounded-[2rem] border-2 border-dashed border-stone-200',
        className
      )}
    >
      {Icon && (
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-stone-50 text-stone-300 mb-6">
          <Icon size={32} />
        </div>
      )}
      <div className="text-stone-900 font-serif text-2xl mb-2">{title}</div>
      {description && (
        <div className="text-stone-500 text-base mb-8 font-light">{description}</div>
      )}
      {action}
    </div>
  );
};

