import React, { useState, useRef, useCallback } from 'react';

export function MacroKnob({ 
  initialValue = 0,
  onChange = () => {},
  dataSlot = 'L2-KNB-03',
  className = ''
}) {
  const [value, setValue] = useState(initialValue);
  const knobRef = useRef(null);
  const isDraggingRef = useRef(false);

  const handlePointerDown = useCallback((e) => {
    e.preventDefault();
    knobRef.current?.setPointerCapture(e.pointerId);
    isDraggingRef.current = true;
    
    const startY = e.clientY;
    const startValue = value;
    
    const handlePointerMove = (moveEvent) => {
      if (!isDraggingRef.current) return;
      
      const deltaY = startY - moveEvent.clientY;
      const sensitivity = 1.2;
      const newValue = Math.max(0, Math.min(100, startValue + (deltaY * sensitivity)));
      
      setValue(newValue);
      onChange(newValue);
    };
    
    const handlePointerUp = () => {
      isDraggingRef.current = false;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
    
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  }, [value, onChange]);

  const rotation = (value / 100) * 270 - 135; // -135 to 135 degrees
  const arcPercentage = value / 100;

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div 
        ref={knobRef}
        data-slot={dataSlot}
        onPointerDown={handlePointerDown}
        className="relative w-14 h-14 rounded-full bg-gradient-to-b from-gray-300 to-gray-800 shadow-xl cursor-pointer select-none touch-none"
        style={{ 
          boxShadow: 'inset 0 3px 6px rgba(255,255,255,0.3), inset 0 -3px 6px rgba(0,0,0,0.5), 0 6px 12px rgba(0,0,0,0.6)'
        }}
      >
        {/* Outer Ring with Arc */}
        <div className="absolute inset-0 rounded-full border-2 border-gray-700 opacity-40" />
        
        {/* Neon Arc Indicator */}
        <div 
          className="absolute inset-1 rounded-full overflow-hidden"
          style={{
            clipPath: `polygon(50% 50%, 50% 0%, ${50 + 50 * Math.cos((arcPercentage * 270 - 135) * Math.PI / 180)}% ${50 + 50 * Math.sin((arcPercentage * 270 - 135) * Math.PI / 180)}%, 50% 50%)`
          }}
        >
          <div 
            className="absolute inset-0 rounded-full"
            style={{
              background: `conic-gradient(from ${-135}deg, transparent 0%, rgba(0,255,255,0.8) ${arcPercentage * 270}deg, transparent ${arcPercentage * 270 + 1}deg)`
            }}
          />
        </div>
        
        {/* Indicator Line */}
        <div 
          className="absolute top-2 left-1/2 w-1 h-4 bg-white origin-bottom shadow-lg"
          style={{ transform: `translateX(-50%) rotate(${rotation}deg)` }}
        />
        
        {/* Center Cap */}
        <div className="absolute top-1/2 left-1/2 w-5 h-5 bg-gradient-to-b from-gray-200 to-gray-700 rounded-full transform -translate-x-1/2 -translate-y-1/2 shadow-inner border border-gray-900" />
      </div>
      
      {/* Value Readout */}
      <div className="mt-2 text-xs font-mono text-center w-full">
        <div className="text-cyan-300">{value.toFixed(0)}</div>
        <div className="text-gray-500 text-[10px]">L2-KNB-03</div>
      </div>
    </div>
  );
}