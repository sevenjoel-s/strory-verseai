import React from 'react';

export const BrandLogo: React.FC<{ size?: number; compact?: boolean }> = ({
  size = 34,
  compact = false,
}) => (
  <span className="inline-flex items-center gap-2.5 select-none shrink-0">
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="svBookGrad" x1="8" y1="16" x2="56" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0066FF" />
          <stop offset="100%" stopColor="#8A2BE2" />
        </linearGradient>
        <linearGradient id="svQuillGrad" x1="32" y1="8" x2="52" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#00E6FF" />
          <stop offset="100%" stopColor="#FF9800" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#0B0F2D" />
      <path
        d="M11 22C19 18 27 20 32 25C37 20 45 18 53 22V47C45 43 37 45 32 50C27 45 19 43 11 47V22Z"
        fill="url(#svBookGrad)"
        stroke="#00E6FF"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M32 25V50" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M47 10C38 16 33 26 30 37C38 33 46 25 51 14L47 10Z"
        fill="url(#svQuillGrad)"
      />
      <path
        d="M20 12L21.5 15.5L25 17L21.5 18.5L20 22L18.5 18.5L15 17L18.5 15.5L20 12Z"
        fill="#00E6FF"
      />
      <circle cx="51" cy="31" r="2" fill="#FF9800" />
    </svg>
    {!compact && (
      <span className="font-extrabold tracking-tight text-lg whitespace-nowrap text-[#0B0F2D] dark:text-white">
        Story Verse <span className="text-[#0066FF] dark:text-[#00E6FF]">AI</span>
      </span>
    )}
  </span>
);
