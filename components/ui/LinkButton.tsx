import React from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { cn } from '../../utils/cn';

type LinkButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost';
type LinkButtonSize = 'sm' | 'md' | 'lg';

export type LinkButtonProps = LinkProps & {
  variant?: LinkButtonVariant;
  size?: LinkButtonSize;
  className?: string;
};

const variantClass: Record<LinkButtonVariant, string> = {
  primary:
    'bg-stone-900 text-white hover:bg-stone-800 shadow-lg shadow-stone-900/10',
  secondary:
    'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50 hover:text-stone-900 shadow-sm',
  outline:
    'bg-transparent text-stone-700 border border-stone-200 hover:bg-stone-50 hover:border-stone-300',
  ghost: 'bg-transparent text-stone-600 hover:bg-stone-50 hover:text-stone-900',
};

const sizeClass: Record<LinkButtonSize, string> = {
  sm: 'px-4 py-2 text-sm rounded-xl',
  md: 'px-6 py-3 text-sm rounded-xl',
  lg: 'px-8 py-4 text-base rounded-xl',
};

export const LinkButton: React.FC<LinkButtonProps> = ({
  className,
  variant = 'primary',
  size = 'md',
  ...props
}) => {
  return (
    <Link
      className={cn(
        'inline-flex items-center justify-center gap-2 font-medium transition-all active:scale-[0.99]',
        sizeClass[size],
        variantClass[variant],
        className
      )}
      {...props}
    />
  );
};

