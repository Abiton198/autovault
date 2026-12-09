import React from 'react';

interface PartVisualSvgProps {
  type?: string;
  className?: string;
}

/**
 * Renders clean vector technical illustrations for automotive part categories.
 */
export const PartVisualSvg: React.FC<PartVisualSvgProps> = ({
  type = 'general',
  className = 'w-12 h-12',
}) => {
  const normalized = type.toLowerCase();

  if (normalized.includes('brake')) {
    return (
      <svg viewBox="0 0 64 64" className={className} fill="none">
        <rect width="64" height="64" rx="14" className="fill-amber-500/10" />
        <circle cx="32" cy="32" r="20" className="stroke-amber-400" strokeWidth="3" />
        <circle cx="32" cy="32" r="9" className="stroke-slate-300" strokeWidth="2.5" />
        <path
          d="M44 14C51 19 54 28 52 37L43 34C44 28 42 23 38 20L44 14Z"
          className="fill-amber-500/40 stroke-amber-300"
          strokeWidth="2"
        />
      </svg>
    );
  }

  if (normalized.includes('filter')) {
    return (
      <svg viewBox="0 0 64 64" className={className} fill="none">
        <rect width="64" height="64" rx="14" className="fill-sky-500/10" />
        <rect
          x="18"
          y="14"
          width="28"
          height="36"
          rx="5"
          className="stroke-sky-400 fill-sky-500/20"
          strokeWidth="2.5"
        />
        <line x1="24" y1="20" x2="24" y2="44" className="stroke-sky-300" strokeWidth="2" />
        <line x1="32" y1="20" x2="32" y2="44" className="stroke-sky-300" strokeWidth="2" />
        <line x1="40" y1="20" x2="40" y2="44" className="stroke-sky-300" strokeWidth="2" />
      </svg>
    );
  }

  if (normalized.includes('battery')) {
    return (
      <svg viewBox="0 0 64 64" className={className} fill="none">
        <rect width="64" height="64" rx="14" className="fill-emerald-500/10" />
        <rect
          x="14"
          y="20"
          width="36"
          height="26"
          rx="4"
          className="stroke-emerald-400 fill-emerald-500/20"
          strokeWidth="2.5"
        />
        <rect x="19" y="15" width="6" height="5" rx="1" className="fill-emerald-400" />
        <rect x="39" y="15" width="6" height="5" rx="1" className="fill-emerald-400" />
        <path d="M33 26L28 34H33L31 40L36 32H31L33 26Z" className="fill-amber-400" />
      </svg>
    );
  }

  if (normalized.includes('ignition') || normalized.includes('spark')) {
    return (
      <svg viewBox="0 0 64 64" className={className} fill="none">
        <rect width="64" height="64" rx="14" className="fill-violet-500/10" />
        <rect x="27" y="12" width="10" height="14" rx="2" className="stroke-violet-400" strokeWidth="2.5" />
        <rect x="24" y="26" width="16" height="12" rx="2" className="fill-violet-500/30 stroke-violet-300" strokeWidth="2" />
        <path d="M29 38V48L32 52L35 48V38" className="stroke-amber-400" strokeWidth="2.5" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 64 64" className={className} fill="none">
      <rect width="64" height="64" rx="14" className="fill-amber-500/10" />
      <circle cx="32" cy="32" r="14" className="stroke-amber-400" strokeWidth="3" />
      <circle cx="32" cy="32" r="5" className="fill-amber-400" />
      <path
        d="M32 12V17M32 47V52M12 32H17M47 32H52M18 18L21.5 21.5M42.5 42.5L46 46M46 18L42.5 21.5M21.5 42.5L18 46"
        className="stroke-amber-300"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
};
