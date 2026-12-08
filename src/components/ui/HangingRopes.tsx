import React from 'react';

interface HangingRopesProps {
  /** Compact shorter cords for attaching a third hanging bar (e.g. formatting ribbon) */
  compact?: boolean;
  /** Optional width constraint class matching the suspended sub-header below */
  className?: string;
}

const SingleRope: React.FC<{ compact?: boolean }> = ({ compact }) => {
  if (compact) {
    return (
      <svg
        width="16"
        height="18"
        viewBox="0 0 16 18"
        fill="none"
        aria-hidden="true"
        className="overflow-visible drop-shadow-[0_1px_1.5px_rgba(15,23,42,0.2)]"
      >
        {/* Top riveted eyelet pinned to Layer 2 bottom edge */}
        <circle
          cx="8"
          cy="3"
          r="2.6"
          className="fill-white dark:fill-[#13161B] stroke-[#475569] dark:stroke-[#94A3B8]"
          strokeWidth="1.35"
        />
        <circle cx="8" cy="3" r="0.95" className="fill-[#1D4ED8] dark:fill-[#60A5FA]" />

        {/* Braided rope core */}
        <line
          x1="8"
          y1="5.2"
          x2="8"
          y2="12.8"
          className="stroke-[#94A3B8] dark:stroke-[#64748B]"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M6.6 6.8 L9.4 8.5 M6.6 9.6 L9.4 11.3"
          className="stroke-[#334155] dark:stroke-[#CBD5E1]"
          strokeWidth="1.1"
          strokeLinecap="round"
        />

        {/* Bottom riveted eyelet pinned to Layer 3 top edge */}
        <circle
          cx="8"
          cy="15"
          r="2.6"
          className="fill-white dark:fill-[#13161B] stroke-[#475569] dark:stroke-[#94A3B8]"
          strokeWidth="1.35"
        />
        <circle cx="8" cy="15" r="0.95" className="fill-[#1D4ED8] dark:fill-[#60A5FA]" />
      </svg>
    );
  }

  return (
    <svg
      width="16"
      height="22"
      viewBox="0 0 16 22"
      fill="none"
      aria-hidden="true"
      className="overflow-visible drop-shadow-[0_1px_1.5px_rgba(15,23,42,0.22)]"
    >
      {/* Top mounting lug flush against the underside of Primary Header */}
      <rect
        x="5"
        y="0"
        width="6"
        height="2.4"
        rx="1"
        className="fill-[#64748B] dark:fill-[#94A3B8]"
      />

      {/* Top riveted bulletin eyelet attached to Primary Header */}
      <circle
        cx="8"
        cy="4"
        r="2.8"
        className="fill-white dark:fill-[#13161B] stroke-[#475569] dark:stroke-[#94A3B8]"
        strokeWidth="1.4"
      />
      <circle cx="8" cy="4" r="1" className="fill-[#1D4ED8] dark:fill-[#60A5FA]" />

      {/* Braided rope outer core */}
      <line
        x1="8"
        y1="6.4"
        x2="8"
        y2="16.2"
        className="stroke-[#94A3B8] dark:stroke-[#64748B]"
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Diagonal rope twist strands for tactile braided cord */}
      <path
        d="M6.4 7.7 L9.6 9.5 M6.4 10.6 L9.6 12.4 M6.4 13.5 L9.6 15.3"
        className="stroke-[#334155] dark:stroke-[#CBD5E1]"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <path
        d="M6.7 9.1 L9.3 10.6 M6.7 12.0 L9.3 13.5"
        className="stroke-[#E2E8F0] dark:stroke-[#475569]"
        strokeWidth="0.9"
        strokeLinecap="round"
      />

      {/* Bottom riveted bulletin eyelet attached to Secondary Sub-Header */}
      <circle
        cx="8"
        cy="18.6"
        r="2.9"
        className="fill-white dark:fill-[#13161B] stroke-[#475569] dark:stroke-[#94A3B8]"
        strokeWidth="1.4"
      />
      <circle cx="8" cy="18.6" r="1" className="fill-[#1D4ED8] dark:fill-[#60A5FA]" />
    </svg>
  );
};

/**
 * Renders two symmetrical hanging bulletin ropes with top mounting lugs & riveted eyelets
 * visually attaching the primary floating header to the suspended secondary sub-header.
 */
export const HangingRopes: React.FC<HangingRopesProps> = ({
  compact = false,
  className = 'w-full',
}) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none relative hidden sm:flex items-start justify-between px-7 sm:px-12 select-none ${
        compact ? 'h-[14px] -mt-[2px] -mb-[3px] z-40' : 'h-[18px] mt-0 -mb-[3px] z-40'
      } ${className}`}
    >
      <SingleRope compact={compact} />
      <SingleRope compact={compact} />
    </div>
  );
};
