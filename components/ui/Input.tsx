import React from 'react';
import { cn } from '../../utils/cn';

export type InputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'size'
> & {
  icon?: React.ElementType;
};

/**
 * Lightweight input without a visible label.
 * Provide `aria-label` (or `aria-labelledby`) for accessibility.
 */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, icon: Icon, ...props }, ref) => {
    return (
      <div className="relative group">
        {Icon && (
          <Icon
            className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400 group-focus-within:text-stone-900 transition-colors"
            size={18}
          />
        )}
        <input
          ref={ref}
          className={cn(
            'w-full bg-white border border-stone-200 rounded-xl text-sm focus:outline-none focus:border-stone-900 transition-all placeholder:text-stone-400 shadow-sm focus:shadow-md',
            Icon ? 'pl-11 pr-4 py-2.5' : 'px-4 py-2.5',
            className
          )}
          {...props}
        />
      </div>
    );
  }
);
Input.displayName = 'Input';

