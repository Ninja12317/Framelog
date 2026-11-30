import React from 'react';
import { ArrowRight, Plus } from 'lucide-react';

export const FrameLogMark: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="40" height="40" rx="12" className="fill-[#111114] dark:fill-[#1A1A20]" />
    <rect
      x="0.75"
      y="0.75"
      width="38.5"
      height="38.5"
      rx="11.25"
      className="stroke-zinc-800 dark:stroke-white/12"
      strokeWidth="1.5"
    />
    <path
      d="M11.5 10.5H27C27.8284 10.5 28.5 11.1716 28.5 12V16H16.5V19H25V23.5H16.5V29.5H11.5V10.5Z"
      fill="#FFFFFF"
    />
    <circle cx="26.5" cy="26.5" r="4.5" fill="#E5F73B" />
    <path d="M25.4 24.7L28.5 26.5L25.4 28.3V24.7Z" fill="#09090B" />
  </svg>
);

/**
 * Minimal 3-ray volt-yellow spark doodle floating neatly above highlighted words.
 */
export const SparkAccent: React.FC<{ className?: string }> = ({ className = 'w-6 h-5' }) => (
  <svg
    viewBox="0 0 28 22"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M7 18L4.5 7.5"
      className="stroke-[#687400] dark:stroke-[#E5F73B]"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
    <path
      d="M14.5 15.5L15.5 3.5"
      className="stroke-[#687400] dark:stroke-[#E5F73B]"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
    <path
      d="M20.5 18.5L25.5 11.5"
      className="stroke-[#687400] dark:stroke-[#E5F73B]"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * 8-point volt starburst icon used on the Welcome screen.
 */
export const VoltStarburst: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M16 2L18.4 10.6L26 6L21.4 13.6L30 16L21.4 18.4L26 26L18.4 21.4L16 30L13.6 21.4L6 26L10.6 18.4L2 16L10.6 13.6L6 6L13.6 10.6L16 2Z"
      fill="#E5F73B"
    />
  </svg>
);

interface SignaturePillButtonProps {
  label: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  icon?: 'arrow' | 'plus';
  disabled?: boolean;
  className?: string;
}

export const SignaturePillButton: React.FC<SignaturePillButtonProps> = ({
  label,
  onClick,
  type = 'button',
  icon = 'arrow',
  disabled = false,
  className = '',
}) => {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`group w-full h-14 rounded-full bg-[#111114] dark:bg-[#1E1E24] text-white pl-6 pr-2 flex items-center justify-between border border-zinc-900/15 dark:border-white/10 shadow-lg hover:bg-[#1A1A20] dark:hover:bg-[#25252D] active:scale-[0.99] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5F73B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F3F4F6] dark:focus-visible:ring-offset-[#08080A] disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${className}`}
    >
      <span className="text-[15px] font-semibold tracking-tight whitespace-nowrap">
        {label}
      </span>
      <span className="w-10 h-10 rounded-full bg-[#E5F73B] group-hover:bg-[#D8EB2B] text-[#09090B] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:translate-x-0.5">
        {icon === 'plus' ? (
          <Plus className="w-5 h-5 stroke-[2.4]" aria-hidden="true" />
        ) : (
          <ArrowRight className="w-5 h-5 stroke-[2.4]" aria-hidden="true" />
        )}
      </span>
    </button>
  );
};
