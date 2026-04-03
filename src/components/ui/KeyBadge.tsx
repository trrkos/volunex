import React from 'react';

export const KeyBadge: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <kbd
    className={`inline-flex min-w-[1.5rem] items-center justify-center rounded border border-stone-300 bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-stone-800 shadow-[0_1px_0_0_rgb(28_25_23_/_0.12)] ${className}`}
  >
    {children}
  </kbd>
);
