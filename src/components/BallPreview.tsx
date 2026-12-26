import React, { useId } from 'react';
import { TIER_SPECS } from '../data/levels';
import { BallTier } from '../types/game';

interface BallPreviewProps {
  tier: BallTier;
  size?: number;
  className?: string;
}

/**
 * Crisp inline SVG replica of the canvas spheres with diegetic division pips
 * so legends, level previews, and rules always stay visually consistent.
 */
export const BallPreview: React.FC<BallPreviewProps> = ({ tier, size, className = '' }) => {
  const spec = TIER_SPECS[tier];
  const diameter = size ?? Math.round(spec.radius * 1.15);
  const uid = useId();
  const gradId = `ball-grad-${tier}-${uid}`;

  return (
    <svg
      width={diameter}
      height={diameter}
      viewBox="0 0 64 64"
      className={`shrink-0 ${className}`}
      aria-label={`Pelota ${spec.name.toLowerCase()} (${spec.splitsRemaining} ${
        spec.splitsRemaining === 1 ? 'división' : 'divisiones'
      })`}
    >
      <defs>
        <radialGradient id={gradId} cx="34%" cy="28%" r="70%">
          <stop offset="0%" stopColor={spec.highlight} />
          <stop offset="38%" stopColor={spec.fill} />
          <stop offset="100%" stopColor={spec.fillDark} />
        </radialGradient>
      </defs>
      <circle
        cx="32"
        cy="32"
        r="29"
        fill={`url(#${gradId})`}
        stroke={spec.rim}
        strokeOpacity="0.65"
        strokeWidth="2"
      />
      <ellipse
        cx="23"
        cy="19"
        rx="8"
        ry="4.5"
        transform="rotate(-24 23 19)"
        fill="#ffffff"
        fillOpacity="0.32"
      />
      {/* Diegetic remaining-division pips */}
      {tier === 3 && (
        <g fill="#ffffff" fillOpacity="0.92">
          <circle cx="20" cy="34" r="3.6" />
          <circle cx="32" cy="34" r="3.6" />
          <circle cx="44" cy="34" r="3.6" />
        </g>
      )}
      {tier === 2 && (
        <g fill="#ffffff" fillOpacity="0.92">
          <circle cx="25" cy="34" r="4" />
          <circle cx="39" cy="34" r="4" />
        </g>
      )}
      {tier === 1 && (
        <circle cx="32" cy="34" r="4.6" fill="#ffffff" fillOpacity="0.92" />
      )}
      {tier === 0 && (
        <circle
          cx="32"
          cy="32"
          r="9"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.85"
          strokeWidth="3"
        />
      )}
    </svg>
  );
};
