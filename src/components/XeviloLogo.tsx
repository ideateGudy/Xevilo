import React from 'react';

interface XeviloLogoProps {
  className?: string;
  showWordmark?: boolean;
  label?: string;
}

export const XeviloLogo: React.FC<XeviloLogoProps> = ({
  className = 'h-6 w-6',
  showWordmark = true,
  label = 'Xevilo',
}) => {
  return (
    <span className="inline-flex items-center gap-2 text-[var(--color-text-primary)] select-none">
      <svg
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className={`${className} shrink-0`}
      >
        {/* Precision crop-frame corners */}
        <path
          d="M4 10V6a2 2 0 0 1 2-2h4M22 4h4a2 2 0 0 1 2 2v4M28 22v4a2 2 0 0 1-2 2h-4M10 28H6a2 2 0 0 1-2-2v-4"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Geometric X monogram */}
        <path
          d="M11 11l10 10M21 11L11 21"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
      {showWordmark && (
        <span className="text-[13px] font-semibold tracking-tight">{label}</span>
      )}
    </span>
  );
};
