import { forwardRef, type ButtonHTMLAttributes } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'icon' | 'chip';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  active?: boolean;
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  accent: 'btn-accent',
  icon: 'btn-icon',
  chip: 'btn-chip',
};

const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: 'px-4 py-1.5 text-xs',
  md: 'px-5 py-2.5 text-sm',
  lg: 'px-7 py-3.5 text-sm',
};

/**
 * Reusable NAVARAS luminous pill button matching the global "Trendy Button Design" system.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', active, className = '', type = 'button', ...props }, ref) => {
    const sizeCls = variant === 'icon' || variant === 'chip' ? '' : SIZE_CLASS[size];
    return (
      <button
        ref={ref}
        type={type}
        data-active={active ? 'true' : undefined}
        className={`${VARIANT_CLASS[variant]} ${sizeCls} ${className}`.trim()}
        {...props}
      />
    );
  }
);

Button.displayName = 'Button';
