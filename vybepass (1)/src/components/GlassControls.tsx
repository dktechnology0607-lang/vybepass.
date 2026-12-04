import { Check, ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';

export interface GlassSelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface GlassSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: readonly GlassSelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  compact?: boolean;
}

export function GlassSelect({
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  ariaLabel,
  className = '',
  compact = false,
}: GlassSelectProps) {
  const [open, setOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const listId = useId();

  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    const idx = options.findIndex((o) => o.value === value);
    setHighlightIndex(idx >= 0 ? idx : 0);
  }, [open, options, value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setHighlightIndex((i) => Math.min(options.length - 1, i + 1));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setHighlightIndex((i) => Math.max(0, i - 1));
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (open && options[highlightIndex]) {
        e.preventDefault();
        onChange(options[highlightIndex].value);
        setOpen(false);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className={`relative ${open ? 'z-50' : 'z-10'} ${className}`}>
      <button
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={handleKeyDown}
        className={`w-full flex items-center justify-between gap-2.5 text-left rounded-2xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5122A]/45 ${
          open ? 'glass-control-selected' : 'glass-control'
        } ${compact ? 'px-3 py-2 text-xs min-h-[38px]' : 'px-3.5 py-2.5 text-xs min-h-[42px]'}`}
      >
        <span className={`truncate font-medium ${selectedOption ? 'text-[#292323]' : 'text-[#5E5252]'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#B5122A] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={listId}
            role="listbox"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="glass-dropdown absolute left-0 right-0 mt-2 rounded-2xl p-1.5 max-h-64 overflow-y-auto z-50"
          >
            {options.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-[#5E5252]">No options available</div>
            ) : (
              options.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === highlightIndex;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-2.5 text-xs transition-all duration-150 cursor-pointer ${
                      isSelected
                        ? 'glass-control-selected text-[#292323] font-semibold'
                        : isHighlighted
                          ? 'bg-[#FFF3E0]/90 text-[#292323]'
                          : 'text-[#3F3535] hover:bg-[#FFF3E0]/75 hover:translate-x-0.5'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="block truncate">{opt.label}</span>
                      {opt.sublabel && (
                        <span className="block text-[11px] text-[#5E5252] truncate">
                          {opt.sublabel}
                        </span>
                      )}
                    </div>
                    {isSelected && (
                      <span className="w-5 h-5 rounded-full bg-gradient-to-b from-[#C91833] to-[#780D24] text-[#FFF3E0] flex items-center justify-center shrink-0 shadow-sm">
                        <Check className="w-3 h-3" strokeWidth={2.5} />
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface GlassCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}

export function GlassCheckbox({ checked, onChange, label, description }: GlassCheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`group inline-flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5122A]/45 ${
        checked ? 'glass-control-selected' : 'glass-control'
      }`}
    >
      <span
        className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 transition-all duration-180 ${
          checked
            ? 'bg-gradient-to-br from-[#C91833] via-[#B5122A] to-[#780D24] border border-[#FFF3E0]/60 shadow-[0_4px_10px_-2px_rgba(120,13,36,0.45),inset_0_1px_0_rgba(255,243,224,0.5)] text-[#FFF3E0] scale-100'
            : 'glass-inset text-transparent group-hover:border-[#B5122A]/45'
        }`}
      >
        <Check className={`w-3.5 h-3.5 transition-transform duration-150 ${checked ? 'scale-100' : 'scale-50'}`} strokeWidth={2.6} />
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-semibold text-[#292323]">{label}</span>
        {description && (
          <span className="block text-[11px] text-[#5E5252]">{description}</span>
        )}
      </span>
    </button>
  );
}

interface GlassRadioOptionProps {
  selected: boolean;
  onClick: () => void;
  title: string;
  subtitle?: string;
  rightTop?: string;
  rightBottom?: string;
  disabled?: boolean;
  className?: string;
}

export function GlassRadioCard({
  selected,
  onClick,
  title,
  subtitle,
  rightTop,
  rightBottom,
  disabled = false,
  className = '',
}: GlassRadioOptionProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onClick}
      className={`w-full text-left p-4 rounded-2xl flex items-center justify-between gap-4 cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5122A]/45 ${
        selected ? 'glass-control-selected' : 'glass-control'
      } ${className}`}
    >
      <div className="flex items-start gap-3 min-w-0">
        <span
          className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 transition-all duration-180 ${
            selected
              ? 'border-[1.5px] border-[#B5122A] bg-gradient-to-b from-[#FFFDF9] to-[#FFE2DC] shadow-[0_0_0_3px_rgba(181,18,42,0.16)]'
              : 'glass-inset border border-[#B5122A]/35'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full transition-transform duration-180 ${
              selected ? 'bg-[#B5122A] scale-100' : 'scale-0'
            }`}
          />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#292323] leading-snug">{title}</p>
          {subtitle && <p className="text-xs text-[#5E5252] mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {(rightTop || rightBottom) && (
        <div className="text-right shrink-0">
          {rightTop && (
            <p className="font-mono tabular-nums text-sm font-bold text-[#292323]">{rightTop}</p>
          )}
          {rightBottom && (
            <p className="font-mono tabular-nums text-xs text-[#780D24] font-medium">
              {rightBottom}
            </p>
          )}
        </div>
      )}
    </button>
  );
}

interface SegmentedTabItem<T extends string> {
  value: T;
  label: string;
}

interface GlassSegmentedTabsProps<T extends string> {
  items: ReadonlyArray<SegmentedTabItem<T>>;
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  className?: string;
}

export function GlassSegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  layoutId,
  className = '',
}: GlassSegmentedTabsProps<T>) {
  return (
    <div className={`glass-trough inline-flex items-center gap-1 p-1 rounded-2xl ${className}`}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => onChange(item.value)}
            className={`relative px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97] ${
              active ? 'text-[#780D24]' : 'text-[#5E5252] hover:text-[#292323]'
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 460, damping: 35 }}
                className="absolute inset-0 rounded-xl glass-control-selected"
              />
            )}
            <span className="relative z-10">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
