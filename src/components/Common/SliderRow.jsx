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
        <span>{label}</span>
        <span className="val-badge">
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

