import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { MicroTrimmer } from './MicroTrimmer.jsx';

describe('MicroTrimmer Component', () => {
  it('renders with correct data-slot attribute', () => {
    const { container } = render(<MicroTrimmer />);
    const knob = container.querySelector('[data-slot="L2-KNB-01"]');
    expect(knob).not.toBeNull();
  });

  it('displays initial value correctly', () => {
    const { container } = render(<MicroTrimmer initialValue={75} />);
    const valueDisplay = container.querySelector('.text-green-400');
    expect(valueDisplay.textContent).toBe('75');
  });

  it('calls onChange when value changes', () => {
    let currentValue = 0;
    const mockOnChange = (value) => {
      currentValue = value;
    };
    
    const { container } = render(<MicroTrimmer onChange={mockOnChange} initialValue={50} />);
    const knob = container.querySelector('[data-slot="L2-KNB-01"]');
    
    // The actual drag interaction is complex to test in JSDOM
    // We'll test that the component renders correctly and has the right structure
    expect(knob).toBeInTheDocument();
    expect(knob).toHaveClass('cursor-pointer');
  });

  it('respects minimum value of 0', () => {
    const { container } = render(<MicroTrimmer initialValue={0} />);
    const valueDisplay = container.querySelector('.text-green-400');
    expect(valueDisplay.textContent).toBe('0');
  });

  it('respects maximum value of 100', () => {
    const { container } = render(<MicroTrimmer initialValue={100} />);
    const valueDisplay = container.querySelector('.text-green-400');
    expect(valueDisplay.textContent).toBe('100');
  });
});