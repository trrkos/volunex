import React from 'react';
import { cn } from '../../utils/cn';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
};

const variantClass: Record<ButtonVariant, string> = {
  primary:
    'bg-stone-900 text-white hover:bg-stone-800 shadow-lg shadow-stone-900/10',
  secondary:
    'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50 hover:text-stone-900 shadow-sm',
  outline:
    'bg-transparent text-stone-700 border border-stone-200 hover:bg-stone-50 hover:border-stone-300',
  ghost: 'bg-transparent text-stone-600 hover:bg-stone-50 hover:text-stone-900',
  danger:
    'bg-red-600 text-white hover:bg-red-700 shadow-lg shadow-red-600/15',
};

const sizeClass: Record<ButtonSize, string> = {
  sm: 'px-4 py-2 text-sm rounded-xl',
  md: 'px-6 py-3 text-sm rounded-xl',
  lg: 'px-8 py-4 text-base rounded-xl',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      type = 'button',
      disabled,
      loading,
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;
    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-disabled={isDisabled || undefined}
        aria-busy={loading || undefined}
        className={cn(
          'inline-flex items-center justify-center gap-2 font-medium transition-all active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed',
          sizeClass[size],
          variantClass[variant],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export type IconButtonProps = Omit<ButtonProps, 'size'> & {
  'aria-label': string;
  size?: 'sm' | 'md';
};

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    { className, variant = 'secondary', size = 'md', type = 'button', ...props },
    ref
  ) => {
    const square =
      size === 'sm' ? 'w-10 h-10 rounded-xl' : 'w-11 h-11 rounded-2xl';

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center transition-all active:scale-[0.99]',
          square,
          variantClass[variant],
          className
        )}
        {...props}
      />
    );
  }
);
IconButton.displayName = 'IconButton';

