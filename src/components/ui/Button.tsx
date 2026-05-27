'use client';

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

type Variant = 'primary' | 'ghost' | 'danger' | 'secondary';
type Size = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const base =
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-black focus-visible:ring-flow-pink ' +
  'disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none';

const sizes: Record<Size, string> = {
  sm: 'px-4 py-2 text-sm',
  md: 'px-6 py-3 text-base',
  lg: 'px-8 py-4 text-lg',
};

const variants: Record<Variant, string> = {
  primary:
    'text-white bg-gradient-to-br from-[#FF3D7F] to-[#FF7847] ' +
    'hover:-translate-y-px hover:shadow-[0_10px_30px_rgba(255,61,127,0.4)]',
  secondary:
    'text-white bg-white/10 border border-white/10 hover:bg-white/15',
  ghost:
    'text-white border border-white/10 hover:bg-white/5',
  danger:
    'text-white bg-gradient-to-br from-red-500 to-red-600 ' +
    'hover:-translate-y-px hover:shadow-[0_10px_30px_rgba(239,68,68,0.4)]',
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    fullWidth = false,
    leftIcon,
    rightIcon,
    disabled,
    className = '',
    children,
    type = 'button',
    ...rest
  },
  ref
) {
  const isDisabled = disabled || loading;
  const cls = [
    base,
    sizes[size],
    variants[variant],
    fullWidth ? 'w-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button ref={ref} type={type} className={cls} disabled={isDisabled} {...(loading ? { 'aria-busy': true } : {})} {...rest}>
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
      ) : (
        leftIcon
      )}
      <span>{children}</span>
      {!loading && rightIcon}
    </button>
  );
});

export default Button;
