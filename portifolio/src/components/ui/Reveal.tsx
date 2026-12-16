import type { FC, ReactNode } from 'react';

interface RevealProps {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}

export const Reveal: FC<RevealProps> = ({ children, className = '' }) => {
  return <div className={className}>{children}</div>;
};
