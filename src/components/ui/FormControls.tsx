import React from 'react';
import { Check } from 'lucide-react';
import { motion } from 'motion/react';

interface MacToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  size?: 'sm' | 'md';
  disabled?: boolean;
  ariaLabel?: string;
}

/**
 * macOS System Settings style toggle switch with smooth spring-animated thumb.
 */
export const MacToggle: React.FC<MacToggleProps> = ({
  checked,
  onChange,
  size = 'md',
  disabled = false,
  ariaLabel,
}) => {
  const isSm = size === 'sm';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onChange(!checked);
      }}
      className={`relative inline-flex items-center shrink-0 rounded-full p-0.5 transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-1 disabled:opacity-45 cursor-pointer ${
        isSm ? 'w-9 h-5' : 'w-11 h-6'
      } ${
        checked
          ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] justify-end'
          : 'bg-[#CBD5E1] dark:bg-[#2C3340] justify-start'
      }`}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 540, damping: 34 }}
        className={`block rounded-full bg-white shadow-xs ${
          isSm ? 'w-4 h-4' : 'w-5 h-5'
        }`}
      />
    </button>
  );
};

interface MacToggleRowProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  size?: 'sm' | 'md';
  compact?: boolean;
}

/**
 * macOS-style auto-layout horizontal settings row: label/subtitle on the left,
 * toggle switch cleanly aligned on the right, entire row clickable.
 */
export const MacToggleRow: React.FC<MacToggleRowProps> = ({
  label,
  description,
  checked,
  onChange,
  size = 'md',
  compact = false,
}) => {
  return (
    <div
      onClick={() => onChange(!checked)}
      className={`flex items-center justify-between gap-4 cursor-pointer select-none ${
        compact ? 'py-1.5' : 'py-3 first:pt-0.5 last:pb-0.5'
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="text-xs sm:text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
          {label}
        </div>
        {description && (
          <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 leading-snug">
            {description}
          </div>
        )}
      </div>
      <MacToggle checked={checked} onChange={onChange} size={size} ariaLabel={label} />
    </div>
  );
};

interface CustomCheckboxProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  size?: 'sm' | 'md';
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * Crisp flat Cobalt Blue custom animated checkbox replacing native browser checkboxes.
 */
export const CustomCheckbox: React.FC<CustomCheckboxProps> = ({
  checked,
  onChange,
  label,
  size = 'md',
  disabled = false,
  className = '',
  ariaLabel,
}) => {
  const boxCls = size === 'sm' ? 'w-4 h-4 rounded-[5px]' : 'w-[18px] h-[18px] rounded-[6px]';
  const iconCls = size === 'sm' ? 'w-2.5 h-2.5' : 'w-3 h-3';

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={ariaLabel || label || 'Toggle checkbox'}
      data-checked={checked ? 'true' : 'false'}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onChange(!checked);
      }}
      className={`inline-flex items-center gap-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded cursor-pointer disabled:opacity-45 shrink-0 ${className}`}
    >
      <span
        className={`${boxCls} border inline-flex items-center justify-center transition-colors duration-150 shrink-0 ${
          checked
            ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] border-[#1D4ED8] dark:border-[#3B82F6] text-white'
            : 'bg-white dark:bg-[#0B0D10] border-[#CBD5E1] dark:border-[#3A4352] hover:border-[#1D4ED8] dark:hover:border-[#3B82F6]'
        }`}
      >
        {checked && (
          <motion.span
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 550, damping: 28 }}
            className="inline-flex items-center justify-center"
          >
            <Check className={`${iconCls} stroke-[3]`} />
          </motion.span>
        )}
      </span>
      {label && (
        <span className="text-xs font-medium text-[#0F172A] dark:text-[#E2E8F0] select-none">
          {label}
        </span>
      )}
    </button>
  );
};
