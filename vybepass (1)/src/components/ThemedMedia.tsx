import { motion } from 'motion/react';
import { useState } from 'react';

interface ThemedEventImageProps {
  src: string;
  alt: string;
  priority?: boolean;
  overlayVariant?: 'hero' | 'card' | 'modal' | 'thumb';
  className?: string;
  imgClassName?: string;
}

export function ThemedEventImage({
  src,
  alt,
  priority = false,
  overlayVariant = 'card',
  className = '',
  imgClassName = '',
}: ThemedEventImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <div className={`relative overflow-hidden bg-[#FCEBD5] ${className}`}>
      {/* Subtle Warm Cream Loading Shimmer */}
      {!loaded && !failed && (
        <div
          aria-hidden="true"
          className="absolute inset-0 cream-shimmer"
        />
      )}

      {!failed ? (
        <img
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover object-center transition-all duration-500 ease-out themed-img-grade ${
            loaded ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.02]'
          } ${imgClassName}`}
        />
      ) : (
        /* Zero-Broken-Image Policy: Styled Cherry Red & Cream Architectural Fallback */
        <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-gradient-to-br from-[#FFF3E0] via-[#FCE4CC] to-[#F3C6BE] text-[#780D24]">
          <svg
            viewBox="0 0 120 80"
            className="w-20 h-14 text-[#B5122A]"
            fill="none"
            aria-hidden="true"
          >
            <rect
              x="16"
              y="14"
              width="88"
              height="52"
              rx="10"
              stroke="currentColor"
              strokeWidth="1.75"
              fill="#FFF9F0"
              fillOpacity="0.85"
            />
            <path
              d="M36 52L54 32L66 44L78 30L92 52H36Z"
              fill="#B5122A"
              fillOpacity="0.18"
              stroke="#B5122A"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <circle cx="44" cy="28" r="4.5" fill="#780D24" fillOpacity="0.65" />
          </svg>
          <span className="mt-1.5 text-[11px] font-semibold tracking-wide text-[#780D24] text-center line-clamp-1">
            {alt}
          </span>
        </div>
      )}

      {/* Subtle Cherry-Cream Theme Color Grading & Legibility Scrims */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#780D24]/[0.05] mix-blend-multiply"
      />
      {overlayVariant === 'hero' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#FFF8EE]/90 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:via-[#FFF8EE]/22 lg:to-[#FFF8EE]/96"
        />
      )}
      {overlayVariant === 'card' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#3F0814]/38 via-transparent to-[#FFF3E0]/10"
        />
      )}
      {overlayVariant === 'modal' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#3F0814]/86 via-[#780D24]/30 to-transparent"
        />
      )}
    </div>
  );
}

interface ThemedAvatarProps {
  initials: string;
  size?: 'sm' | 'md' | 'lg';
}

export function ThemedAvatar({ initials, size = 'lg' }: ThemedAvatarProps) {
  const dims =
    size === 'sm'
      ? 'w-9 h-9 text-xs rounded-xl'
      : size === 'md'
        ? 'w-11 h-11 text-sm rounded-2xl'
        : 'w-12 h-12 text-base rounded-2xl';

  return (
    <div
      className={`relative ${dims} glass-cta font-display font-bold flex items-center justify-center shrink-0 select-none overflow-hidden`}
    >
      <svg
        viewBox="0 0 48 48"
        className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="38" cy="10" r="14" stroke="#FFF3E0" strokeWidth="1.2" />
        <circle cx="10" cy="40" r="12" stroke="#FFF3E0" strokeWidth="1.2" />
      </svg>
      <span className="relative z-10 tracking-tight text-[#FFF8F0]">{initials}</span>
    </div>
  );
}

export type IllustrationVariant =
  | 'discovery'
  | 'wallet'
  | 'auth'
  | 'notifications'
  | 'institution'
  | 'organizer'
  | 'scanner'
  | 'admin';

interface ThemedIllustrationProps {
  variant: IllustrationVariant;
  compact?: boolean;
  className?: string;
}

export function ThemedIllustration({
  variant,
  compact = false,
  className = '',
}: ThemedIllustrationProps) {
  const sizeClass = compact ? 'w-20 h-16' : 'w-28 h-24';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94, y: 4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className={`inline-flex items-center justify-center rounded-3xl glass-control px-3 py-2.5 select-none ${className}`}
      aria-hidden="true"
    >
      {variant === 'wallet' && (
        <svg viewBox="0 0 120 88" className={sizeClass} fill="none">
          <rect
            x="16"
            y="22"
            width="88"
            height="48"
            rx="12"
            fill="#FFF3E0"
            stroke="#B5122A"
            strokeWidth="2"
          />
          <path
            d="M16 39H104"
            stroke="#B5122A"
            strokeOpacity="0.22"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
          <circle cx="16" cy="39" r="5" fill="#FFF9F0" stroke="#B5122A" strokeWidth="1.5" />
          <circle cx="104" cy="39" r="5" fill="#FFF9F0" stroke="#B5122A" strokeWidth="1.5" />
          <rect x="28" y="48" width="40" height="6" rx="3" fill="#780D24" fillOpacity="0.85" />
          <rect x="28" y="58" width="26" height="4" rx="2" fill="#B5122A" fillOpacity="0.35" />
          <rect
            x="76"
            y="46"
            width="16"
            height="16"
            rx="3"
            fill="#B5122A"
            fillOpacity="0.14"
            stroke="#B5122A"
            strokeWidth="1.5"
          />
          <path d="M53 26L60 35L67 26" stroke="#B5122A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}

      {variant === 'discovery' && (
        <svg viewBox="0 0 120 88" className={sizeClass} fill="none">
          <circle cx="56" cy="42" r="24" fill="#FFF3E0" stroke="#B5122A" strokeWidth="2" />
          <circle cx="56" cy="42" r="15" stroke="#780D24" strokeOpacity="0.28" strokeWidth="1.5" strokeDasharray="3 3" />
          <path d="M56 26L61 42L56 58L51 42L56 26Z" fill="#B5122A" fillOpacity="0.22" stroke="#B5122A" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="56" cy="42" r="3.5" fill="#780D24" />
          <path d="M74 60L90 74" stroke="#780D24" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      )}

      {variant === 'auth' && (
        <svg viewBox="0 0 120 88" className={sizeClass} fill="none">
          <path
            d="M60 12L94 24V46C94 64 78 74 60 80C42 74 26 64 26 46V24L60 12Z"
            fill="#FFF3E0"
            stroke="#B5122A"
            strokeWidth="2"
          />
          <path
            d="M48 34L60 54L72 34"
            stroke="#B5122A"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="60" cy="25" r="3" fill="#780D24" />
        </svg>
      )}

      {variant === 'notifications' && (
        <svg viewBox="0 0 120 88" className={sizeClass} fill="none">
          <path
            d="M60 18C47 18 39 28 39 40V52L33 60H87L81 52V40C81 28 73 18 60 18Z"
            fill="#FFF3E0"
            stroke="#B5122A"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M52 60C53.5 64.5 56.5 67 60 67C63.5 67 66.5 64.5 68 60" stroke="#780D24" strokeWidth="2" strokeLinecap="round" />
          <circle cx="80" cy="24" r="6" fill="#B5122A" />
        </svg>
      )}

      {variant === 'institution' && (
        <svg viewBox="0 0 120 88" className={sizeClass} fill="none">
          <path d="M22 36L60 18L98 36H22Z" fill="#FFF3E0" stroke="#B5122A" strokeWidth="2" strokeLinejoin="round" />
          <rect x="28" y="36" width="64" height="32" fill="#FFF9F0" stroke="#B5122A" strokeWidth="1.75" />
          <path d="M40 36V68M60 36V68M80 36V68" stroke="#780D24" strokeOpacity="0.35" strokeWidth="2" />
          <rect x="20" y="68" width="80" height="6" rx="3" fill="#780D24" />
          <circle cx="60" cy="28" r="3" fill="#B5122A" />
        </svg>
      )}

      {variant === 'organizer' && (
        <svg viewBox="0 0 120 88" className={sizeClass} fill="none">
          <rect x="20" y="18" width="80" height="54" rx="10" fill="#FFF3E0" stroke="#B5122A" strokeWidth="2" />
          <rect x="34" y="46" width="10" height="16" rx="3" fill="#B5122A" fillOpacity="0.4" />
          <rect x="52" y="36" width="10" height="26" rx="3" fill="#B5122A" fillOpacity="0.72" />
          <rect x="70" y="28" width="10" height="34" rx="3" fill="#780D24" />
        </svg>
      )}

      {variant === 'scanner' && (
        <svg viewBox="0 0 120 88" className={sizeClass} fill="none">
          <path d="M32 28V20H40M80 20H88V28M32 60V68H40M80 68H88V60" stroke="#780D24" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="44" y="30" width="12" height="12" rx="2" fill="#FFF3E0" stroke="#B5122A" strokeWidth="1.8" />
          <rect x="64" y="30" width="12" height="12" rx="2" fill="#FFF3E0" stroke="#B5122A" strokeWidth="1.8" />
          <rect x="44" y="48" width="12" height="12" rx="2" fill="#FFF3E0" stroke="#B5122A" strokeWidth="1.8" />
          <path d="M64 49H76M64 56H76" stroke="#B5122A" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M26 44H94" stroke="#B5122A" strokeWidth="1.75" strokeDasharray="3 3" />
        </svg>
      )}

      {variant === 'admin' && (
        <svg viewBox="0 0 120 88" className={sizeClass} fill="none">
          <path
            d="M60 14L90 25V45C90 61 77 71 60 77C43 71 30 61 30 45V25L60 14Z"
            fill="#FFF3E0"
            stroke="#780D24"
            strokeWidth="2"
          />
          <path
            d="M48 45L56 53L73 36"
            stroke="#B5122A"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </motion.div>
  );
}
