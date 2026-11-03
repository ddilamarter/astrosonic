import React from 'react';

export function SliderRow({
  label,
  value,
  displayValue,
  min,
  max,
  step = 1,
  defaultValue,
  onChange,
  unit = '',
  dataSlot
}) {
  const handleDoubleClick = () => {
    if (defaultValue !== undefined && onChange) {
      onChange(defaultValue);
    }
  };

  return (
    <div className="slider-row" data-slot={dataSlot}>
      <div className="slider-meta">
        <span className="min-w-[64px] whitespace-nowrap font-semibold" style={{ fontSize: '0.6875rem' }}>{label}</span>
        <span className="val-badge min-w-[48px] whitespace-nowrap text-right font-mono font-bold" style={{ fontSize: '0.6875rem' }}>
          {displayValue !== undefined ? displayValue : `${value}${unit}`}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange && onChange(Number(e.target.value))}
        onDoubleClick={handleDoubleClick}
        title="Double-click to reset"
      />
    </div>
  );
}

