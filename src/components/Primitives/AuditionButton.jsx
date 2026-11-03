import React from 'react';

export function AuditionButton({
  active,
  onClick,
  label = 'AUDITION DATASET',
  activeLabel = 'STOP AUDITION',
  sublabel = '(ISOLATED PROBE)',
  dataSlot = 'primitive-audition-btn',
  className = '',
}) {
  return (
    <button
      type="button"
      data-slot={dataSlot}
      aria-pressed={Boolean(active)}
      onClick={onClick}
      className={`w-[236px] h-[32px] shrink-0 px-3 rounded border text-xs font-mono flex items-center justify-between transition-all duration-150 select-none ${
        active
          ? 'border-emerald-400 bg-emerald-950/60 text-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.3)]'
          : 'border-zinc-700 bg-zinc-900/60 hover:border-zinc-600 text-zinc-300'
      } ${className}`}
    >
      <span className="flex items-center gap-1.5 overflow-hidden whitespace-nowrap">
        <span className="text-xs">{active ? '◼' : '🎧'}</span>
        <span className="font-bold tracking-wide">{active ? activeLabel : label}</span>
      </span>
      {sublabel && (
        <span className="text-[10px] text-zinc-500 font-sans tracking-tight shrink-0 ml-1">
          {sublabel}
        </span>
      )}
    </button>
  );
}
export default AuditionButton;
