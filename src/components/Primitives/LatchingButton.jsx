import React, { useState } from 'react';

export function LatchingButton({ 
  pressedLabel = '■ STOP',
  releasedLabel = '▶ PLAY',
  dataSlot = 'L2-SW-02',
  onPress = () => {},
  className = '',
  pressed // New prop to control the button state externally
}) {
  const [isPressed, setIsPressed] = useState(false);
  
  // Use the pressed prop if provided, otherwise use internal state
  const effectivePressed = pressed !== undefined ? pressed : isPressed;

  const handlePress = () => {
    // Only update internal state if pressed prop is not provided
    if (pressed === undefined) {
      setIsPressed(!isPressed);
    }
    onPress(!effectivePressed);
  };

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <button
        data-slot={dataSlot}
        onClick={handlePress}
        className={`relative w-16 h-8 bg-gradient-to-b rounded transition-all duration-150 select-none ${
          effectivePressed 
            ? 'from-red-600 to-red-800 shadow-[inset_0_2px_4px_rgba(0,0,0,0.6),0_0_8px_rgba(220,38,38,0.4)]' 
            : 'from-cyan-500 to-cyan-700 shadow-[0_2px_4px_rgba(0,0,0,0.4),inset_0_1px_1px_rgba(255,255,255,0.3)]'
        }`}
      >
        {/* Button Face */}
        <div className="absolute inset-0 rounded flex items-center justify-center">
          <span className={`text-xs font-bold ${effectivePressed ? 'text-red-100' : 'text-cyan-100'}`}>
            {effectivePressed ? pressedLabel : releasedLabel}
          </span>
        </div>
        
        {/* Press State Indicator */}
        <div className={`absolute -top-1 left-1/2 transform -translate-x-1/2 w-2 h-2 rounded-full ${
          effectivePressed ? 'bg-red-400 shadow-[0_0_4px_rgba(220,38,38,0.8)]' : 'bg-cyan-400 shadow-[0_0_4px_rgba(6,182,212,0.8)]'
        }`} />
      </button>
    </div>
  );
}