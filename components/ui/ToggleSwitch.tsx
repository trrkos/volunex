import React from 'react';
import { cn } from '../../utils/cn';

type ToggleSwitchProps = {
  label: string;
  enabled: boolean;
  onChange: (val: boolean) => void;
  className?: string;
};

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  label,
  enabled,
  onChange,
  className,
}) => (
  <div className={cn('flex items-center justify-between py-4 border-b border-stone-50 last:border-0', className)}>
    <span className="text-sm font-medium text-stone-700">{label}</span>
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={() => onChange(!enabled)}
      className={cn(
        'w-12 h-7 rounded-full transition-colors duration-300 relative focus:outline-none focus:ring-2 focus:ring-stone-900/30',
        enabled ? 'bg-stone-900' : 'bg-stone-200'
      )}
    >
      <div
        className={cn(
          'w-5 h-5 bg-white rounded-full shadow-md absolute top-1 transition-transform duration-300',
          enabled ? 'left-6' : 'left-1'
        )}
      />
    </button>
  </div>
);

