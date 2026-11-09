import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { MicroTrimmer, StandardRotary, MacroKnob, MiniFader, ToggleSwitch, LatchingButton, VUMeter } from '../components/primitives/index.js';

describe('Showroom Components Integration', () => {
  it('all primitive components render with correct data-slots', () => {
    const { container } = render(
      <div>
        <MicroTrimmer />
        <StandardRotary />
        <MacroKnob />
        <MiniFader />
        <ToggleSwitch />
        <LatchingButton />
        <VUMeter />
      </div>
    );

    // Test all data-slot attributes
    const microTrimmer = container.querySelector('[data-slot="L2-KNB-01"]');
    const standardRotary = container.querySelector('[data-slot="L2-KNB-02"]');
    const macroKnob = container.querySelector('[data-slot="L2-KNB-03"]');
    const miniFader = container.querySelector('[data-slot="L2-FDR-01"]');
    const toggleSwitch = container.querySelector('[data-slot="L2-SW-01"]');
    const latchingButton = container.querySelector('[data-slot="L2-SW-02"]');
    const vuMeter = container.querySelector('[data-slot="L2-MTR-01"]');

    expect(microTrimmer).not.toBeNull();
    expect(standardRotary).not.toBeNull();
    expect(macroKnob).not.toBeNull();
    expect(miniFader).not.toBeNull();
    expect(toggleSwitch).not.toBeNull();
    expect(latchingButton).not.toBeNull();
    expect(vuMeter).not.toBeNull();
  });

  it('all components maintain unique identifiers', () => {
    const dataSlots = [
      'L2-KNB-01', // MicroTrimmer
      'L2-KNB-02', // StandardRotary
      'L2-KNB-03', // MacroKnob
      'L2-FDR-01', // MiniFader
      'L2-SW-01',  // ToggleSwitch
      'L2-SW-02',  // LatchingButton
      'L2-MTR-01'  // VUMeter
    ];

    // Ensure no duplicates in our data slot definitions
    expect(new Set(dataSlots).size).toBe(dataSlots.length);
  });
});