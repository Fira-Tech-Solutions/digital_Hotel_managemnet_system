import { ReactNode } from 'react';

interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: 'center' | 'left';
  light?: boolean;
  children?: ReactNode;
}

export function SectionHeader({
  title,
  subtitle,
  align = 'center',
  light = false,
  children,
}: SectionHeaderProps) {
  return (
    <div className={`mb-10 sm:mb-12 ${align === 'center' ? 'text-center' : 'text-left'}`}>
      <h2
        className={`font-display text-3xl sm:text-4xl font-semibold leading-tight tracking-tight mb-3 ${
          light ? 'text-white' : 'text-[#0F172A]'
        }`}
      >
        {title}
      </h2>
      {subtitle && (
        <p
          className={`text-sm sm:text-base font-normal leading-relaxed max-w-2xl ${
            align === 'center' ? 'mx-auto' : ''
          } ${light ? 'text-white/80' : 'text-[#475569]'}`}
        >
          {subtitle}
        </p>
      )}
      {children}
    </div>
  );
}
