import React from 'react';
import { cn } from '../../utils/cn';

type TextAreaFieldProps = {
  label: string;
  icon?: React.ElementType;
  hint?: string;
  error?: string | null;
  containerClassName?: string;
} & React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export const TextAreaField = React.forwardRef<
  HTMLTextAreaElement,
  TextAreaFieldProps
>(
  (
    {
      label,
      icon: Icon,
      hint,
      error,
      containerClassName,
      className,
      id,
      ...props
    },
    ref
  ) => {
    const areaId = id ?? `ta_${label.toLowerCase().replace(/\s+/g, '_')}`;
    const describedBy = error ? `${areaId}_error` : hint ? `${areaId}_hint` : undefined;

    return (
      <div className={cn('mb-5', containerClassName)}>
        <label
          htmlFor={areaId}
          className="block text-xs font-bold uppercase text-stone-400 mb-2 ml-1"
        >
          {label}
        </label>
        <div className="relative group">
          {Icon && (
            <Icon
              className="absolute left-6 top-6 text-stone-400 group-focus-within:text-stone-900 transition-colors"
              size={20}
            />
          )}
          <textarea
            ref={ref}
            id={areaId}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={describedBy}
            className={cn(
              'w-full bg-stone-50 border border-stone-200 rounded-2xl focus:outline-none focus:border-stone-900 transition-colors resize-none leading-relaxed text-stone-700',
              Icon ? 'pl-14 pr-6 py-6' : 'p-6',
              error ? 'border-red-200 focus:border-red-500' : '',
              className
            )}
            {...props}
          />
        </div>
        {error ? (
          <div id={`${areaId}_error`} className="mt-2 text-xs text-red-600">
            {error}
          </div>
        ) : hint ? (
          <div id={`${areaId}_hint`} className="mt-2 text-xs text-stone-400">
            {hint}
          </div>
        ) : null}
      </div>
    );
  }
);
TextAreaField.displayName = 'TextAreaField';

