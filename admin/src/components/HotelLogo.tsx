import React from 'react';

interface HotelLogoProps {
  variant?: 'full' | 'icon' | 'badge';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export const HotelLogo: React.FC<HotelLogoProps> = ({
  variant = 'full',
  size = 'md',
  className = '',
}) => {
  const sizeMap = {
    sm: { iconSize: 32 },
    md: { iconSize: 40 },
    lg: { iconSize: 56 },
    xl: { iconSize: 88 },
  };

  const currentSize = sizeMap[size];

  if (variant === 'icon') {
    return (
      <div className={`inline-flex items-center justify-center ${className}`}>
        <img
          src="/logo.png"
          alt="Melka Adama Hotel"
          width={currentSize.iconSize}
          height={currentSize.iconSize}
          className="rounded-xl bg-white p-0.5 object-contain shadow-sm flex-shrink-0 border border-[#E59A1C]/30"
        />
      </div>
    );
  }

  if (variant === 'badge') {
    return (
      <div className={`flex flex-col items-center justify-center p-4 text-center ${className}`}>
        <div className="w-20 h-20 rounded-2xl bg-white border border-[#E59A1C]/40 flex items-center justify-center mb-3 shadow-inner p-1.5">
          <img src="/logo.png" alt="Melka Adama Hotel" className="w-full h-full object-contain" />
        </div>
        <span className="font-serif-luxury tracking-[0.14em] text-sm font-bold text-[#1F2912] uppercase">
          Melka Adama Hotel
        </span>
        <span className="text-[10px] font-semibold text-[#E59A1C] tracking-widest uppercase mt-1">
          3-Star Operations
        </span>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-3 min-w-0 ${className}`}>
      <img
        src="/logo.png"
        alt="Melka Adama Hotel"
        width={currentSize.iconSize}
        height={currentSize.iconSize}
        className="rounded-xl bg-white p-0.5 object-contain shadow-sm flex-shrink-0 border border-[#E59A1C]/40"
      />
      <div className="flex flex-col min-w-0">
        <span className="text-[#FFFFFF] font-serif-luxury font-bold text-sm tracking-tight leading-tight truncate">
          Melka Adama Hotel
        </span>
        <span className="text-[#F6CE55] text-[10px] font-semibold tracking-wider uppercase truncate">
          Management Portal
        </span>
      </div>
    </div>
  );
};
