import React from 'react';
import type { FormErrorItem } from '../../hooks/useFormError';

export interface FormErrorProps {
  errors: FormErrorItem[];
  className?: string;
}

/**
 * Renders form errors with role="alert" and aria-live="polite" for accessibility.
 */
export const FormError: React.FC<FormErrorProps> = ({ errors, className = '' }) => {
  if (!errors.length) return null;
  return (
    <div
      role="alert"
      aria-live="polite"
      className={`rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-3 text-sm text-rose-800 ${className}`}
    >
      <ul className="list-disc list-inside space-y-1">
        {errors.map((e, i) => (
          <li key={i}>{e.message}</li>
        ))}
      </ul>
    </div>
  );
};
