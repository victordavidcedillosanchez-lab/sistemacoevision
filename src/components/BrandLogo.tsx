import React, { useState } from 'react';
import { Glasses } from 'lucide-react';
import { OPTICAL_LOGO_SRC } from '../data/seedData';

interface BrandLogoProps {
  alt: string;
  className?: string;
  fallbackText?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  alt,
  className = 'h-10 w-auto object-contain',
  fallbackText = 'COE Visión Lux',
}) => {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div className="inline-flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white shrink-0">
          <Glasses className="h-4 w-4" />
        </div>
        <span className="font-display text-sm font-bold tracking-tight text-slate-900">
          {fallbackText}
        </span>
      </div>
    );
  }

  return (
    <img
      src={OPTICAL_LOGO_SRC}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
};
