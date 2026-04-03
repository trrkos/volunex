import React from 'react';
import { cn } from '../../utils/cn';

export type InputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'size'
> & {
  icon?: React.ElementType;
  /** When provided, sets aria-invalid=true. Pass the error message id via aria-describedby for full a11y. */
  error?: string;
};

/**
 * Lightweight input without a visible label.
 * Provide `aria-label` (or `aria-labelledby`) for accessibility.
 * Supports: aria-invalid (via `error` prop), aria-required (via `required`), aria-describedby.
 */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, icon: Icon, error, ...props }, ref) => {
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
          aria-invalid={error ? true : props['aria-invalid']}
          aria-required={props.required || props['aria-required']}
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

