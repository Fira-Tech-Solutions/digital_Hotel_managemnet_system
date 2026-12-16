import { Link } from 'react-router-dom';
import { ReactNode } from 'react';

interface ButtonProps {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'gold' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  href?: string;
  onClick?: () => void;
  className?: string;
  type?: 'button' | 'submit';
  disabled?: boolean;
}

const base =
  'inline-flex items-center justify-center rounded-xl font-sans font-semibold tracking-[0.12em] uppercase transition-all duration-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

const variants = {
  primary:
    'bg-[#3D4F24] text-white hover:bg-[#5D7430] active:bg-[#1F2912] shadow-sm shadow-[#3D4F24]/20',
  gold:
    'bg-[#E59A1C] text-[#1F2912] hover:bg-[#3D4F24] hover:text-white active:bg-[#1F2912] shadow-sm shadow-[#3D4F24]/20',
  secondary:
    'border border-[#3D4F24]/30 text-[#3D4F24] bg-white hover:bg-[#3D4F24] hover:text-white hover:border-[#3D4F24]',
  ghost: 'text-[#3D4F24]/80 hover:text-[#3D4F24] underline-offset-4 hover:underline',
};

const sizes = {
  sm: 'px-4 py-2 text-[11px]',
  md: 'px-6 py-3 text-xs',
  lg: 'px-8 py-3.5 text-xs',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  href,
  onClick,
  className = '',
  type = 'button',
  disabled,
}: ButtonProps) {
  const classes = `${base} ${variants[variant]} ${sizes[size]} ${className}`;

  if (href) {
    return (
      <Link to={href} className={classes} role="button">
        {children}
      </Link>
    );
  }

  return (
    <button type={type} onClick={onClick} className={classes} disabled={disabled}>
      {children}
    </button>
  );
}
