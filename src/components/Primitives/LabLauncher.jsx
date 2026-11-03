import React from 'react';
import { useAppStore } from '../../store/useAppStore.js';

// Canonical lab launcher. Visual language mirrors Column 3 `.export-trigger`:
// var(--border) edge on var(--panel-bg), hover = border rgba(255,255,255,0.22) + 0.09 -> 0.2 sheen.
// `tone` is accepted for call-site compatibility but intentionally does not alter styling.
export function LabLauncher({
  labId,
  label,
  icon,
  dataSlot,
  onClick,
  className = '',
  align = 'center', // 'center' | 'start'
}) {
  const alignClass = align === 'start' ? 'justify-start' : 'justify-center';
  // Icon enum: 'sine' | 'flask' | 'telescope'. Unknown strings (legacy emoji call sites) render as-is.
  const renderIcon = (iconKey) => {
    if (iconKey === 'sine') {
      return (
        <svg className="w-4 h-4 shrink-0 stroke-current fill-none" viewBox="0 0 24 24" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 12c3-9 6-9 10 0s7 9 10 0" />
        </svg>
      );
    }
    if (iconKey === 'flask') return <span className="text-sm leading-none shrink-0">🧪</span>;
    if (iconKey === 'telescope') return <span className="text-sm leading-none shrink-0">🔭</span>;
    return iconKey ? <span className="text-sm leading-none shrink-0">{iconKey}</span> : null;
  };
  const toggleFloatingLab = useAppStore((state) => state.toggleFloatingLab);

  const handleClick = (e) => {
    if (onClick) onClick(e);
    toggleFloatingLab(labId);
  };

  return (
    <button
      type="button"
      data-slot={dataSlot || `launcher-${String(labId).toLowerCase()}`}
      onClick={handleClick}
      className={`flex items-center ${alignClass} gap-2 px-3 py-1.5 rounded border border-[var(--border)] bg-[var(--panel-bg)] text-[var(--text-main)] text-sm font-mono font-semibold tracking-wide cursor-pointer select-none transition-all duration-200 hover:border-[rgba(255,255,255,0.22)] hover:bg-[rgba(255,255,255,0.07)] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),inset_0_-1px_0_rgba(0,0,0,0.6),0_2px_6px_rgba(0,0,0,0.5)] active:scale-[0.98] ${className}`}
    >
      {renderIcon(icon)}
      <span className="truncate">{label}</span>
    </button>
  );
}
export default LabLauncher;
