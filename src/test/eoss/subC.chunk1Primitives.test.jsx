/**
 * Chunk 1 primitive wiring: L2CorridorSlider / SliderRow open a drag gesture on pointer-down, release on
 * window pointerup, and settle wheel / keyboard adjustments after the quiet window.
 */
import React from 'react';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { L2CorridorSlider } from '../../components/Primitives/L2CorridorSlider.jsx';
import { SliderRow } from '../../components/Common/SliderRow.jsx';
import { isParamGestureActive, endParamGesture } from '../../utils/paramGesture.js';

const noop = () => {};

describe('Chunk 1 primitives: drag / settle gesture wiring', () => {
  afterEach(() => {
    endParamGesture('filter');
    endParamGesture('pan');
    vi.useRealTimers();
  });

  it('L2CorridorSlider pointer-down opens the gesture and window pointerup releases it', () => {
    const { container } = render(
      <L2CorridorSlider scale="log" low={500} high={3000} onLowChange={noop} onHighChange={noop} gestureKey="filter" />
    );
    fireEvent.pointerDown(container.querySelector('[data-slot="c2-sweep-track"]'));
    expect(isParamGestureActive('filter')).toBe(true);
    fireEvent.pointerUp(window);
    expect(isParamGestureActive('filter')).toBe(false);
  });

  it('L2CorridorSlider wheel adjustment settles after the quiet window', () => {
    vi.useFakeTimers();
    const { container } = render(
      <L2CorridorSlider scale="linear" rangeMin={-100} rangeMax={100} low={-50} high={50} onLowChange={noop} onHighChange={noop} gestureKey="pan" />
    );
    fireEvent.wheel(container.querySelector('[data-slot="c2-sweep-track"]'), { deltaY: -100 });
    expect(isParamGestureActive('pan')).toBe(true);
    vi.advanceTimersByTime(250);
    expect(isParamGestureActive('pan')).toBe(false);
  });

  it('SliderRow pointer-down opens the gesture and a keyboard step settles it', () => {
    vi.useFakeTimers();
    const { container } = render(
      <SliderRow label="RES" value={1.5} min={0.1} max={10} step={0.1} onChange={noop} gestureKey="filter" />
    );
    const input = container.querySelector('input[type="range"]');
    fireEvent.pointerDown(input);
    expect(isParamGestureActive('filter')).toBe(true);
    fireEvent.pointerUp(window);
    expect(isParamGestureActive('filter')).toBe(false);
    fireEvent.keyDown(input, { key: 'ArrowRight' });
    expect(isParamGestureActive('filter')).toBe(true);
    vi.advanceTimersByTime(250);
    expect(isParamGestureActive('filter')).toBe(false);
  });
});
