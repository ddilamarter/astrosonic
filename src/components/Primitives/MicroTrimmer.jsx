import React, { useState, useRef, useCallback } from 'react';

export function MicroTrimmer({ 
  initialValue = 0,
  onChange = () => {},
  dataSlot = 'L2-KNB-01',
  className = ''
}) {
  const [value, setValue] = useState(initialValue);
  const knobRef = useRef(null);
  const isDraggingRef = useRef(false);

  const handlePointerDown = useCallback((e) => {
    e.preventDefault();
    if (knobRef.current?.setPointerCapture) {
      knobRef.current.setPointerCapture(e.pointerId);
    }
    isDraggingRef.current = true;
    
    const startY = e.clientY;
    const startValue = value;
    
    const handlePointerMove = (moveEvent) => {
      if (!isDraggingRef.current) return;
      
      const deltaY = startY - moveEvent.clientY;
      const sensitivity = 0.5;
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

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div 
        ref={knobRef}
        data-slot={dataSlot}
        onPointerDown={handlePointerDown}
        className="relative w-7 h-7 rounded-full bg-gradient-to-b from-gray-300 to-gray-600 shadow-inner cursor-pointer select-none touch-none"
        style={{ 
          boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.3), inset 0 -1px 2px rgba(0,0,0,0.3), 0 2px 4px rgba(0,0,0,0.4)'
        }}
      >
        {/* Indicator Line */}
        <div 
          className="absolute top-0 left-1/2 w-0.5 h-2 bg-red-500 origin-bottom"
          style={{ transform: `translateX(-50%) rotate(${rotation}deg)` }}
        />
        
        {/* Center Dot */}
        <div className="absolute top-1/2 left-1/2 w-1 h-1 bg-gray-800 rounded-full transform -translate-x-1/2 -translate-y-1/2" />
      </div>
      
      {/* Value Readout */}
      <div className="mt-2 text-xs font-mono text-center w-full">
        <div className="text-green-400">{value.toFixed(0)}</div>
        <div className="text-gray-500 text-[10px]">L2-KNB-01</div>
      </div>
    </div>
  );
}