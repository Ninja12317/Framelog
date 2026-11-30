import React, { useEffect } from 'react';

export const BRAND_ICON_SVG_STRING = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <defs>
    <linearGradient id="fl_tile_bg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#17171C"/>
      <stop offset="100%" stop-color="#0A0A0D"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#fl_tile_bg)"/>
  <rect x="1" y="1" width="62" height="62" rx="15" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.5"/>
  <!-- Stylized Film-Frame Monogram "F" in Electric Acid-Lime Volt -->
  <path fill-rule="evenodd" clip-rule="evenodd" d="M16 14.5C16 13.12 17.12 12 18.5 12H38.5C39.88 12 41 13.12 41 14.5V19.5C41 20.88 39.88 22 38.5 22H26.5V27.5H36.5C37.88 27.5 39 28.62 39 30V35C39 36.38 37.88 37.5 36.5 37.5H26.5V49.5C26.5 50.88 25.38 52 24 52H18.5C17.12 52 16 50.88 16 49.5V14.5ZM19.2 16.5V20.5H22.8V16.5H19.2ZM19.2 25.5V29.5H22.8V25.5H19.2ZM19.2 34.5V38.5H22.8V34.5H19.2ZM19.2 43.5V47.5H22.8V43.5H19.2Z" fill="#E5F73B"/>
  <!-- Right Film Bracket Rail in Crisp White -->
  <path fill-rule="evenodd" clip-rule="evenodd" d="M43.5 13.8C43.5 12.8 44.3 12 45.3 12H48.2C49.2 12 50 12.8 50 13.8V35.2C50 36.2 49.2 37 48.2 37H45.3C44.3 37 43.5 36.2 43.5 35.2V13.8ZM45.4 16V19.6H48.1V16H45.4ZM45.4 23V26.6H48.1V23H45.4ZM45.4 30V33.6H48.1V30H45.4Z" fill="#FFFFFF"/>
  <!-- Electric Acid-Lime Play Shutter Accent -->
  <path d="M31.5 40.3C31.5 39.2 32.7 38.55 33.62 39.13L41.4 43.83C42.3 44.37 42.3 45.67 41.4 46.21L33.62 50.91C32.7 51.49 31.5 50.84 31.5 49.74V40.3Z" fill="#E5F73B"/>
  <!-- Sharp Timecode Corner Wedge -->
  <path d="M50 42.5L40.5 52H48.2C49.2 52 50 51.2 50 50.2V42.5Z" fill="#FFFFFF"/>
</svg>`;

export function getBrandFaviconDataUri(): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(BRAND_ICON_SVG_STRING)}`;
}

/**
 * Dynamically injects the exact custom FrameLog SVG brand icon as the browser favicon.
 */
export function useDynamicBrandFavicon(): void {
  useEffect(() => {
    const uri = getBrandFaviconDataUri();
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.type = 'image/svg+xml';
    link.href = uri;
  }, []);
}

interface BrandLogoProps {
  variant?: 'iconOnly' | 'full';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  invertWordmark?: boolean;
}

const SIZE_MAP: Record<NonNullable<BrandLogoProps['size']>, { icon: string; text: string; gap: string }> = {
  sm: { icon: 'w-8 h-8', text: 'text-base', gap: 'gap-2' },
  md: { icon: 'w-9 h-9', text: 'text-lg', gap: 'gap-2.5' },
  lg: { icon: 'w-12 h-12', text: 'text-2xl', gap: 'gap-3' },
  xl: { icon: 'w-20 h-20', text: 'text-3xl', gap: 'gap-4' },
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'full',
  size = 'md',
  className = '',
  invertWordmark = false,
}) => {
  const dims = SIZE_MAP[size];

  const iconEl = (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${dims.icon} shrink-0 drop-shadow-[0_4px_12px_rgba(0,0,0,0.35)]`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fl_tile_grad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#18181E" />
          <stop offset="100%" stopColor="#0A0A0D" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#fl_tile_grad)" />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        stroke="#FFFFFF"
        strokeOpacity="0.14"
        strokeWidth="1.5"
      />
      {/* Stylized Film-Frame Monogram "F" in Electric Acid-Lime Volt */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M16 14.5C16 13.12 17.12 12 18.5 12H38.5C39.88 12 41 13.12 41 14.5V19.5C41 20.88 39.88 22 38.5 22H26.5V27.5H36.5C37.88 27.5 39 28.62 39 30V35C39 36.38 37.88 37.5 36.5 37.5H26.5V49.5C26.5 50.88 25.38 52 24 52H18.5C17.12 52 16 50.88 16 49.5V14.5ZM19.2 16.5V20.5H22.8V16.5H19.2ZM19.2 25.5V29.5H22.8V25.5H19.2ZM19.2 34.5V38.5H22.8V34.5H19.2ZM19.2 43.5V47.5H22.8V43.5H19.2Z"
        fill="#E5F73B"
      />
      {/* Right Film Bracket Rail in Crisp White */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M43.5 13.8C43.5 12.8 44.3 12 45.3 12H48.2C49.2 12 50 12.8 50 13.8V35.2C50 36.2 49.2 37 48.2 37H45.3C44.3 37 43.5 36.2 43.5 35.2V13.8ZM45.4 16V19.6H48.1V16H45.4ZM45.4 23V26.6H48.1V23H45.4ZM45.4 30V33.6H48.1V30H45.4Z"
        fill="#FFFFFF"
      />
      {/* Play Shutter Accent */}
      <path
        d="M31.5 40.3C31.5 39.2 32.7 38.55 33.62 39.13L41.4 43.83C42.3 44.37 42.3 45.67 41.4 46.21L33.62 50.91C32.7 51.49 31.5 50.84 31.5 49.74V40.3Z"
        fill="#E5F73B"
      />
      {/* Timecode Corner Notch */}
      <path d="M50 42.5L40.5 52H48.2C49.2 52 50 51.2 50 50.2V42.5Z" fill="#FFFFFF" />
    </svg>
  );

  if (variant === 'iconOnly') {
    return <span className={`inline-flex items-center justify-center ${className}`}>{iconEl}</span>;
  }

  return (
    <span className={`inline-flex items-center ${dims.gap} whitespace-nowrap shrink-0 ${className}`}>
      {iconEl}
      <span
        className={`${dims.text} font-extrabold tracking-[-0.03em] leading-none ${
          invertWordmark ? 'text-white' : 'text-zinc-950 dark:text-white'
        }`}
      >
        Frame
        <span className={invertWordmark ? 'text-[#E5F73B]' : 'text-[#5C6600] dark:text-[#E5F73B]'}>
          Log
        </span>
      </span>
    </span>
  );
};
